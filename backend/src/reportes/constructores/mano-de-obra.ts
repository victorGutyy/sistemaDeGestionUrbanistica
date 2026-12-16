import { Prisma } from '../../generated/prisma/client.js';
import { formatearDiaDDMMAAAA } from '../../cierres-caja/periodo.js';
import { pesos, recortarDetalle, type FilaReporte, type SeccionReporte } from '../modelo.js';
import { consolidarPorTrabajador } from './consolidado-trabajador.js';
import { NOMBRE_SIN_PROYECTO } from './egresos.js';

// Costo de mano de obra por obra y quincena (CC-05, RF-PER-10). Una fila por pago de nómina.
export interface PagoManoDeObra {
  // null = pago anterior a CC-05 o sin obra: general de la empresa.
  proyecto: string | null;
  // Fechas calendario "aaaa-mm-dd".
  periodoInicio: string;
  periodoFin: string;
  trabajadorId: string;
  trabajador: string;
  cargo: string;
  // null en los pagos anteriores a CC-05, que no se liquidaron por días.
  dias: Prisma.Decimal | null;
  valorDia: Prisma.Decimal | null;
  valorHorasExtra: Prisma.Decimal | null;
  /** CC-10: prima, bonificación y otros pagos (ya incluidos en el devengado). null en los pagos anteriores. */
  valorOtrosPagos: Prisma.Decimal | null;
  otrosPagos: { tipo: string; valor: Prisma.Decimal; descripcion: string | null }[];
  /** Lo que cuesta a la obra: días, horas extra y otros pagos (en un pago anterior, lo pagado). */
  devengado: Prisma.Decimal;
  /** Lo que salió de caja: el devengado menos anticipos y descuentos. */
  pagado: Prisma.Decimal;
}

const CERO = () => new Prisma.Decimal(0);

// Cómo se llama cada tipo de otro pago en los reportes.
const NOMBRE_OTRO_PAGO: Record<string, string> = { PRIMA_SERVICIOS: 'Prima de servicios', BONIFICACION: 'Bonificación', OTRO_PAGO: 'Otro pago', LIQUIDACION_RETIRO: 'Liquidación por retiro' };
const nombreOtroPago = (otro: { tipo: string; descripcion: string | null }) => {
  const nombre = NOMBRE_OTRO_PAGO[otro.tipo] ?? otro.tipo;
  return otro.descripcion ? `${nombre} (${otro.descripcion})` : nombre;
};

// Días con coma decimal ("7,5"); sin dato, un guion.
const textoDias = (dias: Prisma.Decimal | null) => (dias === null ? '—' : dias.toString().replace('.', ','));
const periodoTexto = (pago: Pick<PagoManoDeObra, 'periodoInicio' | 'periodoFin'>) => `${formatearDiaDDMMAAAA(pago.periodoInicio)} al ${formatearDiaDDMMAAAA(pago.periodoFin)}`;
// Lo que se descontó del devengado (anticipos y descuentos); nunca negativo.
const descontado = (pago: Pick<PagoManoDeObra, 'devengado' | 'pagado'>) => Prisma.Decimal.max(pago.devengado.minus(pago.pagado), CERO());

interface Grupo {
  proyecto: string;
  periodo: string | null;
  inicio: string;
  trabajadores: Set<string>;
  pagos: number;
  dias: Prisma.Decimal;
  devengado: Prisma.Decimal;
  otrosPagos: Prisma.Decimal;
  descontado: Prisma.Decimal;
  pagado: Prisma.Decimal;
}

