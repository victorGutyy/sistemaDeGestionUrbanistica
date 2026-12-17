import { Prisma } from '../generated/prisma/client.js';

// CC-14 (RF-PER-33): el total de días que un trabajador laboró en la quincena de un pago, sumando TODAS las obras. Se cuentan los
// pagos del mismo trabajador cuyo período se cruza con el del pago (el mismo criterio de los avisos de "días de más" al liquidar y
// de las alertas del reporte de mano de obra). El pago mismo cuenta, porque también está en la base.

export interface PagoParaDiasQuincena {
  trabajadorId: string;
  periodoInicio: Date;
  periodoFin: Date;
  dias: Prisma.Decimal | null;
  proyecto: { nombre: string } | null;
}

export interface DiasQuincena {
  /** Total de días de la quincena en todas las obras (texto decimal, por ejemplo "15" o "7.5"). */
  total: string;
  /** Lo que aportó cada obra, en orden alfabético. */
  obras: { obra: string; dias: string }[];
}

const NOMBRE_SIN_OBRA = 'Sin obra';

// Los pagos de `todos` que se cruzan con el período de `pago` y son del mismo trabajador (incluido el propio).
export function pagosDeLaQuincena<T extends PagoParaDiasQuincena>(pago: PagoParaDiasQuincena, todos: T[]): T[] {
  return todos.filter(
    (otro) => otro.trabajadorId === pago.trabajadorId && otro.dias !== null && otro.periodoInicio <= pago.periodoFin && otro.periodoFin >= pago.periodoInicio,
  );
}

// null si no hay días (por ejemplo, un pago "aparte" de prima): en ese caso el desprendible no lleva la línea.
export function calcularDiasQuincena(pagos: PagoParaDiasQuincena[]): DiasQuincena | null {
  const porObra = new Map<string, Prisma.Decimal>();
  for (const pago of pagos) {
    if (pago.dias === null) continue;
    const obra = pago.proyecto?.nombre ?? NOMBRE_SIN_OBRA;
    porObra.set(obra, (porObra.get(obra) ?? new Prisma.Decimal(0)).plus(pago.dias));
  }
  const obras = [...porObra.entries()]
    .filter(([, dias]) => dias.greaterThan(0))
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([obra, dias]) => ({ obra, dias: dias.toString() }));
  if (obras.length === 0) return null;
  const total = obras.reduce((suma, o) => suma.plus(o.dias), new Prisma.Decimal(0));
  return { total: total.toString(), obras };
}
