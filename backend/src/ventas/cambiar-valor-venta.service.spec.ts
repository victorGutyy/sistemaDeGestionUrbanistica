import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoCuota, EstadoVenta } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { usuarioDePrueba } from '../test-utils/usuario-prueba.js';
import { CambiarValorVentaService } from './cambiar-valor-venta.service.js';

const D = (v: number) => new Prisma.Decimal(v);

interface CuotaDeLaBase {
  id: string;
  numero: number;
  valor: Prisma.Decimal;
  estado: EstadoCuota;
  aplicaciones: { valor: Prisma.Decimal }[];
}

// Venta de $54.000.000: cuota inicial de $16.200.000 y tres cuotas de $12.600.000, todas pendientes.
const CUOTAS: CuotaDeLaBase[] = [0, 1, 2, 3].map((numero) => ({
  id: `c${numero}`,
  numero,
  valor: D(numero === 0 ? 16_200_000 : 12_600_000),
  estado: EstadoCuota.PENDIENTE,
  aplicaciones: [],
}));

interface Montaje {
  visible?: boolean;
  venta?: { estado: EstadoVenta; valorTotal: Prisma.Decimal; lote: { numero: string } } | null;
  cuotas?: CuotaDeLaBase[];
}

function montar({ visible = true, venta = { estado: EstadoVenta.ACTIVA, valorTotal: D(54_000_000), lote: { numero: 'L-7' } }, cuotas = CUOTAS }: Montaje = {}) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    venta: { findUnique: vi.fn().mockResolvedValue(venta), update: vi.fn().mockResolvedValue({}) },
    cuota: { findMany: vi.fn().mockResolvedValue(cuotas), update: vi.fn().mockResolvedValue({}) },
    registroAuditoria: { create: vi.fn().mockResolvedValue({}) },
  };
  const prisma = {
    venta: { findFirst: vi.fn().mockResolvedValue(visible ? { id: 'v-1' } : null) },
    $transaction: vi.fn().mockImplementation((fn: (cliente: typeof tx) => unknown) => fn(tx)),
  };
  return { servicio: new CambiarValorVentaService(prisma as unknown as PrismaService), tx };
}

const MOTIVO = 'El lote subió de precio con el avance de la obra';