function agrupar(pagos: PagoManoDeObra[], porPeriodo: boolean): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const pago of pagos) {
    const proyecto = pago.proyecto ?? NOMBRE_SIN_PROYECTO;
    const clave = porPeriodo ? `${proyecto}\u0000${pago.periodoInicio}\u0000${pago.periodoFin}` : proyecto;
    const grupo = grupos.get(clave) ?? {
      proyecto,
      periodo: porPeriodo ? periodoTexto(pago) : null,
      inicio: pago.periodoInicio,
      trabajadores: new Set<string>(),
      pagos: 0,
      dias: CERO(),
      devengado: CERO(),
      otrosPagos: CERO(),
      descontado: CERO(),
      pagado: CERO(),
    };
    grupo.trabajadores.add(pago.trabajadorId);
    grupo.pagos += 1;
    grupo.dias = grupo.dias.plus(pago.dias ?? 0);
    grupo.devengado = grupo.devengado.plus(pago.devengado);
    grupo.otrosPagos = grupo.otrosPagos.plus(pago.valorOtrosPagos ?? 0);
    grupo.descontado = grupo.descontado.plus(descontado(pago));
    grupo.pagado = grupo.pagado.plus(pago.pagado);
    grupos.set(clave, grupo);
  }
  // Por obra (la general al final) y, dentro de cada una, la quincena más reciente primero.
  return [...grupos.values()].sort((a, b) => {
    if (a.proyecto !== b.proyecto) {
      if (a.proyecto === NOMBRE_SIN_PROYECTO) return 1;
      if (b.proyecto === NOMBRE_SIN_PROYECTO) return -1;
      return a.proyecto.localeCompare(b.proyecto, 'es');
    }
    return b.inicio.localeCompare(a.inicio);
  });
}

