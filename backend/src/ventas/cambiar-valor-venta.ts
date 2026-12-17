import { formatearCOP } from '../common/formato.util.js';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoCuota } from '../generated/prisma/enums.js';
import { type CuotaConValor, ValoresInvalidos } from './ajustar-valores.js';

// Cambiar el valor total de una venta ya registrada (CC-15, RF-VEN-18). Funciones puras, sin base de datos.
//
// Reglas:
//  - El nuevo valor es un número entero de pesos mayor a cero, distinto al actual y MAYOR a lo ya pagado.
//  - Una cuota pagada no se toca. Una con pagos parciales tampoco se mueve por defecto (su saldo se paga primero).
//  - Por defecto, la diferencia se reparte en partes iguales entre las cuotas que faltan y no tienen ningún pago (la cuota inicial
//    cuenta como una más); el sobrante de la división va a la última. Si todas las que faltan tienen pagos parciales, la diferencia
//    va a la última de ellas. El usuario puede repartirla a mano; las reglas de valores son las de CC-08 (`calcularCambiosDeValor`).

const CERO = new Prisma.Decimal(0);
const nombre = (numero: number) => (numero === 0 ? 'la cuota inicial' : `la cuota ${numero}`);

export const sumaDeCuotas = (cuotas: { valor: Prisma.Decimal }[]) => cuotas.reduce((total, c) => total.plus(c.valor), CERO);

export function validarNuevoValorTotal(cuotas: CuotaConValor[], nuevoTotal: Prisma.Decimal): void {
  if (!nuevoTotal.isFinite() || nuevoTotal.decimalPlaces() !== 0 || nuevoTotal.lessThanOrEqualTo(CERO)) {
    throw new ValoresInvalidos('El nuevo valor de la venta debe ser un número entero de pesos mayor a cero');
  }
  const actual = sumaDeCuotas(cuotas);
  if (nuevoTotal.equals(actual)) throw new ValoresInvalidos(`El valor de la venta ya es ${formatearCOP(actual)}: no hay nada que cambiar`);
  const pagado = cuotas.reduce((total, c) => total.plus(c.pagado), CERO);
  if (nuevoTotal.lessThanOrEqualTo(pagado)) {
    throw new ValoresInvalidos(`El cliente ya pagó ${formatearCOP(pagado)}: el nuevo valor de la venta tiene que ser mayor a lo pagado`);
  }
}

// Los valores nuevos que resultan de repartir la diferencia entre el valor actual y el nuevo (ver las reglas arriba).
export function repartirDiferencia(cuotas: CuotaConValor[], nuevoTotal: Prisma.Decimal): { numero: number; valor: Prisma.Decimal }[] {
  validarNuevoValorTotal(cuotas, nuevoTotal);
  const diferencia = nuevoTotal.minus(sumaDeCuotas(cuotas));

  const faltan = cuotas.filter((c) => c.estado !== EstadoCuota.PAGADA).sort((a, b) => a.numero - b.numero);
  if (faltan.length === 0) throw new ValoresInvalidos('Todas las cuotas ya están pagadas: no hay dónde repartir la diferencia');
  const sinPagos = faltan.filter((c) => c.pagado.isZero());
  const destino = sinPagos.length > 0 ? sinPagos : [faltan[faltan.length - 1]];

  // Parte igual hacia cero (para que el sobrante, de signo igual a la diferencia, se sume a la última sin cambiar el total).
  const parte = diferencia.div(destino.length).toDecimalPlaces(0, Prisma.Decimal.ROUND_DOWN);
  const sobrante = diferencia.minus(parte.mul(destino.length));
  return destino.map((cuota, i) => {
    const valor = cuota.valor.plus(parte).plus(i === destino.length - 1 ? sobrante : CERO);
    if (valor.lessThanOrEqualTo(CERO)) {
      throw new ValoresInvalidos(`Con ese valor, ${nombre(cuota.numero)} quedaría en cero o menos: reparte la rebaja a mano entre las cuotas que faltan`);
    }
    return { numero: cuota.numero, valor };
  });
}
