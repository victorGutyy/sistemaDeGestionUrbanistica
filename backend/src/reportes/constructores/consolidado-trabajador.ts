import { Prisma } from '../../generated/prisma/client.js';
import { formatearDiaDDMMAAAA } from '../../cierres-caja/periodo.js';
import { NOMBRE_SIN_PROYECTO } from './egresos.js';
import type { PagoManoDeObra } from './mano-de-obra.js';

// Consolidado de la nómina por trabajador, de todas las obras (CC-09, RF-PER-27). Funciones puras, sin base de datos.
//
// Un renglón por trabajador con sus pagos del período del reporte. Además dice cuándo conviene REVISAR a alguien, que es lo que ayuda a
// descubrir una doble liquidación:
//  - Días de más: sus pagos de períodos que se cruzan suman más días de los que tiene ese período (por ejemplo 20 días en una quincena de 15).
//  - Pagos que se cruzan en la misma obra: dos pagos de la misma obra con períodos que se pisan (aunque no sean idénticos).
// Los pagos sin obra o sin días (anteriores a la nómina por obra) cuentan en los totales pero no en las alertas: no se pueden comparar.

const CERO = () => new Prisma.Decimal(0);
const MS_POR_DIA = 86_400_000;

type PagoParaAlertas = Pick<PagoManoDeObra, 'proyecto' | 'periodoInicio' | 'periodoFin' | 'dias'>;

// "2026-11-16" -> milisegundos en UTC (sin zona horaria: solo se comparan días de calendario).
const aMs = (fechaISO: string) => Date.parse(`${fechaISO}T00:00:00.000Z`);
const diasDelPeriodo = (inicio: string, fin: string) => Math.round((aMs(fin) - aMs(inicio)) / MS_POR_DIA) + 1;
const diaMes = (fechaISO: string) => formatearDiaDDMMAAAA(fechaISO).slice(0, 5);
const textoDias = (dias: Prisma.Decimal) => dias.toString().replace('.', ',');

// Las alertas de un trabajador a partir de sus pagos. Devuelve una lista de textos cortos (vacía si no hay nada que revisar).
export function alertasDeTrabajador(pagos: PagoParaAlertas[]): string[] {
  // Un pago "aparte" (cero días, solo prima o bonificación, CC-10) no ocupa días del calendario: no entra en la comparación.
  const comparables = pagos.filter((p) => p.proyecto !== null && p.dias !== null && p.dias.greaterThan(0));
  const alertas: string[] = [];

  // 1) Dos pagos de la misma obra cuyos períodos se cruzan.
  const porObra = new Map<string, PagoParaAlertas[]>();
  for (const pago of comparables) porObra.set(pago.proyecto!, [...(porObra.get(pago.proyecto!) ?? []), pago]);
  for (const [obra, lista] of [...porObra].sort((a, b) => a[0].localeCompare(b[0], 'es'))) {
    // Con los pagos en orden de inicio, uno se cruza con los anteriores si empieza antes (o el mismo día) de que termine el que más se extiende.
    let finMasLejano = '';
    let seCruzan = false;
    for (const pago of [...lista].sort((a, b) => a.periodoInicio.localeCompare(b.periodoInicio))) {
      if (finMasLejano !== '' && pago.periodoInicio <= finMasLejano) seCruzan = true;
      if (pago.periodoFin > finMasLejano) finMasLejano = pago.periodoFin;
    }
    if (seCruzan) alertas.push(`Pagos que se cruzan en ${obra}`);
  }

  // 2) Más días que los del período: se juntan los pagos cuyos períodos se tocan y se compara lo pagado con los días del calendario.
  const ordenados = [...comparables].sort((a, b) => a.periodoInicio.localeCompare(b.periodoInicio));
  let grupo: { inicio: string; fin: string; dias: Prisma.Decimal } | null = null;
  const grupos: { inicio: string; fin: string; dias: Prisma.Decimal }[] = [];
  for (const pago of ordenados) {
    if (grupo && pago.periodoInicio <= grupo.fin) {
      if (pago.periodoFin > grupo.fin) grupo.fin = pago.periodoFin;
      grupo.dias = grupo.dias.plus(pago.dias!);
    } else {
      grupo = { inicio: pago.periodoInicio, fin: pago.periodoFin, dias: new Prisma.Decimal(pago.dias!) };
      grupos.push(grupo);
    }
  }
  for (const g of grupos) {
    const calendario = diasDelPeriodo(g.inicio, g.fin);
    if (g.dias.greaterThan(calendario)) alertas.push(`${textoDias(g.dias)} días en un período de ${calendario} (${diaMes(g.inicio)} al ${diaMes(g.fin)})`);
  }
  return alertas;
}

export interface FilaConsolidada {
  trabajadorId: string;
  trabajador: string;
  cargo: string;
  obras: string;
  pagos: number;
  dias: Prisma.Decimal;
  devengado: Prisma.Decimal;
  /** CC-10: lo que hay de prima, bonificación y otros pagos (ya incluido en el devengado). */
  otrosPagos: Prisma.Decimal;
  descontado: Prisma.Decimal;
  pagado: Prisma.Decimal;
  alertas: string[];
}

// Un renglón por trabajador. Primero quienes hay que revisar y luego el resto, cada grupo por nombre.
export function consolidarPorTrabajador(pagos: PagoManoDeObra[]): FilaConsolidada[] {
  const porTrabajador = new Map<string, PagoManoDeObra[]>();
  for (const pago of pagos) porTrabajador.set(pago.trabajadorId, [...(porTrabajador.get(pago.trabajadorId) ?? []), pago]);

  const filas: FilaConsolidada[] = [];
  for (const [trabajadorId, lista] of porTrabajador) {
    const reciente = [...lista].sort((a, b) => b.periodoInicio.localeCompare(a.periodoInicio))[0];
    const obras = [...new Set(lista.map((p) => p.proyecto ?? NOMBRE_SIN_PROYECTO))].sort((a, b) => a.localeCompare(b, 'es'));
    filas.push({
      trabajadorId,
      trabajador: reciente.trabajador,
      cargo: reciente.cargo,
      obras: obras.join(', '),
      pagos: lista.length,
      dias: lista.reduce((suma, p) => suma.plus(p.dias ?? 0), CERO()),
      devengado: lista.reduce((suma, p) => suma.plus(p.devengado), CERO()),
      otrosPagos: lista.reduce((suma, p) => suma.plus(p.valorOtrosPagos ?? 0), CERO()),
      // Lo que se descontó del devengado (anticipos y descuentos); nunca negativo.
      descontado: lista.reduce((suma, p) => suma.plus(Prisma.Decimal.max(p.devengado.minus(p.pagado), CERO())), CERO()),
      pagado: lista.reduce((suma, p) => suma.plus(p.pagado), CERO()),
      alertas: alertasDeTrabajador(lista),
    });
  }
  return filas.sort((a, b) => Number(b.alertas.length > 0) - Number(a.alertas.length > 0) || a.trabajador.localeCompare(b.trabajador, 'es'));
}
