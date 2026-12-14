import { describe, expect, it } from 'vitest';
import { exigeAfiliaciones, resolverCambioDeAfiliacion, resolverCorreccionDeFechas, TIPOS_AFILIACION_REQUERIDOS } from './afiliaciones.js';

const VIGENTE = { id: 'a-1', entidadId: 'eps-a', claseRiesgoId: null, fechaInicio: new Date(2026, 0, 15) };

describe('resolverCambioDeAfiliacion (RF-PER-04)', () => {
  it('sin afiliación vigente no hay nada que cerrar', () => {
    expect(resolverCambioDeAfiliacion(null, { entidadId: 'eps-a', claseRiesgoId: null, fechaInicio: new Date(2026, 0, 1) })).toEqual({ ok: true, cerrar: null });
  });

  it('cambiar de entidad cierra la vigente el día anterior al inicio de la nueva', () => {
    const resultado = resolverCambioDeAfiliacion(VIGENTE, { entidadId: 'eps-b', claseRiesgoId: null, fechaInicio: new Date(2026, 6, 1) });
    expect(resultado).toEqual({ ok: true, cerrar: { id: 'a-1', fechaFin: new Date(2026, 5, 30) } });
  });

  it('el día anterior se calcula bien al pasar de mes y de año', () => {
    const alMesAnterior = resolverCambioDeAfiliacion(VIGENTE, { entidadId: 'eps-b', claseRiesgoId: null, fechaInicio: new Date(2026, 2, 1) });
    expect(alMesAnterior).toMatchObject({ ok: true, cerrar: { fechaFin: new Date(2026, 1, 28) } });
    const alAnioAnterior = resolverCambioDeAfiliacion({ ...VIGENTE, fechaInicio: new Date(2025, 5, 1) }, { entidadId: 'eps-b', claseRiesgoId: null, fechaInicio: new Date(2026, 0, 1) });
    expect(alAnioAnterior).toMatchObject({ ok: true, cerrar: { fechaFin: new Date(2025, 11, 31) } });
  });

  it('registrar la misma entidad y la misma clase de riesgo no cambia nada: se rechaza', () => {
    const resultado = resolverCambioDeAfiliacion(VIGENTE, { entidadId: 'eps-a', claseRiesgoId: null, fechaInicio: new Date(2026, 6, 1) });
    expect(resultado).toMatchObject({ ok: false, error: expect.stringMatching(/ya tiene esa afiliación/) });
  });

  it('la misma ARL con otra clase de riesgo sí es un cambio', () => {
    const arl = { id: 'a-2', entidadId: 'arl-a', claseRiesgoId: 'clase-1', fechaInicio: new Date(2026, 0, 15) };
    expect(resolverCambioDeAfiliacion(arl, { entidadId: 'arl-a', claseRiesgoId: 'clase-3', fechaInicio: new Date(2026, 6, 1) })).toMatchObject({ ok: true, cerrar: { id: 'a-2' } });
  });

  it('la nueva debe empezar después de la vigente (ni el mismo día ni antes)', () => {
    for (const inicio of [new Date(2026, 0, 15), new Date(2026, 0, 10)]) {
      const resultado = resolverCambioDeAfiliacion(VIGENTE, { entidadId: 'eps-b', claseRiesgoId: null, fechaInicio: inicio });
      expect(resultado).toMatchObject({ ok: false, error: expect.stringContaining('15/01/2026') });
    }
  });
});

describe('afiliaciones exigidas', () => {
  it('se exigen las cinco: EPS, pensión, cesantías, ARL y caja', () => {
    expect([...TIPOS_AFILIACION_REQUERIDOS].sort()).toEqual(['AFP', 'ARL', 'CAJA', 'CESANTIAS', 'EPS']);
  });

  it('quien presta servicios por su cuenta no las necesita; los demás contratos sí', () => {
    expect(exigeAfiliaciones('PRESTACION_SERVICIOS')).toBe(false);
    for (const contrato of ['OBRA_LABOR', 'TERMINO_FIJO', 'TERMINO_INDEFINIDO'] as const) {
      expect(exigeAfiliaciones(contrato), contrato).toBe(true);
    }
  });
});

