// Pruebas contra la base de datos de desarrollo (Postgres arriba y backend/.env con DATABASE_URL).
// No dejan datos: cada prueba corre dentro de una transacción que siempre se revierte.
// Comprueban el cambio de valor de una venta ya registrada (CC-15) contra la base real: las cuotas siguen sumando el total, la auditoría
// guarda el antes y el después, y nada en la base lo impide ni lo deja a medias.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CambiarValorVentaService } from '../src/ventas/cambiar-valor-venta.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { usuarioDePrueba } from '../src/test-utils/usuario-prueba.js';

const REVERTIR = new Error('revertir');
const MOTIVO = 'El lote subió de precio con el avance de la obra';

describe('Cambiar el valor de una venta contra Postgres real (CC-15)', () => {
  const prisma = new PrismaService();
  let usuarioId: string;

  beforeAll(async () => {
    await prisma.$connect();
    usuarioId = (await prisma.usuario.findFirstOrThrow({ select: { id: true } })).id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

  async function enTransaccionRevertida(prueba: (tx: Tx) => Promise<void>) {
    await expect(
      prisma.$transaction(async (tx) => {
        await prueba(tx);
        throw REVERTIR;
      }),
    ).rejects.toBe(REVERTIR);
  }

  // El servicio trabaja dentro de la transacción de la prueba: su `$transaction` reutiliza la misma.
  const servicioEn = (tx: Tx) => new CambiarValorVentaService(new Proxy(tx, { get: (objetivo, clave) => (clave === '$transaction' ? (fn: (t: Tx) => unknown) => fn(objetivo) : Reflect.get(objetivo, clave)) }) as unknown as PrismaService);

  // Una venta financiada de $54.000.000: cuota inicial de $16.200.000 y tres cuotas de $12.600.000.
  async function ventaFinanciada(tx: Tx, formaPago: 'FINANCIADO' | 'CONTADO' = 'FINANCIADO') {
    const sufijo = randomUUID().slice(0, 8);
    const proyecto = await tx.proyecto.create({ data: { nombre: `Valor E2E ${sufijo}`, areaTotal: 1000 } });
    const lote = await tx.lote.create({ data: { proyectoId: proyecto.id, numero: `L-${sufijo}`, area: 100, valorVenta: 54_000_000, estado: 'VENDIDO' } });
    const cliente = await tx.cliente.create({ data: { nombre: `Cliente E2E ${sufijo}`, documento: `E2E-${sufijo}` } });
    const financiado = formaPago === 'FINANCIADO';
    const venta = await tx.venta.create({
      data: { loteId: lote.id, clienteId: cliente.id, valorTotal: 54_000_000, cuotaInicial: financiado ? 16_200_000 : 54_000_000, formaPago, numeroCuotas: financiado ? 3 : null },
    });
    const valores = financiado ? [16_200_000, 12_600_000, 12_600_000, 12_600_000] : [54_000_000];
    for (const [numero, valor] of valores.entries()) {
      await tx.cuota.create({ data: { ventaId: venta.id, numero, fechaVencimiento: new Date(2027, numero, 15), valor, estado: 'PENDIENTE' } });
    }
    return venta;
  }

  const usuario = () => ({ ...usuarioDePrueba(), id: usuarioId });

  it('sube el valor de 54 a 57 millones: la venta y las cuotas quedan sumando 57 millones y la auditoría guarda el antes y el después', async () => {
    await enTransaccionRevertida(async (tx) => {
      const venta = await ventaFinanciada(tx);
      const r = await servicioEn(tx).cambiar(venta.id, { motivo: MOTIVO, nuevoValorTotal: '57000000' }, usuario());
      expect(r).toMatchObject({ guardado: true, valorAntes: '54000000', valorDespues: '57000000' });

      const despues = await tx.venta.findUniqueOrThrow({ where: { id: venta.id }, include: { cuotas: { orderBy: { numero: 'asc' } } } });
      expect(despues.valorTotal.toString()).toBe('57000000');
      expect(despues.cuotas.reduce((suma, c) => suma + Number(c.valor), 0)).toBe(57_000_000);
      expect(despues.cuotas.map((c) => c.valor.toString())).toEqual(['16950000', '13350000', '13350000', '13350000']);
      // La cuota inicial de la venta sigue a la cuota 0.
      expect(despues.cuotaInicial.toString()).toBe('16950000');

      const auditoria = await tx.registroAuditoria.findFirstOrThrow({ where: { accion: 'VENTA_CAMBIAR_VALOR', entidadId: venta.id } });
      expect(auditoria.usuarioId).toBe(usuarioId);
      expect(JSON.stringify(auditoria.antes)).toContain('54000000');
      expect(JSON.stringify(auditoria.despues)).toContain('57000000');
      expect(JSON.stringify(auditoria.despues)).toContain(MOTIVO);
    });
  });

  it('baja el valor de 54 a 52 millones, y una venta de contado cambia su cuota única y su cuota inicial', async () => {
    await enTransaccionRevertida(async (tx) => {
      const venta = await ventaFinanciada(tx);
      await servicioEn(tx).cambiar(venta.id, { motivo: MOTIVO, nuevoValorTotal: '52000000' }, usuario());
      const cuotas = await tx.cuota.findMany({ where: { ventaId: venta.id } });
      expect(cuotas.reduce((suma, c) => suma + Number(c.valor), 0)).toBe(52_000_000);

      const contado = await ventaFinanciada(tx, 'CONTADO');
      await servicioEn(tx).cambiar(contado.id, { motivo: MOTIVO, nuevoValorTotal: '55000000' }, usuario());
      const despues = await tx.venta.findUniqueOrThrow({ where: { id: contado.id }, include: { cuotas: true } });
      expect([despues.valorTotal.toString(), despues.cuotaInicial.toString(), despues.cuotas[0].valor.toString()]).toEqual(['55000000', '55000000', '55000000']);
    });
  });

  it('una venta desistida no se modifica y una vista previa no guarda nada', async () => {
    await enTransaccionRevertida(async (tx) => {
      const venta = await ventaFinanciada(tx);
      await servicioEn(tx).cambiar(venta.id, { motivo: MOTIVO, nuevoValorTotal: '57000000', soloVistaPrevia: true }, usuario());
      expect((await tx.venta.findUniqueOrThrow({ where: { id: venta.id } })).valorTotal.toString()).toBe('54000000');
      expect(await tx.registroAuditoria.count({ where: { accion: 'VENTA_CAMBIAR_VALOR', entidadId: venta.id } })).toBe(0);

      await tx.venta.update({ where: { id: venta.id }, data: { estado: 'DESISTIDA' } });
      await expect(servicioEn(tx).cambiar(venta.id, { motivo: MOTIVO, nuevoValorTotal: '57000000' }, usuario())).rejects.toThrow(/venta activa/);
    });
  });
});
