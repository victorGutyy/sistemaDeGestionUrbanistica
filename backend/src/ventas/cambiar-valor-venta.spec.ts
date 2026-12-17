import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoCuota } from '../generated/prisma/enums.js';
import { calcularCambiosDeValor, type CuotaConValor, ValoresInvalidos } from './ajustar-valores.js';
import { repartirDiferencia, sumaDeCuotas, validarNuevoValorTotal } from './cambiar-valor-venta.js';

const D = (v: number) => new Prisma.Decimal(v);
const cuota = (numero: number, valor: number, pagado = 0): CuotaConValor => ({
  id: `c${numero}`,
  numero,
  valor: D(valor),
  pagado: D(pagado),
  estado: pagado >= valor ? EstadoCuota.PAGADA : pagado > 0 ? EstadoCuota.PARCIAL : EstadoCuota.PENDIENTE,
});

// Venta de $55.000.000: cuota inicial de $16.500.000 y once cuotas de $3.500.000 (suman 55.000.000).
const PLAN: CuotaConValor[] = [cuota(0, 16_500_000), ...Array.from({ length: 11 }, (_, i) => cuota(i + 1, 3_500_000))];

const aplicar = (cuotas: CuotaConValor[], nuevoTotal: number) => {
  const pedidos = repartirDiferencia(cuotas, D(nuevoTotal));
  const cambios = calcularCambiosDeValor(cuotas, pedidos, D(nuevoTotal));
  const valores = new Map(cuotas.map((c) => [c.numero, c.valor]));
  for (const cambio of cambios) valores.set(cambio.numero, cambio.despues);
  return { pedidos, cambios, total: [...valores.values()].reduce((s, v) => s.plus(v), D(0)) };
};

describe('cambiar el valor de una venta ya registrada (CC-15, RF-VEN-18)', () => {
  it('subir el valor de 55 a 57 millones reparte los $2.000.000 en partes iguales entre las 12 cuotas sin pagos y el sobrante va a la última', () => {
    const { pedidos, total } = aplicar(PLAN, 57_000_000);
    expect(total.toString()).toBe('57000000');
    expect(pedidos).toHaveLength(12);
    // 2.000.000 / 12 = 166.666 con sobrante 8 (que se suma a la última).
    expect(pedidos[0].valor.toString()).toBe(String(16_500_000 + 166_666));
    expect(pedidos[1].valor.toString()).toBe(String(3_500_000 + 166_666));
    expect(pedidos[11].valor.toString()).toBe(String(3_500_000 + 166_666 + 8));
  });

  it('bajar el valor reparte la rebaja igual (el total siempre cuadra)', () => {
    const { total, pedidos } = aplicar(PLAN, 52_999_999);
    expect(total.toString()).toBe('52999999');
    expect(pedidos.every((p) => p.valor.isInteger() && p.valor.greaterThan(0))).toBe(true);
  });

  it('no mueve las cuotas pagadas ni las que ya tienen un pago parcial: la diferencia va solo a las que no tienen pagos', () => {
    const plan = [cuota(0, 16_500_000, 16_500_000), cuota(1, 3_500_000, 3_500_000), cuota(2, 3_500_000, 1_000_000), cuota(3, 3_500_000), cuota(4, 3_500_000)];
    const { pedidos, total } = aplicar(plan, sumaDeCuotas(plan).plus(1_000_000).toNumber());
    expect(pedidos.map((p) => p.numero)).toEqual([3, 4]);
    expect(pedidos.map((p) => p.valor.toString())).toEqual(['4000000', '4000000']);
    expect(total.toString()).toBe(sumaDeCuotas(plan).plus(1_000_000).toString());
  });

  it('si todas las cuotas que faltan tienen pagos parciales, la diferencia va a la última de ellas', () => {
    const plan = [cuota(0, 5_000_000, 5_000_000), cuota(1, 4_000_000, 1_000_000), cuota(2, 4_000_000, 500_000)];
    const { pedidos } = aplicar(plan, 14_000_000);
    expect(pedidos).toEqual([{ numero: 2, valor: D(5_000_000) }]);
  });

  it('una venta de contado (una sola cuota 0) cambia el valor de esa cuota', () => {
    const { pedidos } = aplicar([cuota(0, 40_000_000)], 42_000_000);
    expect(pedidos).toEqual([{ numero: 0, valor: D(42_000_000) }]);
  });

  it('rechaza un valor que no es entero, es cero o negativo, igual al actual o no mayor a lo ya pagado', () => {
    expect(() => validarNuevoValorTotal(PLAN, D(0))).toThrow(/mayor a cero/);
    expect(() => validarNuevoValorTotal(PLAN, new Prisma.Decimal('55000000.5'))).toThrow(/entero/);
    expect(() => validarNuevoValorTotal(PLAN, D(55_000_000))).toThrow(/nada que cambiar/);
    const conPagos = [cuota(0, 20_000_000, 20_000_000), cuota(1, 10_000_000, 4_000_000)];
    expect(() => validarNuevoValorTotal(conPagos, D(24_000_000))).toThrow(/ya pagó \$24\.000\.000/);
    expect(() => validarNuevoValorTotal(conPagos, D(23_000_000))).toThrow(ValoresInvalidos);
    expect(() => validarNuevoValorTotal(conPagos, D(24_000_001))).not.toThrow();
  });

  it('rechaza una rebaja que dejaría una cuota en cero o negativa, y pide repartirla a mano', () => {
    const plan = [cuota(0, 1_000_000, 1_000_000), cuota(1, 100_000), cuota(2, 1_000)];
    // Rebaja de $51.000: en partes iguales, la cuota 2 (de $1.000) quedaría en negativo.
    expect(() => repartirDiferencia(plan, D(1_050_000))).toThrow(/la cuota 2 quedaría en cero o menos/);
    // A mano sí se puede: casi toda la rebaja a la cuota grande, siempre que sume el nuevo total.
    const cambios = calcularCambiosDeValor(plan, [{ numero: 1, valor: D(49_000) }, { numero: 2, valor: D(1_000) }], D(1_050_000));
    expect(cambios.map((c) => c.despues.toString())).toEqual(['49000']);
  });

  it('si todo está pagado no hay dónde repartir', () => {
    expect(() => repartirDiferencia([cuota(0, 10_000_000, 10_000_000)], D(11_000_000))).toThrow(/ya están pagadas/);
  });

  it('el reparto a mano debe sumar el nuevo valor (y mantiene la regla de no bajar de lo pagado)', () => {
    const plan = [cuota(0, 5_000_000, 5_000_000), cuota(1, 4_000_000, 1_500_000), cuota(2, 4_000_000)];
    expect(() => calcularCambiosDeValor(plan, [{ numero: 2, valor: D(4_500_000) }], D(14_000_000))).toThrow(/sumar el nuevo valor de la venta, \$14\.000\.000 y sumarían \$13\.500\.000: faltan \$500\.000/);
    expect(() => calcularCambiosDeValor(plan, [{ numero: 1, valor: D(1_000_000) }, { numero: 2, valor: D(8_000_000) }], D(14_000_000))).toThrow(/ya tiene \$1\.500\.000 pagados/);
    // Sin el total esperado, el comportamiento de CC-08 no cambia: el total sigue igual.
    expect(() => calcularCambiosDeValor(plan, [{ numero: 2, valor: D(4_500_000) }])).toThrow(/seguir sumando/);
  });
});
