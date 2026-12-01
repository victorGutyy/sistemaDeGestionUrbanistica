import { describe, expect, it } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { alertasDeTrabajador, consolidarPorTrabajador } from './consolidado-trabajador.js';
import { NOMBRE_SIN_PROYECTO } from './egresos.js';
import type { PagoManoDeObra } from './mano-de-obra.js';

const D = (valor: string | number) => new Prisma.Decimal(valor);

// Todos los datos son inventados.
const pago = (cambios: Partial<PagoManoDeObra>): PagoManoDeObra => ({
  proyecto: 'Obra Uno',
  periodoInicio: '2026-11-16',
  periodoFin: '2026-11-30',
  trabajadorId: 't-1',
  trabajador: 'Ana Inventada',
  cargo: 'Ayudante',
  dias: D(8),
  valorDia: D(60000),
  valorHorasExtra: D(0),
  valorOtrosPagos: null,
  otrosPagos: [],
  devengado: D(480000),
  pagado: D(480000),
  ...cambios,
});

describe('alertasDeTrabajador (posibles dobles liquidaciones)', () => {
  it('dos obras de la misma quincena que suman exactamente los días del período no es una alerta', () => {
    expect(alertasDeTrabajador([pago({ dias: D(8) }), pago({ proyecto: 'Obra Dos', dias: D(7) })])).toEqual([]);
  });

  it('más días de los que tiene el período se avisa, con el rango', () => {
    // 8 + 9 = 17 días en una quincena de 15 (16 al 30 de noviembre).
    expect(alertasDeTrabajador([pago({ dias: D(8) }), pago({ proyecto: 'Obra Dos', dias: D(9) })])).toEqual(['17 días en un período de 15 (16/11 al 30/11)']);
  });

  it('medio día cuenta: 15,5 días en 15 se avisa y 15 no', () => {
    expect(alertasDeTrabajador([pago({ dias: D('15.5') })])).toEqual(['15,5 días en un período de 15 (16/11 al 30/11)']);
    expect(alertasDeTrabajador([pago({ dias: D(15) })])).toEqual([]);
  });

  it('dos pagos de la misma obra con el mismo período son una doble liquidación (se cruzan y suman de más)', () => {
    const alertas = alertasDeTrabajador([pago({ dias: D(10) }), pago({ dias: D(10) })]);
    expect(alertas).toContain('Pagos que se cruzan en Obra Uno');
    expect(alertas).toContain('20 días en un período de 15 (16/11 al 30/11)');
  });

  it('dos pagos de la misma obra con fechas casi iguales (16-30 y 16-29) también se detectan: el hueco que el bloqueo exacto no cubría', () => {
    const alertas = alertasDeTrabajador([pago({ dias: D(8) }), pago({ periodoFin: '2026-11-29', dias: D(7) })]);
    expect(alertas).toContain('Pagos que se cruzan en Obra Uno');
  });

  it('quincenas seguidas de la misma obra no se cruzan ni suman de más', () => {
    const alertas = alertasDeTrabajador([
      pago({ periodoInicio: '2026-11-01', periodoFin: '2026-11-15', dias: D(15) }),
      pago({ periodoInicio: '2026-11-16', periodoFin: '2026-11-30', dias: D(15) }),
    ]);
    expect(alertas).toEqual([]);
  });

  it('pagos sin obra o sin días (anteriores a la nómina por obra) no se comparan', () => {
    expect(alertasDeTrabajador([pago({ proyecto: null, dias: null }), pago({ dias: D(15) })])).toEqual([]);
  });

  it('un período que abarca dos quincenas cuenta sus días de calendario', () => {
    // Un pago del 1 al 30 de noviembre con 28 días y otro del 16 al 30 con 5: 33 días en 30.
    const alertas = alertasDeTrabajador([pago({ periodoInicio: '2026-11-01', dias: D(28) }), pago({ proyecto: 'Obra Dos', dias: D(5) })]);
    expect(alertas).toEqual(['33 días en un período de 30 (01/11 al 30/11)']);
  });
});

describe('consolidarPorTrabajador', () => {
  it('suma los pagos de cada trabajador en todas las obras', () => {
    const [ana] = consolidarPorTrabajador([
      pago({ dias: D(8), devengado: D(480000), pagado: D(480000) }),
      pago({ proyecto: 'Obra Dos', dias: D(7), devengado: D(420000), pagado: D(320000) }),
    ]);
    expect(ana).toMatchObject({ trabajador: 'Ana Inventada', obras: 'Obra Dos, Obra Uno', pagos: 2, alertas: [] });
    expect(ana.dias.toString()).toBe('15');
    expect(ana.devengado.toString()).toBe('900000');
    expect(ana.descontado.toString()).toBe('100000');
    expect(ana.pagado.toString()).toBe('800000');
  });

  it('los trabajadores con alertas salen primero y el resto por nombre', () => {
    const filas = consolidarPorTrabajador([
      pago({ trabajadorId: 't-b', trabajador: 'Beto Inventado', dias: D(15) }),
      pago({ trabajadorId: 't-a', trabajador: 'Ana Inventada', dias: D(8) }),
      pago({ trabajadorId: 't-z', trabajador: 'Zoe Inventada', dias: D(10) }),
      pago({ trabajadorId: 't-z', trabajador: 'Zoe Inventada', dias: D(10) }), // doble liquidación
    ]);
    expect(filas.map((f) => f.trabajador)).toEqual(['Zoe Inventada', 'Ana Inventada', 'Beto Inventado']);
    expect(filas[0].alertas.length).toBeGreaterThan(0);
  });

  it('un pago sin obra se muestra como la obra general y suma al total pero no genera alertas', () => {
    const [fila] = consolidarPorTrabajador([pago({ proyecto: null, dias: null, devengado: D(250000), pagado: D(250000) })]);
    expect(fila).toMatchObject({ obras: NOMBRE_SIN_PROYECTO, pagos: 1, alertas: [] });
    expect(fila.dias.toString()).toBe('0');
    expect(fila.devengado.toString()).toBe('250000');
  });

  it('sin pagos no hay renglones', () => {
    expect(consolidarPorTrabajador([])).toEqual([]);
  });
});

describe('pagos aparte con cero días (CC-10)', () => {
  it('una prima aparte (cero días) no cuenta como días ni como cruce con la quincena de la misma obra', () => {
    const quincena = pago({ dias: D(15), periodoInicio: '2026-11-16', periodoFin: '2026-11-30' });
    const aparte = pago({ dias: D(0), periodoInicio: '2026-11-16', periodoFin: '2026-11-30', devengado: D(300000), pagado: D(300000), valorOtrosPagos: D(300000) });
    expect(alertasDeTrabajador([quincena, aparte])).toEqual([]);
  });

  it('el consolidado suma lo que fue otros pagos', () => {
    const filas = consolidarPorTrabajador([pago({ dias: D(15), valorOtrosPagos: D(300000), devengado: D(1200000) }), pago({ proyecto: 'Obra Dos', dias: D(0), valorOtrosPagos: D(80000), devengado: D(80000), pagado: D(80000) })]);
    expect(filas[0].otrosPagos.toString()).toBe('380000');
  });
});
