import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { auditoriaDe, auditoriasDe } from '../test-utils/auditoria.js';
import { usuarioDePrueba } from '../test-utils/usuario-prueba.js';
import type { CrearCapacitacionExternaDto } from './dto/capacitaciones-externas.dto.js';
import { CapacitacionesExternasService } from './capacitaciones-externas.service.js';

const HOY = new Date(2026, 5, 10, 9, 0);
const dia = (mes: number, diaDelMes: number, anio = 2026) => new Date(anio, mes - 1, diaDelMes);
const D = (valor: number | string) => new Prisma.Decimal(valor);

const EXTERNA = {
  id: 'ce-1',
  fecha: dia(5, 6),
  tema: 'Pausas activas',
  capacitador: 'Capacitador Inventado',
  entidad: 'ARL de Ejemplo',
  horas: D(1.5),
  asistentes: 12,
  observaciones: null as string | null,
  anulada: false,
  anuladaEn: null,
  anuladaPorId: null,
  motivoAnulacion: null,
};

const NUEVA = {
  fecha: '2026-05-06',
  tema: 'Pausas activas',
  capacitador: 'Capacitador Inventado',
  entidad: 'ARL de Ejemplo',
} satisfies CrearCapacitacionExternaDto;

function montar(actual: object | null = EXTERNA) {
  const tablas = {
    capacitacionExterna: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue(actual), create: vi.fn(), update: vi.fn() },
    registroAuditoria: { create: vi.fn() },
  };
  tablas.capacitacionExterna.create.mockImplementation(({ data }: { data: object }) => Promise.resolve({ id: 'ce-nueva', ...data }));
  tablas.capacitacionExterna.update.mockImplementation(({ data }: { data: object }) => Promise.resolve({ ...EXTERNA, ...data }));
  const prisma = { ...tablas, $transaction: vi.fn((accion: (tx: typeof tablas) => unknown) => accion(tablas)) };
  return { tablas, servicio: new CapacitacionesExternasService(prisma as unknown as PrismaService) };
}

