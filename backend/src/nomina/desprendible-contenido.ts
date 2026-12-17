import type { EmpresaRecibo } from '../abonos/recibo-contenido.js';
import { formatearFechaISO } from '../common/fecha.util.js';
import { ETIQUETA_MEDIO_PAGO } from '../common/medio-pago.js';
import { valorEnLetras } from '../common/numero-a-letras.js';
import { Prisma } from '../generated/prisma/client.js';
import { TipoNovedad, type MedioPago } from '../generated/prisma/enums.js';
import { esOtroPago } from './calculo-pago.js';
import type { DiasQuincena } from './dias-quincena.js';

// CC-14 (RF-PER-08 y RF-PER-33): "fotografía" de un desprendible de pago. Se guarda tal cual al emitirlo y el PDF siempre sale de
// ella: si luego cambia el valor día del trabajador, la obra o la configuración de la empresa, el desprendible ya impreso no cambia.

export interface ConceptoDesprendible {
  etiqueta: string;
  detalle: string | null;
  valor: string;
  // 'suma' va en la columna de lo devengado; 'resta' en la de descuentos.
  tipo: 'suma' | 'resta';
}

export interface ContenidoDesprendible {
  version: 1;
  numeroTexto: string;
  fechaEmision: string;
  empresa: EmpresaRecibo;
  trabajador: { nombre: string; documento: string; cargo: string };
  obra: string | null;
  // Fechas en formato AAAA-MM-DD (sin hora: una fecha sola no cambia de día por la zona horaria).
  periodoInicio: string;
  periodoFin: string;
  fechaPago: string;
  medioPagoEtiqueta: string;
  // La cuenta de la empresa de la que salió el dinero (sin número), si el medio de pago usa cuenta.
  cuenta: { banco: string; alias: string } | null;
  // Total de días laborados en la quincena en todas las obras. Falta en los desprendibles emitidos antes de este dato y en los pagos
  // sin días; el PDF entonces no lleva la línea.
  diasQuincena?: DiasQuincena;
  conceptos: ConceptoDesprendible[];
  totalDevengado: string;
  totalDescuentos: string;
  valorPagado: string;
  valorEnLetras: string;
  observaciones: string | null;
}

export const ETIQUETA_NOVEDAD_DESPRENDIBLE: Record<TipoNovedad, string> = {
  HORAS_EXTRA: 'Horas extra',
  DESCUENTO: 'Descuento',
  INCAPACIDAD: 'Incapacidad',
  ANTICIPO: 'Anticipo',
  PRIMA_SERVICIOS: 'Prima de servicios',
  BONIFICACION: 'Bonificación',
  OTRO_PAGO: 'Otro pago',
  LIQUIDACION_RETIRO: 'Liquidación por retiro',
};

export interface EntradaContenidoDesprendible {
  numeroTexto: string;
  fechaEmision: Date;
  empresa: EmpresaRecibo;
  trabajador: { nombre: string; documento: string; cargo: string };
  obra: string | null;
  periodoInicio: Date;
  periodoFin: Date;
  fechaPago: Date;
  medioPago: MedioPago;
  cuenta: { banco: string; alias: string } | null;
  dias: Prisma.Decimal | null;
  valorDia: Prisma.Decimal | null;
  /** Lo devengado por los días (en pagos anteriores a CC-05, el salario del período). */
  salarioBase: Prisma.Decimal;
  horasExtra: Prisma.Decimal | null;
  valorHoraExtra: Prisma.Decimal | null;
  valorHorasExtra: Prisma.Decimal | null;
  novedades: { tipo: TipoNovedad; valor: Prisma.Decimal; descripcion: string | null }[];
  diasQuincena?: DiasQuincena | null;
  valorPagado: Prisma.Decimal;
  observaciones: string | null;
}

// Un día se escribe sin decimales si es entero (7) y con coma si es medio día (7,5).
const escribirCantidad = (cantidad: Prisma.Decimal) => cantidad.toString().replace('.', ',');
const pesos = (valor: Prisma.Decimal) => `$${valor.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

// Arma los renglones del desprendible a partir del pago: días, horas extra, otros pagos (suman) y descuentos o anticipos (restan).
// Los pagos anteriores a CC-05 no tienen días: salen con su salario del período y sus novedades.
export function construirContenidoDesprendible(entrada: EntradaContenidoDesprendible): ContenidoDesprendible {
  const conceptos: ConceptoDesprendible[] = [];
  const hayDias = entrada.dias !== null && entrada.dias.greaterThan(0);

  if (entrada.dias !== null) {
    // Un pago "aparte" (solo prima o bonificación) tiene cero días y no lleva este renglón.
    if (hayDias) {
      conceptos.push({
        etiqueta: 'Días trabajados',
        detalle: `${escribirCantidad(entrada.dias)} × ${pesos(entrada.valorDia ?? entrada.salarioBase)}`,
        valor: entrada.salarioBase.toString(),
        tipo: 'suma',
      });
    }
  } else {
    conceptos.push({ etiqueta: 'Salario del período', detalle: null, valor: entrada.salarioBase.toString(), tipo: 'suma' });
  }

  if (entrada.valorHorasExtra !== null && entrada.valorHorasExtra.greaterThan(0)) {
    conceptos.push({
      etiqueta: 'Horas extra',
      detalle: entrada.horasExtra ? `${escribirCantidad(entrada.horasExtra)} × ${pesos(entrada.valorHoraExtra ?? entrada.valorHorasExtra)}` : null,
      valor: entrada.valorHorasExtra.toString(),
      tipo: 'suma',
    });
  }

  for (const novedad of entrada.novedades) {
    const suma = novedad.tipo === TipoNovedad.HORAS_EXTRA || esOtroPago(novedad.tipo);
    conceptos.push({
      etiqueta: ETIQUETA_NOVEDAD_DESPRENDIBLE[novedad.tipo],
      detalle: novedad.descripcion?.trim() || null,
      valor: novedad.valor.toString(),
      tipo: suma ? 'suma' : 'resta',
    });
  }

  const sumar = (tipo: 'suma' | 'resta') => conceptos.filter((c) => c.tipo === tipo).reduce((total, c) => total.plus(c.valor), new Prisma.Decimal(0));
  const totalDevengado = sumar('suma');
  const totalDescuentos = sumar('resta');

  return {
    version: 1,
    numeroTexto: entrada.numeroTexto,
    fechaEmision: entrada.fechaEmision.toISOString(),
    empresa: entrada.empresa,
    trabajador: entrada.trabajador,
    obra: entrada.obra,
    periodoInicio: formatearFechaISO(entrada.periodoInicio),
    periodoFin: formatearFechaISO(entrada.periodoFin),
    fechaPago: formatearFechaISO(entrada.fechaPago),
    medioPagoEtiqueta: ETIQUETA_MEDIO_PAGO[entrada.medioPago],
    cuenta: entrada.cuenta,
    ...(entrada.diasQuincena ? { diasQuincena: entrada.diasQuincena } : {}),
    conceptos,
    totalDevengado: totalDevengado.toString(),
    totalDescuentos: totalDescuentos.toString(),
    valorPagado: entrada.valorPagado.toString(),
    valorEnLetras: valorEnLetras(entrada.valorPagado.floor()),
    observaciones: entrada.observaciones?.trim() || null,
  };
}