describe('resolverCorreccionDeFechas (CC-11, RF-PER-30)', () => {
  const INGRESO = new Date(2026, 0, 1);
  const VIGENTE_ACTUAL = { id: 'a-2', fechaInicio: new Date(2026, 11, 14), fechaFin: null };
  const CERRADA = { id: 'a-1', fechaInicio: new Date(2026, 0, 15), fechaFin: new Date(2026, 11, 13) };

  it('corrige la fecha de inicio de la afiliación vigente (el caso de quien quedó con la fecha de hoy)', () => {
    const r = resolverCorreccionDeFechas({ ...VIGENTE_ACTUAL }, [], INGRESO, { fechaInicio: new Date(2026, 7, 4) });
    expect(r).toEqual({ ok: true, fechaInicio: new Date(2026, 7, 4), fechaFin: null });
  });

  it('no deja empezar antes del ingreso del trabajador', () => {
    const r = resolverCorreccionDeFechas(VIGENTE_ACTUAL, [], INGRESO, { fechaInicio: new Date(2025, 11, 31) });
    expect(r).toMatchObject({ ok: false });
  });

  it('un inicio que se cruza con la afiliación anterior se rechaza y dice cuál es', () => {
    const r = resolverCorreccionDeFechas(VIGENTE_ACTUAL, [CERRADA], INGRESO, { fechaInicio: new Date(2026, 5, 1) });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/15\/01\/2026 al 13\/12\/2026/) });
  });

  it('empezar justo el día siguiente al fin de la anterior es válido', () => {
    const r = resolverCorreccionDeFechas(VIGENTE_ACTUAL, [CERRADA], INGRESO, { fechaInicio: new Date(2026, 11, 14 + 0) });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/ya es la fecha registrada/) });
    const mover = resolverCorreccionDeFechas({ ...VIGENTE_ACTUAL, fechaInicio: new Date(2026, 11, 20) }, [CERRADA], INGRESO, { fechaInicio: new Date(2026, 11, 14) });
    expect(mover).toMatchObject({ ok: true, fechaInicio: new Date(2026, 11, 14) });
  });

  it('en una cerrada corrige el inicio y el fin, y el fin no puede quedar antes del inicio', () => {
    expect(resolverCorreccionDeFechas(CERRADA, [], INGRESO, { fechaFin: new Date(2026, 5, 30) })).toMatchObject({ ok: true, fechaFin: new Date(2026, 5, 30) });
    expect(resolverCorreccionDeFechas(CERRADA, [], INGRESO, { fechaFin: new Date(2026, 0, 10) })).toMatchObject({ ok: false });
    expect(resolverCorreccionDeFechas(CERRADA, [], INGRESO, { fechaInicio: new Date(2026, 11, 20) })).toMatchObject({ ok: false });
  });

  it('una cerrada que se estira hasta tocar la siguiente se rechaza', () => {
    const r = resolverCorreccionDeFechas(CERRADA, [VIGENTE_ACTUAL], INGRESO, { fechaFin: new Date(2026, 11, 14) });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/desde el 14\/12\/2026/) });
  });

  it('a una afiliación vigente no se le pone fecha de fin por aquí (para eso está Cerrar)', () => {
    expect(resolverCorreccionDeFechas(VIGENTE_ACTUAL, [], INGRESO, { fechaFin: new Date(2026, 11, 30) })).toMatchObject({ ok: false, error: expect.stringMatching(/Cerrar/) });
  });

  it('sin ninguna fecha, o con la misma que ya tiene, no hay nada que corregir', () => {
    expect(resolverCorreccionDeFechas(VIGENTE_ACTUAL, [], INGRESO, {})).toMatchObject({ ok: false });
    expect(resolverCorreccionDeFechas(VIGENTE_ACTUAL, [], INGRESO, { fechaInicio: new Date(2026, 11, 14) })).toMatchObject({ ok: false });
  });
});
