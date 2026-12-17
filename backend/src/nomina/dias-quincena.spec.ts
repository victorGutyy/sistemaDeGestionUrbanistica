import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { calcularDiasQuincena, pagosDeLaQuincena, type PagoParaDiasQuincena } from './dias-quincena.js';

const D = (valor: string) => new Prisma.Decimal(valor);
const pago = (trabajadorId: string, inicio: string, fin: string, dias: string | null, obra: string | null): PagoParaDiasQuincena => ({
  trabajadorId,
  periodoInicio: new Date(`${inicio}T00:00:00`),
  periodoFin: new Date(`${fin}T00:00:00`),
  dias: dias === null ? null : D(dias),
  proyecto: obra ? { nombre: obra } : null,
});

describe('días laborados en la quincena, en todas las obras (CC-14, RF-PER-33)', () => {
  it('suma los días de todas las obras y los desglosa por obra en orden alfabético', () => {
    const resultado = calcularDiasQuincena([pago('t1', '2026-10-01', '2026-10-15', '8', 'Obra B'), pago('t1', '2026-10-01', '2026-10-15', '7', 'Obra A')]);
    expect(resultado).toEqual({ total: '15', obras: [{ obra: 'Obra A', dias: '7' }, { obra: 'Obra B', dias: '8' }] });
  });

  it('admite medios días y junta los pagos de una misma obra', () => {
    const resultado = calcularDiasQuincena([pago('t1', '2026-10-01', '2026-10-15', '7.5', 'Obra A'), pago('t1', '2026-10-01', '2026-10-15', '2', 'Obra A')]);
    expect(resultado).toEqual({ total: '9.5', obras: [{ obra: 'Obra A', dias: '9.5' }] });
  });

  it('sin días (un pago aparte de prima) no hay total', () => {
    expect(calcularDiasQuincena([pago('t1', '2026-10-01', '2026-10-15', '0', 'Obra A')])).toBeNull();
    expect(calcularDiasQuincena([pago('t1', '2026-10-01', '2026-10-15', null, 'Obra A')])).toBeNull();
    expect(calcularDiasQuincena([])).toBeNull();
  });

  it('solo cuenta los pagos del mismo trabajador cuyo período se cruza con el del pago', () => {
    const propio = pago('t1', '2026-10-16', '2026-10-31', '10', 'Obra A');
    const todos = [
      propio,
      pago('t1', '2026-10-16', '2026-10-31', '5', 'Obra B'), // misma quincena, otra obra
      pago('t1', '2026-10-01', '2026-10-15', '15', 'Obra A'), // quincena anterior: no cuenta
      pago('t2', '2026-10-16', '2026-10-31', '9', 'Obra A'), // otro trabajador: no cuenta
      pago('t1', '2026-10-31', '2026-11-05', '3', 'Obra C'), // toca el último día: cuenta
      pago('t1', '2026-10-16', '2026-10-31', null, 'Obra D'), // sin días (pago anterior a CC-05): no cuenta
    ];
    const resultado = calcularDiasQuincena(pagosDeLaQuincena(propio, todos));
    expect(resultado?.total).toBe('18');
    expect(resultado?.obras.map((o) => o.obra)).toEqual(['Obra A', 'Obra B', 'Obra C']);
  });
});
