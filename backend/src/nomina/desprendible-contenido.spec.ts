import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { construirContenidoDesprendible, type EntradaContenidoDesprendible } from './desprendible-contenido.js';

const D = (v: string) => new Prisma.Decimal(v);

const EMPRESA = {
  nombreComercial: 'Empresa de prueba',
  razonSocial: 'Empresa de prueba SAS',
  nit: '900000000',
  direccion: null,
  telefonos: null,
  correo: null,
  logoRuta: null,
  colorPrimario: '#2563eb',
  textoLegal: null,
};

function entrada(cambios: Partial<EntradaContenidoDesprendible> = {}): EntradaContenidoDesprendible {
  return {
    numeroTexto: 'N-000001',
    fechaEmision: new Date('2031-03-15T15:00:00Z'),
    empresa: EMPRESA,
    trabajador: { nombre: 'Ana de Prueba', documento: '1000000001', cargo: 'Oficial' },
    obra: 'Obra de prueba',
    periodoInicio: new Date(2031, 2, 1),
    periodoFin: new Date(2031, 2, 15),
    fechaPago: new Date(2031, 2, 15),
    medioPago: 'EFECTIVO',
    cuenta: null,
    dias: D('7.5'),
    valorDia: D('60000'),
    salarioBase: D('450000'),
    horasExtra: D('3.5'),
    valorHoraExtra: D('9000'),
    valorHorasExtra: D('31500'),
    novedades: [{ tipo: 'ANTICIPO', valor: D('100000'), descripcion: 'Semana 1' }],
    valorPagado: D('381500'),
    observaciones: null,
    ...cambios,
  };
}

describe('construirContenidoDesprendible (CC-14, RF-PER-33)', () => {
  it('arma los renglones de un pago por día: días, horas extra y anticipo', () => {
    const c = construirContenidoDesprendible(entrada());
    expect(c.conceptos.map((x) => [x.etiqueta, x.detalle, x.valor, x.tipo])).toEqual([
      ['Días trabajados', '7,5 × $60.000', '450000', 'suma'],
      ['Horas extra', '3,5 × $9.000', '31500', 'suma'],
      ['Anticipo', 'Semana 1', '100000', 'resta'],
    ]);
    expect(c.totalDevengado).toBe('481500');
    expect(c.totalDescuentos).toBe('100000');
    expect(c.valorPagado).toBe('381500');
    expect(c.periodoInicio).toBe('2031-03-01');
    expect(c.periodoFin).toBe('2031-03-15');
    expect(c.medioPagoEtiqueta).toBe('Efectivo');
    expect(c.valorEnLetras).toMatch(/TRESCIENTOS OCHENTA Y UN MIL QUINIENTOS PESOS/i);
  });

  it('lo devengado menos los descuentos es lo pagado', () => {
    const c = construirContenidoDesprendible(entrada());
    expect(D(c.totalDevengado).minus(c.totalDescuentos).toString()).toBe(c.valorPagado);
  });

  it('un otro pago (prima) suma con su descripción', () => {
    const c = construirContenidoDesprendible(
      entrada({ novedades: [{ tipo: 'PRIMA_SERVICIOS', valor: D('300000'), descripcion: 'Prima del semestre' }], valorPagado: D('781500') }),
    );
    const prima = c.conceptos.find((x) => x.etiqueta === 'Prima de servicios');
    expect(prima).toEqual({ etiqueta: 'Prima de servicios', detalle: 'Prima del semestre', valor: '300000', tipo: 'suma' });
    expect(c.totalDevengado).toBe('781500');
    expect(c.totalDescuentos).toBe('0');
  });

  it('un pago aparte (cero días) no lleva el renglón de días', () => {
    const c = construirContenidoDesprendible(
      entrada({ dias: D('0'), salarioBase: D('0'), horasExtra: D('0'), valorHorasExtra: D('0'), novedades: [{ tipo: 'BONIFICACION', valor: D('200000'), descripcion: null }], valorPagado: D('200000') }),
    );
    expect(c.conceptos.map((x) => x.etiqueta)).toEqual(['Bonificación']);
    expect(c.totalDevengado).toBe('200000');
  });

  it('un pago anterior a CC-05 (sin días) sale con su salario del período', () => {
    const c = construirContenidoDesprendible(
      entrada({ dias: null, valorDia: null, horasExtra: null, valorHoraExtra: null, valorHorasExtra: null, salarioBase: D('1000000'), novedades: [{ tipo: 'HORAS_EXTRA', valor: D('50000'), descripcion: null }, { tipo: 'DESCUENTO', valor: D('20000'), descripcion: 'Préstamo' }], valorPagado: D('1030000') }),
    );
    expect(c.conceptos.map((x) => [x.etiqueta, x.tipo])).toEqual([['Salario del período', 'suma'], ['Horas extra', 'suma'], ['Descuento', 'resta']]);
    expect(c.totalDevengado).toBe('1050000');
    expect(c.totalDescuentos).toBe('20000');
  });

  it('la fotografía incluye la cuenta de la empresa sin número y las observaciones recortadas', () => {
    const c = construirContenidoDesprendible(entrada({ medioPago: 'TRANSFERENCIA', cuenta: { banco: 'Banco de prueba', alias: 'Ahorros' }, observaciones: '  Pago de la quincena  ' }));
    expect(c.cuenta).toEqual({ banco: 'Banco de prueba', alias: 'Ahorros' });
    expect(c.observaciones).toBe('Pago de la quincena');
  });
});