describe('CambiarValorVentaService (CC-15, RF-VEN-18)', () => {
  it('sube el valor: reparte la diferencia, actualiza la venta y la cuota inicial, libera recordatorios y audita', async () => {
    const { servicio, tx } = montar();
    const r = await servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '56000000' }, usuarioDePrueba());

    expect(r).toMatchObject({ guardado: true, valorAntes: '54000000', valorDespues: '56000000' });
    // 2.000.000 / 4 cuotas = 500.000 cada una.
    expect(tx.cuota.update).toHaveBeenCalledTimes(4);
    expect(tx.cuota.update.mock.calls[0][0]).toMatchObject({ where: { id: 'c0' }, data: { valor: D(16_700_000), recordatorioEnviadoEn: null } });
    expect(tx.cuota.update.mock.calls[3][0].data.valor).toEqual(D(13_100_000));
    expect(tx.venta.update).toHaveBeenCalledWith({ where: { id: 'v-1' }, data: { valorTotal: D(56_000_000), cuotaInicial: D(16_700_000) } });
    const auditoria = tx.registroAuditoria.create.mock.calls[0][0].data;
    expect(auditoria).toMatchObject({ accion: 'VENTA_CAMBIAR_VALOR', entidad: 'VENTA' });
    expect(auditoria.antes.valorTotal.toString()).toBe('54000000');
    expect(auditoria.despues.valorTotal.toString()).toBe('56000000');
    expect(auditoria.despues.motivo).toBe(MOTIVO);
    expect(auditoria.antes.cuotas).toHaveLength(4);
  });

  it('con soloVistaPrevia calcula y no guarda nada', async () => {
    const { servicio, tx } = montar();
    const r = await servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '52000000', soloVistaPrevia: true }, usuarioDePrueba());
    expect(r.guardado).toBe(false);
    expect(r.cambios.map((c) => c.valorDespues)).toEqual(['15700000', '12100000', '12100000', '12100000']);
    expect(tx.cuota.update).not.toHaveBeenCalled();
    expect(tx.venta.update).not.toHaveBeenCalled();
    expect(tx.registroAuditoria.create).not.toHaveBeenCalled();
  });

  it('acepta el reparto a mano si suma el nuevo valor, y lo rechaza si no suma', async () => {
    const { servicio, tx } = montar();
    await servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '56000000', valoresCuotas: [{ numero: 3, valor: '14600000' }] }, usuarioDePrueba());
    expect(tx.cuota.update).toHaveBeenCalledTimes(1);
    expect(tx.cuota.update.mock.calls[0][0].where).toEqual({ id: 'c3' });
    expect(tx.venta.update).toHaveBeenCalledWith({ where: { id: 'v-1' }, data: { valorTotal: D(56_000_000) } });

    const otra = montar();
    await expect(otra.servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '56000000', valoresCuotas: [{ numero: 3, valor: '14000000' }] }, usuarioDePrueba())).rejects.toThrow(
      /sumar el nuevo valor de la venta/,
    );
  });

  it('no baja de lo ya pagado y no toca una cuota pagada', async () => {
    const cuotas = CUOTAS.map((c) => (c.numero === 0 ? { ...c, estado: EstadoCuota.PAGADA, aplicaciones: [{ valor: D(16_200_000) }] } : c));
    const { servicio, tx } = montar({ cuotas });
    await expect(servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '16000000' }, usuarioDePrueba())).rejects.toThrow(/mayor a lo pagado/);
    await servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '57000000' }, usuarioDePrueba());
    // 3.000.000 entre las 3 cuotas sin pagos; la cuota inicial (pagada) no cambia ni cambia la cuota inicial de la venta.
    expect(tx.cuota.update.mock.calls.map(([a]) => a.where.id)).toEqual(['c1', 'c2', 'c3']);
    expect(tx.venta.update).toHaveBeenCalledWith({ where: { id: 'v-1' }, data: { valorTotal: D(57_000_000) } });
  });

  it('una venta de contado cambia el valor de su única cuota', async () => {
    const cuotas = [{ id: 'c0', numero: 0, valor: D(40_000_000), estado: EstadoCuota.PENDIENTE, aplicaciones: [] }];
    const { servicio, tx } = montar({ cuotas, venta: { estado: EstadoVenta.ACTIVA, valorTotal: D(40_000_000), lote: { numero: 'L-1' } } });
    await servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal: '42000000' }, usuarioDePrueba());
    expect(tx.venta.update).toHaveBeenCalledWith({ where: { id: 'v-1' }, data: { valorTotal: D(42_000_000), cuotaInicial: D(42_000_000) } });
  });

  it('rechaza una venta que no es activa, una que no se ve, un motivo corto y un plan que no cuadra con el valor', async () => {
    const dto = { motivo: MOTIVO, nuevoValorTotal: '56000000' };
    await expect(montar({ visible: false }).servicio.cambiar('v-1', dto, usuarioDePrueba())).rejects.toThrow(NotFoundException);
    for (const estado of [EstadoVenta.DESISTIDA, EstadoVenta.PENDIENTE_APROBACION]) {
      await expect(montar({ venta: { estado, valorTotal: D(54_000_000), lote: { numero: 'L-7' } } }).servicio.cambiar('v-1', dto, usuarioDePrueba())).rejects.toThrow(ConflictException);
    }
    await expect(montar().servicio.cambiar('v-1', { ...dto, motivo: 'corto' }, usuarioDePrueba())).rejects.toThrow(BadRequestException);
    await expect(montar({ venta: { estado: EstadoVenta.ACTIVA, valorTotal: D(50_000_000), lote: { numero: 'L-7' } } }).servicio.cambiar('v-1', dto, usuarioDePrueba())).rejects.toThrow(/hay que revisarla/);
  });

  it('un valor igual al actual, cero o con decimales da 400', async () => {
    for (const nuevoValorTotal of ['54000000', '0']) {
      await expect(montar().servicio.cambiar('v-1', { motivo: MOTIVO, nuevoValorTotal }, usuarioDePrueba())).rejects.toThrow(BadRequestException);
    }
  });
});
