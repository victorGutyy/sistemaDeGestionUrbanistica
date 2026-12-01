import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComisionesService } from '../comisiones/comisiones.service.js';
import type { ConfiguracionService } from '../configuracion/configuracion.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { usuarioDePrueba } from '../test-utils/usuario-prueba.js';
import { ReportesService } from './reportes.service.js';

const D = (valor: number) => new Prisma.Decimal(valor);
const EMPRESA = { nombreComercial: 'Empresa de Prueba', razonSocial: 'Empresa de Prueba SAS', nit: '900000000', logoRuta: null, colorPrimario: '#1e3a8a', tasaMoraMensual: null, diasGraciaMora: 0 };
const UUID_PROYECTO = '11111111-1111-4111-8111-111111111111';

const GERENTE = { ...usuarioDePrueba(), permisos: ['reportes.ver', 'finanzas.ver', 'comisiones.ver'] };
const SOCIO = { ...usuarioDePrueba([UUID_PROYECTO]), permisos: ['reportes.ver', 'finanzas.ver'] };

function crearPrismaFalso() {
  return {
    proyecto: { findMany: vi.fn().mockResolvedValue([{ id: UUID_PROYECTO, nombre: 'Proyecto Uno' }]), findUnique: vi.fn().mockResolvedValue({ nombre: 'Proyecto Uno' }) },
    cuentaBancaria: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ alias: 'Bancolombia ahorros' }) },
    usuario: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ nombre: 'Ana Admin' }) },
    categoriaGasto: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ nombre: 'Materiales' }) },
    abono: { findMany: vi.fn().mockResolvedValue([]) },
    venta: { findMany: vi.fn().mockResolvedValue([]) },
    movimientoFinanciero: { findMany: vi.fn().mockResolvedValue([]) },
    pagoNomina: { findMany: vi.fn().mockResolvedValue([]) },
    lote: { findMany: vi.fn().mockResolvedValue([]) },
    vendedor: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ nombre: 'Luis Gómez' }) },
    equipo: { findMany: vi.fn().mockResolvedValue([]) },
  };
}

