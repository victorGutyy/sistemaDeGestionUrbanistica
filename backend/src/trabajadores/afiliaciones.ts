import { TipoContrato, TipoEntidadSS } from '../generated/prisma/enums.js';

// Reglas de las afiliaciones de un trabajador a la seguridad social (RF-PER-04). Son funciones puras: la base de datos
// y el servicio las usan, pero aquí no se lee ni se escribe nada.

// Entidades a las que debe estar afiliado un trabajador vinculado a la empresa. Quien presta servicios como
// independiente paga su propia seguridad social: no se le exige ni se le alerta.
export const TIPOS_AFILIACION_REQUERIDOS: readonly TipoEntidadSS[] = [TipoEntidadSS.EPS, TipoEntidadSS.AFP, TipoEntidadSS.CESANTIAS, TipoEntidadSS.ARL, TipoEntidadSS.CAJA];

export function exigeAfiliaciones(tipoContrato: TipoContrato): boolean {
  return tipoContrato !== TipoContrato.PRESTACION_SERVICIOS;
}

export interface AfiliacionVigente {
  id: string;
  entidadId: string;
  claseRiesgoId: string | null;
  fechaInicio: Date;
}

export interface AfiliacionNueva {
  entidadId: string;
  claseRiesgoId: string | null;
  fechaInicio: Date;
}

export type ResultadoCambio = { ok: true; cerrar: { id: string; fechaFin: Date } | null } | { ok: false; error: string };

const formatoFecha = (fecha: Date) =>
  `${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}/${fecha.getFullYear()}`;

// Registrar una afiliación nueva cierra la vigente del mismo tipo el día anterior (así no se traslapan). Si es la misma
// entidad y la misma clase de riesgo no hay nada que cambiar. La fecha de inicio debe ser posterior a la de la vigente.
export function resolverCambioDeAfiliacion(vigente: AfiliacionVigente | null, nueva: AfiliacionNueva): ResultadoCambio {
  if (!vigente) return { ok: true, cerrar: null };
  if (vigente.entidadId === nueva.entidadId && vigente.claseRiesgoId === nueva.claseRiesgoId) {
    return { ok: false, error: 'El trabajador ya tiene esa afiliación vigente. Si solo hay que cambiar la fecha, usa Corregir fecha' };
  }
  if (nueva.fechaInicio.getTime() <= vigente.fechaInicio.getTime()) {
    return { ok: false, error: `La nueva afiliación debe empezar después de la actual, que empezó el ${formatoFecha(vigente.fechaInicio)}` };
  }
  const fechaFin = new Date(nueva.fechaInicio.getFullYear(), nueva.fechaInicio.getMonth(), nueva.fechaInicio.getDate() - 1);
  return { ok: true, cerrar: { id: vigente.id, fechaFin } };
}

export interface TramoDeAfiliacion {
  id: string;
  fechaInicio: Date;
  fechaFin: Date | null;
}

export interface CorreccionDeFechas {
  fechaInicio?: Date;
  fechaFin?: Date;
}

export type ResultadoCorreccion = { ok: true; fechaInicio: Date; fechaFin: Date | null } | { ok: false; error: string };

// Corregir las fechas de una afiliación ya registrada (CC-11, RF-PER-30): sirve para poner la fecha real en la que el
// trabajador quedó afiliado. No cambia la entidad ni la clase de riesgo. La afiliación abierta sigue abierta (para
// terminarla está "cerrar"). Las demás afiliaciones del mismo tipo no se tocan: si la fecha nueva se cruza con una de ellas,
// se rechaza y se dice con cuál, para corregir primero esa.
export function resolverCorreccionDeFechas(
  afiliacion: TramoDeAfiliacion,
  otrasDelMismoTipo: readonly TramoDeAfiliacion[],
  fechaIngreso: Date,
  cambios: CorreccionDeFechas,
): ResultadoCorreccion {
  if (cambios.fechaInicio === undefined && cambios.fechaFin === undefined) {
    return { ok: false, error: 'Indica la fecha que quieres corregir' };
  }
  if (cambios.fechaFin !== undefined && afiliacion.fechaFin === null) {
    return { ok: false, error: 'Esa afiliación sigue vigente: para ponerle fecha de fin usa Cerrar' };
  }
  const fechaInicio = cambios.fechaInicio ?? afiliacion.fechaInicio;
  const fechaFin = cambios.fechaFin ?? afiliacion.fechaFin;
  if (cambios.fechaInicio !== undefined && fechaInicio.getTime() < fechaIngreso.getTime()) {
    return { ok: false, error: `La afiliación no puede empezar antes de la fecha de ingreso del trabajador (${formatoFecha(fechaIngreso)})` };
  }
  if (fechaFin && fechaFin.getTime() < fechaInicio.getTime()) {
    return { ok: false, error: 'La fecha de fin no puede ser anterior al inicio de la afiliación' };
  }
  if (fechaInicio.getTime() === afiliacion.fechaInicio.getTime() && (fechaFin?.getTime() ?? null) === (afiliacion.fechaFin?.getTime() ?? null)) {
    return { ok: false, error: 'Esa ya es la fecha registrada: no hay nada que corregir' };
  }
  for (const otra of otrasDelMismoTipo) {
    const terminaAntes = otra.fechaFin !== null && otra.fechaFin.getTime() < fechaInicio.getTime();
    const empiezaDespues = fechaFin !== null && otra.fechaInicio.getTime() > fechaFin.getTime();
    if (!terminaAntes && !empiezaDespues) {
      const rango = otra.fechaFin ? `del ${formatoFecha(otra.fechaInicio)} al ${formatoFecha(otra.fechaFin)}` : `desde el ${formatoFecha(otra.fechaInicio)}`;
      return { ok: false, error: `Esas fechas se cruzan con otra afiliación del mismo tipo (${rango}): corrige primero esa` };
    }
  }
  return { ok: true, fechaInicio, fechaFin };
}