export function construirManoDeObra(pagos: PagoManoDeObra[]): SeccionReporte[] {
  const total = {
    pagos: pagos.length,
    trabajadores: new Set(pagos.map((p) => p.trabajadorId)).size,
    dias: pagos.reduce((suma, p) => suma.plus(p.dias ?? 0), CERO()),
    devengado: pagos.reduce((suma, p) => suma.plus(p.devengado), CERO()),
    otrosPagos: pagos.reduce((suma, p) => suma.plus(p.valorOtrosPagos ?? 0), CERO()),
    descontado: pagos.reduce((suma, p) => suma.plus(descontado(p)), CERO()),
    pagado: pagos.reduce((suma, p) => suma.plus(p.pagado), CERO()),
  };

  const fila = (g: Grupo): FilaReporte => ({
    proyecto: g.proyecto,
    periodo: g.periodo,
    trabajadores: g.trabajadores.size,
    pagos: g.pagos,
    dias: textoDias(g.dias),
    devengado: pesos(g.devengado),
    otrosPagos: pesos(g.otrosPagos),
    descontado: pesos(g.descontado),
    pagado: pesos(g.pagado),
  });
  const totales = (): FilaReporte => ({
    proyecto: 'Total',
    periodo: null,
    trabajadores: total.trabajadores,
    pagos: total.pagos,
    dias: textoDias(total.dias),
    devengado: pesos(total.devengado),
    otrosPagos: pesos(total.otrosPagos),
    descontado: pesos(total.descontado),
    pagado: pesos(total.pagado),
  });

  const porObra: SeccionReporte = {
    titulo: 'Costo de la mano de obra por obra',
    nota: 'El costo de la obra es lo devengado (días, horas extra y otros pagos como prima o bonificación). Los anticipos y descuentos reducen lo pagado, no el costo. Los pagos anteriores a la nómina por obra no tienen obra ni días: aparecen como "General".',
    columnas: [
      { clave: 'proyecto', encabezado: 'Obra', tipo: 'texto', peso: 3 },
      { clave: 'trabajadores', encabezado: 'Trabajadores', tipo: 'entero' },
      { clave: 'pagos', encabezado: 'Pagos', tipo: 'entero' },
      { clave: 'dias', encabezado: 'Días', tipo: 'texto', alineacion: 'derecha' },
      { clave: 'devengado', encabezado: 'Costo (devengado)', tipo: 'pesos', peso: 1.5 },
      { clave: 'otrosPagos', encabezado: 'Otros pagos', tipo: 'pesos', peso: 1.3 },
      { clave: 'descontado', encabezado: 'Anticipos y desc.', tipo: 'pesos', peso: 1.5 },
      { clave: 'pagado', encabezado: 'Pagado', tipo: 'pesos', peso: 1.5 },
    ],
    filas: agrupar(pagos, false).map(fila),
    totales: totales(),
  };

  const porQuincena: SeccionReporte = {
    titulo: 'Costo por obra y quincena',
    columnas: [
      { clave: 'proyecto', encabezado: 'Obra', tipo: 'texto', peso: 3 },
      { clave: 'periodo', encabezado: 'Período', tipo: 'texto', peso: 2.5 },
      { clave: 'trabajadores', encabezado: 'Trabajadores', tipo: 'entero' },
      { clave: 'dias', encabezado: 'Días', tipo: 'texto', alineacion: 'derecha' },
      { clave: 'devengado', encabezado: 'Costo (devengado)', tipo: 'pesos', peso: 1.5 },
      { clave: 'pagado', encabezado: 'Pagado', tipo: 'pesos', peso: 1.5 },
    ],
    filas: agrupar(pagos, true).map(fila),
    totales: totales(),
  };

  // Un renglón por trabajador con todas sus obras juntas: lo que sirve para ver a cada persona en la quincena y descubrir una doble liquidación.
  const consolidadas = consolidarPorTrabajador(pagos);
  const consolidado = recortarDetalle(
    consolidadas.map(
      (c): FilaReporte => ({
        trabajador: c.trabajador,
        cargo: c.cargo,
        obras: c.obras,
        pagos: c.pagos,
        dias: textoDias(c.dias),
        devengado: pesos(c.devengado),
        otrosPagos: pesos(c.otrosPagos),
        descontado: pesos(c.descontado),
        pagado: pesos(c.pagado),
        revisar: c.alertas.length > 0 ? c.alertas.join(' · ') : null,
      }),
    ),
  );
  const porRevisar = consolidadas.filter((c) => c.alertas.length > 0).length;
  const consolidadoPorTrabajador: SeccionReporte = {
    titulo: 'Consolidado por trabajador (todas las obras)',
    nota: 'Un renglón por trabajador con sus pagos de todas las obras. Arriba salen quienes hay que revisar: más días de los que tiene el período, o dos pagos de la misma obra con períodos que se cruzan (señal de una posible doble liquidación). Los pagos sin obra ni días no entran en esa revisión.',
    columnas: [
      { clave: 'trabajador', encabezado: 'Trabajador', tipo: 'texto', peso: 2.4 },
      // Las alertas van justo después del nombre para que se vean sin deslizar la tabla.
      { clave: 'revisar', encabezado: 'Revisar', tipo: 'texto', peso: 2.4 },
      { clave: 'obras', encabezado: 'Obras', tipo: 'texto', peso: 2.2 },
      { clave: 'cargo', encabezado: 'Cargo', tipo: 'texto', peso: 1.3 },
      { clave: 'pagos', encabezado: 'Pagos', tipo: 'entero', peso: 0.6 },
      { clave: 'dias', encabezado: 'Días', tipo: 'texto', peso: 0.7, alineacion: 'derecha' },
      { clave: 'devengado', encabezado: 'Devengado', tipo: 'pesos', peso: 1.2 },
      { clave: 'otrosPagos', encabezado: 'Otros pagos', tipo: 'pesos', peso: 1.1 },
      { clave: 'descontado', encabezado: 'Anticipos y desc.', tipo: 'pesos', peso: 1.2 },
      { clave: 'pagado', encabezado: 'Pagado', tipo: 'pesos', peso: 1.2 },
    ],
    filas: consolidado.filas,
    filasTotales: consolidado.filasTotales,
    totales: {
      trabajador: 'Total',
      cargo: null,
      obras: null,
      pagos: total.pagos,
      dias: textoDias(total.dias),
      devengado: pesos(total.devengado),
      otrosPagos: pesos(total.otrosPagos),
      descontado: pesos(total.descontado),
      pagado: pesos(total.pagado),
      revisar: porRevisar > 0 ? `${porRevisar} por revisar` : null,
    },
  };

  const detalle = recortarDetalle(
    [...pagos]
      .sort((a, b) => (a.proyecto ?? '￿').localeCompare(b.proyecto ?? '￿', 'es') || b.periodoInicio.localeCompare(a.periodoInicio) || a.trabajador.localeCompare(b.trabajador, 'es'))
      .map(
        (pago): FilaReporte => ({
          proyecto: pago.proyecto ?? NOMBRE_SIN_PROYECTO,
          periodo: periodoTexto(pago),
          trabajador: pago.trabajador,
          cargo: pago.cargo,
          dias: textoDias(pago.dias),
          valorDia: pago.valorDia === null ? null : pesos(pago.valorDia),
          horasExtra: pago.valorHorasExtra === null ? null : pesos(pago.valorHorasExtra),
          otrosPagos: pago.valorOtrosPagos === null || pago.valorOtrosPagos.isZero() ? null : pesos(pago.valorOtrosPagos),
          devengado: pesos(pago.devengado),
          descontado: pesos(descontado(pago)),
          pagado: pesos(pago.pagado),
        }),
      ),
  );
  const porTrabajador: SeccionReporte = {
    titulo: 'Detalle por trabajador',
    columnas: [
      { clave: 'proyecto', encabezado: 'Obra', tipo: 'texto', peso: 1.7 },
      { clave: 'periodo', encabezado: 'Período', tipo: 'texto', peso: 1.8 },
      { clave: 'trabajador', encabezado: 'Trabajador', tipo: 'texto', peso: 2.1 },
      { clave: 'cargo', encabezado: 'Cargo', tipo: 'texto', peso: 1.1 },
      { clave: 'dias', encabezado: 'Días', tipo: 'texto', peso: 0.7, alineacion: 'derecha' },
      { clave: 'valorDia', encabezado: 'Valor día', tipo: 'pesos' },
      { clave: 'horasExtra', encabezado: 'Horas extra', tipo: 'pesos' },
      { clave: 'otrosPagos', encabezado: 'Otros pagos', tipo: 'pesos' },
      { clave: 'devengado', encabezado: 'Devengado', tipo: 'pesos' },
      { clave: 'descontado', encabezado: 'Anticipos y desc.', tipo: 'pesos' },
      { clave: 'pagado', encabezado: 'Pagado', tipo: 'pesos' },
    ],
    filas: detalle.filas,
    filasTotales: detalle.filasTotales,
  };

  // CC-10: cada prima, bonificación u otro pago con su nombre. Solo aparece cuando hay alguno en el período.
  const conOtros = pagos.filter((p) => p.otrosPagos.length > 0);
  if (conOtros.length === 0) return [porObra, porQuincena, consolidadoPorTrabajador, porTrabajador];
  const lineas = recortarDetalle(
    [...conOtros]
      .sort((a, b) => b.periodoInicio.localeCompare(a.periodoInicio) || a.trabajador.localeCompare(b.trabajador, 'es'))
      .flatMap((pago) =>
        pago.otrosPagos.map(
          (otro): FilaReporte => ({
            trabajador: pago.trabajador,
            proyecto: pago.proyecto ?? NOMBRE_SIN_PROYECTO,
            periodo: periodoTexto(pago),
            concepto: nombreOtroPago(otro),
            valor: pesos(otro.valor),
          }),
        ),
      ),
  );
  const totalOtros = conOtros.reduce((suma, p) => p.otrosPagos.reduce((s, o) => s.plus(o.valor), suma), CERO());
  const otrosPagos: SeccionReporte = {
    titulo: 'Otros pagos (prima, bonificaciones, liquidaciones por retiro)',
    nota: 'Valores digitados al liquidar; el sistema no los calcula. Ya están incluidos en el devengado de la obra.',
    columnas: [
      { clave: 'trabajador', encabezado: 'Trabajador', tipo: 'texto', peso: 2.3 },
      { clave: 'proyecto', encabezado: 'Obra', tipo: 'texto', peso: 2 },
      { clave: 'periodo', encabezado: 'Período', tipo: 'texto', peso: 2 },
      { clave: 'concepto', encabezado: 'Concepto', tipo: 'texto', peso: 2.6 },
      { clave: 'valor', encabezado: 'Valor', tipo: 'pesos', peso: 1.2 },
    ],
    filas: lineas.filas,
    filasTotales: lineas.filasTotales,
    totales: { trabajador: 'Total', proyecto: null, periodo: null, concepto: null, valor: pesos(totalOtros) },
  };
  return [porObra, porQuincena, consolidadoPorTrabajador, porTrabajador, otrosPagos];
}