describe('CapacitacionesExternasService: consulta (RF-SST-24 y 25)', () => {
  it('lista el año sin las anuladas, con los soportes de cada una y lo que suma', async () => {
    const m = montar();
    m.tablas.capacitacionExterna.findMany
      .mockResolvedValueOnce([
        { ...EXTERNA, id: 'a', horas: D(1.5), asistentes: 12, _count: { documentos: 2 } },
        { ...EXTERNA, id: 'b', entidad: 'SENA', horas: null, asistentes: null, _count: { documentos: 0 } },
        { ...EXTERNA, id: 'c', entidad: 'arl de ejemplo', horas: D(2), asistentes: 5, _count: { documentos: 1 } },
      ])
      .mockResolvedValueOnce([{ entidad: 'ARL de Ejemplo' }, { entidad: 'SENA' }]);

    const r = await m.servicio.listar({}, HOY);

    const donde = m.tablas.capacitacionExterna.findMany.mock.calls[0][0].where;
    expect(donde).toEqual({ fecha: { gte: dia(1, 1), lte: dia(12, 31) }, anulada: false });
    expect(r.anio).toBe(2026);
    // Las dos "ARL" cuentan como una sola entidad aunque cambie el tamaño de las letras.
    expect(r.resumen).toEqual({ total: 3, horas: '3.5', asistentes: 17, entidades: 2 });
    expect(r.entidadesUsadas).toEqual(['ARL de Ejemplo', 'SENA']);
    expect(r.capacitaciones.map((c) => [c.id, c.documentos])).toEqual([['a', 2], ['b', 0], ['c', 1]]);
  });

  it('con incluirAnuladas lista también las anuladas, pero no las suma', async () => {
    const m = montar();
    m.tablas.capacitacionExterna.findMany
      .mockResolvedValueOnce([
        { ...EXTERNA, id: 'a', _count: { documentos: 0 } },
        { ...EXTERNA, id: 'x', anulada: true, horas: D(8), asistentes: 99, _count: { documentos: 1 } },
      ])
      .mockResolvedValueOnce([]);
    const r = await m.servicio.listar({ anio: '2025', incluirAnuladas: 'true' }, HOY);
    expect(m.tablas.capacitacionExterna.findMany.mock.calls[0][0].where).toEqual({ fecha: { gte: dia(1, 1, 2025), lte: dia(12, 31, 2025) } });
    expect(r.capacitaciones).toHaveLength(2);
    expect(r.resumen).toMatchObject({ total: 1, horas: '1.5', asistentes: 12 });
  });

  it('las sugerencias de entidad salen solo de las no anuladas', async () => {
    const m = montar();
    await m.servicio.listar({}, HOY);
    expect(m.tablas.capacitacionExterna.findMany.mock.calls[1][0]).toMatchObject({ where: { anulada: false }, distinct: ['entidad'] });
  });

  it('buscar trae los soportes y quién la registró; una que no existe da 404', async () => {
    const m = montar({ ...EXTERNA, documentos: [] });
    await m.servicio.buscar('ce-1');
    expect(m.tablas.capacitacionExterna.findUnique.mock.calls[0][0].include.documentos.orderBy).toEqual({ createdAt: 'desc' });
    await expect(montar(null).servicio.buscar('x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('CapacitacionesExternasService.crear', () => {
  let m: ReturnType<typeof montar>;
  beforeEach(() => {
    m = montar();
  });

  it('registra la capacitación con quién la creó y la audita', async () => {
    await m.servicio.crear({ ...NUEVA, tema: '  Pausas activas ', horas: 1.5, asistentes: 12, observaciones: ' Sin novedad ' }, usuarioDePrueba(), HOY);
    const datos = m.tablas.capacitacionExterna.create.mock.calls[0][0].data;
    expect(datos).toMatchObject({ tema: 'Pausas activas', capacitador: 'Capacitador Inventado', entidad: 'ARL de Ejemplo', asistentes: 12, observaciones: 'Sin novedad', creadaPorId: 'usuario-prueba' });
    expect(datos.horas.toString()).toBe('1.5');
    expect(datos.fecha).toEqual(dia(5, 6));
    expect(auditoriaDe(m.tablas.registroAuditoria.create, 'CAPACITACION_EXTERNA_CREAR')).toMatchObject({ entidad: 'CAPACITACION_EXTERNA', entidadId: 'ce-nueva' });
  });

  it('las horas, los asistentes y las observaciones son opcionales', async () => {
    await m.servicio.crear(NUEVA, usuarioDePrueba(), HOY);
    expect(m.tablas.capacitacionExterna.create.mock.calls[0][0].data).toMatchObject({ horas: null, asistentes: null, observaciones: null });
  });

  it('acepta la fecha de hoy y rechaza una futura', async () => {
    await m.servicio.crear({ ...NUEVA, fecha: '2026-06-10' }, usuarioDePrueba(), HOY);
    await expect(m.servicio.crear({ ...NUEVA, fecha: '2026-06-11' }, usuarioDePrueba(), HOY)).rejects.toThrow(/futura/);
    expect(m.tablas.capacitacionExterna.create).toHaveBeenCalledTimes(1);
  });

  it('rechaza una fecha que no existe (31 de febrero) o que no es fecha, sin escribir nada', async () => {
    await expect(m.servicio.crear({ ...NUEVA, fecha: '2026-02-31' }, usuarioDePrueba(), HOY)).rejects.toBeInstanceOf(BadRequestException);
    await expect(m.servicio.crear({ ...NUEVA, fecha: 'no-es-fecha' }, usuarioDePrueba(), HOY)).rejects.toBeInstanceOf(BadRequestException);
    expect(m.tablas.capacitacionExterna.create).not.toHaveBeenCalled();
    expect(auditoriasDe(m.tablas.registroAuditoria.create)).toHaveLength(0);
  });
});

describe('CapacitacionesExternasService.actualizar', () => {
  it('deja en la auditoría solo lo que cambió, con su valor anterior', async () => {
    const m = montar();
    await m.servicio.actualizar('ce-1', { entidad: 'Otra ARL', asistentes: 14 }, usuarioDePrueba(), HOY);
    const registro = auditoriaDe(m.tablas.registroAuditoria.create, 'CAPACITACION_EXTERNA_EDITAR');
    expect(registro.resumen).toMatch(/: entidad, asistentes$/);
    expect(registro.antes).toEqual({ entidad: 'ARL de Ejemplo', asistentes: 12 });
    expect(registro.despues).toEqual({ entidad: 'Otra ARL', asistentes: 14 });
  });

  it('enviar los mismos valores no escribe ni audita (las horas se comparan como número)', async () => {
    const m = montar();
    const r = await m.servicio.actualizar('ce-1', { tema: EXTERNA.tema, horas: 1.5, fecha: '2026-05-06', observaciones: null }, usuarioDePrueba(), HOY);
    expect(r).toBe(EXTERNA);
    expect(m.tablas.capacitacionExterna.update).not.toHaveBeenCalled();
  });

  it('con null borra las horas, los asistentes y las observaciones', async () => {
    const m = montar({ ...EXTERNA, observaciones: 'Algo' });
    await m.servicio.actualizar('ce-1', { horas: null, asistentes: null, observaciones: null }, usuarioDePrueba(), HOY);
    expect(m.tablas.capacitacionExterna.update.mock.calls[0][0].data).toEqual({ horas: null, asistentes: null, observaciones: null });
  });

  it('cambiar la fecha a una futura se rechaza', async () => {
    const m = montar();
    await expect(m.servicio.actualizar('ce-1', { fecha: '2026-07-01' }, usuarioDePrueba(), HOY)).rejects.toThrow(/futura/);
    expect(m.tablas.capacitacionExterna.update).not.toHaveBeenCalled();
  });

  it('una anulada ya no se edita (409)', async () => {
    const m = montar({ ...EXTERNA, anulada: true });
    await expect(m.servicio.actualizar('ce-1', { tema: 'Otro tema' }, usuarioDePrueba(), HOY)).rejects.toBeInstanceOf(ConflictException);
    expect(m.tablas.capacitacionExterna.update).not.toHaveBeenCalled();
  });

  it('editar una que no existe da 404', async () => {
    await expect(montar(null).servicio.actualizar('x', { tema: 'Otro tema' }, usuarioDePrueba(), HOY)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('CapacitacionesExternasService.anular', () => {
  it('anula con motivo, quién y cuándo, y lo audita; no borra nada', async () => {
    const m = montar();
    await m.servicio.anular('ce-1', { motivo: '  Se registró dos veces ' }, usuarioDePrueba());
    const datos = m.tablas.capacitacionExterna.update.mock.calls[0][0].data;
    expect(datos).toMatchObject({ anulada: true, anuladaPorId: 'usuario-prueba', motivoAnulacion: 'Se registró dos veces' });
    expect(datos.anuladaEn).toBeInstanceOf(Date);
    const registro = auditoriaDe(m.tablas.registroAuditoria.create, 'CAPACITACION_EXTERNA_ANULAR');
    expect(registro).toMatchObject({ entidad: 'CAPACITACION_EXTERNA', entidadId: 'ce-1' });
    expect(registro.despues).toEqual({ anulada: true, motivoAnulacion: 'Se registró dos veces' });
  });

  it('anular dos veces da 409 y no audita de más', async () => {
    const m = montar({ ...EXTERNA, anulada: true });
    await expect(m.servicio.anular('ce-1', { motivo: 'Otra vez' }, usuarioDePrueba())).rejects.toBeInstanceOf(ConflictException);
    expect(auditoriasDe(m.tablas.registroAuditoria.create)).toHaveLength(0);
  });

  it('anular una que no existe da 404', async () => {
    await expect(montar(null).servicio.anular('x', { motivo: 'No existe' }, usuarioDePrueba())).rejects.toBeInstanceOf(NotFoundException);
  });
});