describe('ReportesService', () => {
  let prisma: ReturnType<typeof crearPrismaFalso>;
  let service: ReportesService;
  let comisiones: { listar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    prisma = crearPrismaFalso();
    const configuracion = { obtenerEmpresa: vi.fn().mockResolvedValue(EMPRESA) };
    const storage = { leer: vi.fn() };
    comisiones = { listar: vi.fn().mockResolvedValue({ comisiones: [], totales: {} }) };
    service = new ReportesService(prisma as unknown as PrismaService, configuracion as unknown as ConfiguracionService, storage as unknown as StorageService, comisiones as unknown as ComisionesService);
  });

  describe('catalogo', () => {
    it('ofrece los reportes con las opciones de los filtros a quien tiene alcance total', async () => {
      prisma.cuentaBancaria.findMany.mockResolvedValue([{ id: 'c1', alias: 'Bancolombia ahorros', banco: 'Bancolombia' }]);
      const catalogo = await service.catalogo(GERENTE);
      expect(catalogo.reportes.map((r) => r.clave)).toEqual(['recaudo', 'cartera-edades', 'egresos', 'inventario-lotes', 'flujo-caja', 'comisiones', 'informe-proyecto', 'maquinaria-equipos']);
      expect(catalogo.opciones.cuentas).toHaveLength(1);
      expect(catalogo.opciones.mediosPago.map((m) => m.valor)).toContain('TRANSFERENCIA');
    });

    it('a quien está limitado a proyectos no le ofrece las cuentas, los usuarios ni las categorías de la empresa', async () => {
      const catalogo = await service.catalogo(SOCIO);
      expect(catalogo.opciones.cuentas).toEqual([]);
      expect(catalogo.opciones.usuarios).toEqual([]);
      expect(prisma.cuentaBancaria.findMany).not.toHaveBeenCalled();
      expect(prisma.proyecto.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: [UUID_PROYECTO] } } }));
    });

    it('las comisiones y sus vendedores solo se ofrecen a quien puede ver comisiones', async () => {
      prisma.vendedor.findMany.mockResolvedValue([{ id: 'v1', nombre: 'Luis Gómez' }]);
      const sinComisiones = await service.catalogo(SOCIO);
      expect(sinComisiones.reportes.map((r) => r.clave)).not.toContain('comisiones');
      expect(sinComisiones.opciones.vendedores).toEqual([]);
      const conComisiones = await service.catalogo(GERENTE);
      expect(conComisiones.reportes.map((r) => r.clave)).toContain('comisiones');
      expect(conComisiones.opciones.vendedores).toHaveLength(1);
    });

    it('el flujo de caja exige además el permiso de finanzas', async () => {
      const sinFinanzas = { ...usuarioDePrueba(), permisos: ['reportes.ver'] };
      expect((await service.catalogo(sinFinanzas)).reportes.map((r) => r.clave)).not.toContain('flujo-caja');
    });
  });

  describe('generar', () => {
    it('un reporte que no existe responde 404 y uno sin permiso, 403', async () => {
      await expect(service.generar('no-existe', {}, GERENTE)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.generar('flujo-caja', { desde: '2026-10-01', hasta: '2026-10-31' }, { ...usuarioDePrueba(), permisos: ['reportes.ver'] })).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('pedir un proyecto fuera del alcance responde 404', async () => {
      await expect(service.generar('recaudo', { proyectoId: '22222222-2222-4222-8222-222222222222' }, SOCIO)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('un rango de fechas al revés se rechaza', async () => {
      await expect(service.generar('recaudo', { desde: '2026-10-31', hasta: '2026-10-01' }, GERENTE)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('el recaudo consulta solo abonos vigentes, dentro del alcance, y arma el reporte con sus filtros en palabras', async () => {
      prisma.abono.findMany.mockResolvedValue([
        {
          fecha: new Date(2026, 9, 5),
          valor: D(1_000_000),
          medioPago: 'TRANSFERENCIA',
          referencia: 'T-1',
          recibo: { numeroTexto: 'RC-000001' },
          cuentaDestino: { alias: 'Bancolombia ahorros' },
          registradoPor: { nombre: 'Ana Admin' },
          venta: { cliente: { nombre: 'Cliente Inventado' }, lote: { numero: '3', manzana: { nombre: 'A' }, proyecto: { nombre: 'Proyecto Uno' } } },
        },
      ]);
      const reporte = await service.generar('recaudo', { desde: '2026-10-01', hasta: '2026-10-31', proyectoId: UUID_PROYECTO, medioPago: 'TRANSFERENCIA' }, SOCIO);

      const { where } = prisma.abono.findMany.mock.calls[0][0];
      expect(where).toMatchObject({ estado: 'ACTIVO', medioPago: 'TRANSFERENCIA' });
      expect(JSON.stringify(where)).toContain(`"proyectoId":"${UUID_PROYECTO}"`);
      expect(JSON.stringify(where)).toContain('"proyectoId":{"in":');
      expect(reporte.filtros).toEqual([
        { etiqueta: 'Período', valor: '01/10/2026 a 31/10/2026' },
        { etiqueta: 'Proyecto', valor: 'Proyecto Uno' },
        { etiqueta: 'Medio de pago', valor: 'Transferencia' },
      ]);
      expect(reporte.secciones.find((s) => s.titulo === 'Detalle de abonos')?.filas[0]).toMatchObject({ recibo: 'RC-000001', lote: 'A-3', valor: '1000000' });
    });

    it('los egresos suman la nómina como categoría Nómina, a su costo (lo devengado) y en su obra', async () => {
      prisma.movimientoFinanciero.findMany.mockResolvedValue([{ valor: D(500_000), categoriaGasto: { nombre: 'Materiales' }, proyecto: { nombre: 'Proyecto Uno' } }]);
      prisma.pagoNomina.findMany.mockResolvedValue([
        { fechaPago: new Date(2026, 9, 5), valorDevengado: D(2_000_000), valorPagado: D(1_800_000), proyecto: { nombre: 'Proyecto Uno' } },
        { fechaPago: new Date(2026, 9, 5), valorDevengado: null, valorPagado: D(100_000), proyecto: null },
      ]);

      const reporte = await service.generar('egresos', {}, GERENTE);

      expect(reporte.secciones[0].totales).toMatchObject({ total: '2600000' });
      const nomina = reporte.secciones[0].filas.find((f) => f.nombre === 'Nómina');
      expect(nomina).toMatchObject({ cantidad: 2, total: '2100000' });
    });

    it('la nómina se limita al proyecto del filtro, al alcance de quien pide y se omite si se filtra por otra categoría', async () => {
      await service.generar('egresos', { proyectoId: UUID_PROYECTO }, GERENTE);
      expect(prisma.pagoNomina.findMany.mock.calls[0][0].where).toMatchObject({ proyectoId: UUID_PROYECTO });

      prisma.pagoNomina.findMany.mockClear();
      await service.generar('egresos', {}, SOCIO);
      expect(JSON.stringify(prisma.pagoNomina.findMany.mock.calls[0][0].where)).toContain('"proyectoId":{"in":');

      prisma.pagoNomina.findMany.mockClear();
      await service.generar('egresos', { categoriaId: '33333333-3333-4333-8333-333333333333' }, GERENTE);
      expect(prisma.pagoNomina.findMany).not.toHaveBeenCalled();
    });

    it('el flujo de caja cuenta lo PAGADO de la nómina (lo que sale de caja), no lo devengado', async () => {
      prisma.pagoNomina.findMany.mockResolvedValue([{ fechaPago: new Date(2026, 9, 15), valorDevengado: D(600_000), valorPagado: D(480_000), proyecto: null }]);
      const reporte = await service.generar('flujo-caja', { desde: '2026-10-01', hasta: '2026-10-31', granularidad: 'MES' }, GERENTE);
      expect(reporte.secciones[0].filas[0]).toMatchObject({ egresos: '480000' });
    });

    it('el informe del proyecto incluye la nómina de la obra como egreso de la categoría Nómina', async () => {
      prisma.pagoNomina.findMany.mockResolvedValue([{ valorDevengado: D(900_000), valorPagado: D(800_000), proyecto: { nombre: 'Proyecto Uno' } }]);
      const informe = await service.generar('informe-proyecto', { proyectoId: UUID_PROYECTO, desde: '2026-10-01', hasta: '2026-10-31' }, GERENTE);
      expect(JSON.stringify(informe.secciones)).toContain('Nómina');
      expect(prisma.pagoNomina.findMany.mock.calls.at(-1)?.[0].where).toMatchObject({ proyectoId: UUID_PROYECTO });
    });

    it('el reporte de mano de obra pide permiso de nómina y no se ofrece a quien está limitado a proyectos', async () => {
      const conNomina = { ...GERENTE, permisos: [...GERENTE.permisos, 'nomina.ver'] };
      await expect(service.generar('mano-de-obra', {}, GERENTE)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.generar('mano-de-obra', {}, { ...SOCIO, permisos: [...SOCIO.permisos, 'nomina.ver'] })).rejects.toBeInstanceOf(ForbiddenException);
      const reporte = await service.generar('mano-de-obra', {}, conNomina);
      expect(reporte.secciones.map((s) => s.titulo)).toEqual([
        'Costo de la mano de obra por obra',
        'Costo por obra y quincena',
        'Consolidado por trabajador (todas las obras)',
        'Detalle por trabajador',
      ]);
    });

    it('el flujo de caja exige las fechas y trae todo lo anterior al rango para el saldo inicial', async () => {
      await expect(service.generar('flujo-caja', {}, GERENTE)).rejects.toBeInstanceOf(BadRequestException);

      prisma.abono.findMany.mockResolvedValue([{ fecha: new Date(2026, 8, 20), valor: D(10_000_000) }]);
      prisma.movimientoFinanciero.findMany.mockResolvedValue([{ fecha: new Date(2026, 9, 3), valor: D(1_000_000), tipo: 'GASTO' }]);
      const reporte = await service.generar('flujo-caja', { desde: '2026-10-01', hasta: '2026-10-31', granularidad: 'MES' }, GERENTE);

      expect(JSON.stringify(prisma.abono.findMany.mock.calls[0][0].where.fecha)).not.toContain('gte');
      expect(reporte.secciones[0].filas).toEqual([{ periodo: '01/10/2026 – 31/10/2026', ventas: '0', otros: '0', egresos: '1000000', neto: '-1000000', saldo: '9000000' }]);
    });

    it('el informe del proyecto exige elegir el proyecto y respeta el alcance', async () => {
      await expect(service.generar('informe-proyecto', {}, GERENTE)).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.generar('informe-proyecto', { proyectoId: '22222222-2222-4222-8222-222222222222' }, SOCIO)).rejects.toBeInstanceOf(NotFoundException);

      const informe = await service.generar('informe-proyecto', { proyectoId: UUID_PROYECTO, desde: '2026-10-01', hasta: '2026-10-31' }, SOCIO);
      expect(informe.secciones.map((s) => s.titulo)).toContain('Ingresos, egresos y utilidad del período');
      expect(informe.filtros).toContainEqual({ etiqueta: 'Proyecto', valor: 'Proyecto Uno' });
      expect(JSON.stringify(prisma.venta.findMany.mock.calls[0][0].where)).toContain('"proyectoId":{"in":');
    });

    it('maquinaria por equipo mira solo proyectos de maquinaria y los equipos o la flota', async () => {
      await service.generar('maquinaria-equipos', { desde: '2026-10-01', hasta: '2026-10-31' }, GERENTE);
      expect(JSON.stringify(prisma.movimientoFinanciero.findMany.mock.calls[0][0].where)).toContain('"tipo":"MAQUINARIA"');
      expect(JSON.stringify(prisma.movimientoFinanciero.findMany.mock.calls[0][0].where)).toContain('"flota":true');
    });

    it('el reporte de comisiones se apoya en el listado de comisiones, con sus filtros', async () => {
      comisiones.listar.mockResolvedValue({
        totales: {},
        comisiones: [
          {
            tipoVendedor: 'ASESOR_INMOBILIARIO',
            valor: D(1_000_000),
            estado: 'PAGADA',
            motivoAnulacion: null,
            vendedor: { nombre: 'Luis Gómez' },
            venta: { fechaVenta: new Date(2026, 9, 5), cliente: { nombre: 'Cliente' }, lote: { numero: '3', manzana: { nombre: 'A' }, proyecto: { nombre: 'Proyecto Uno' } } },
            movimiento: { fecha: new Date(2026, 9, 10), medioPago: 'EFECTIVO' },
          },
        ],
      });
      const reporte = await service.generar('comisiones', { estadoComision: 'PAGADA', fechaPor: 'pago', desde: '2026-10-01', hasta: '2026-10-31' }, GERENTE);
      expect(comisiones.listar).toHaveBeenCalledWith(expect.objectContaining({ estado: 'PAGADA', fechaPor: 'pago', desde: '2026-10-01' }), GERENTE);
      expect(reporte.secciones.find((s) => s.titulo === 'Detalle de comisiones')?.filas[0]).toMatchObject({ lote: 'A-3', estado: 'pagada', fechaPago: '2026-10-10' });
      expect(reporte.filtros).toContainEqual({ etiqueta: 'Estado', valor: 'pagada' });
    });

    it('el inventario cuenta todos los lotes del alcance y el detalle sigue el estado pedido', async () => {
      prisma.lote.findMany.mockResolvedValue([
        { numero: '1', area: D(100), valorVenta: D(50_000_000), estado: 'DISPONIBLE', manzana: { nombre: 'A' }, proyecto: { nombre: 'Proyecto Uno' } },
        { numero: '2', area: D(100), valorVenta: D(50_000_000), estado: 'VENDIDO', manzana: null, proyecto: { nombre: 'Proyecto Uno' } },
      ]);
      const reporte = await service.generar('inventario-lotes', { estadoLote: 'VENDIDO' }, SOCIO);
      expect(reporte.secciones[0].totales).toMatchObject({ total: 2 });
      expect(reporte.secciones[2].filas).toHaveLength(1);
      expect(JSON.stringify(prisma.lote.findMany.mock.calls[0][0].where)).toContain('"proyectoId":{"in":');
    });
  });

  describe('exportar', () => {
    it('entrega un PDF con su nombre de archivo', async () => {
      const { buffer, contentType, nombreArchivo } = await service.exportar('inventario-lotes', { formato: 'pdf' }, GERENTE);
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(contentType).toBe('application/pdf');
      expect(nombreArchivo).toBe('inventario-lotes.pdf');
    });

    it('entrega un Excel con el rango en el nombre del archivo', async () => {
      const { buffer, contentType, nombreArchivo } = await service.exportar('recaudo', { formato: 'excel', desde: '2026-10-01', hasta: '2026-10-31' }, GERENTE);
      expect(buffer.subarray(0, 2).toString('ascii')).toBe('PK');
      expect(contentType).toContain('spreadsheetml');
      expect(nombreArchivo).toBe('recaudo-2026-10-01-a-2026-10-31.xlsx');
    });
  });
});
