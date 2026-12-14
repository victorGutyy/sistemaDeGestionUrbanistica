import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { auditoriaDe, auditoriasDe } from '../test-utils/auditoria.js';
import { usuarioDePrueba } from '../test-utils/usuario-prueba.js';
import { DocumentosTrabajadorService } from './documentos-trabajador.service.js';

const CONTRATISTA = { ...usuarioDePrueba(), permisos: ['sst.ver', 'sst.gestionar', 'sst.diagnosticos_ver'] };
const ADMINISTRADOR = { ...usuarioDePrueba(), permisos: ['nomina.ver', 'nomina.gestionar', 'sst.ver', 'sst.gestionar'] };

const PDF = Buffer.from('%PDF-1.4\ncontenido de prueba');
const archivo = (buffer: Buffer, nombre = 'certificado.pdf') => ({ buffer, originalname: nombre }) as Express.Multer.File;

function montar() {
  const tablas = {
    trabajador: { findUnique: vi.fn().mockResolvedValue({ id: 't-1', nombre: 'Persona Inventada' }) },
    documentoTrabajador: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    registroAuditoria: { create: vi.fn() },
  };
  tablas.documentoTrabajador.create.mockImplementation(({ data }: { data: object }) => Promise.resolve({ id: 'd-1', ...data }));
  tablas.documentoTrabajador.update.mockImplementation(({ data }: { data: object }) => Promise.resolve({ id: 'd-1', ...data }));
  const prisma = { ...tablas, $transaction: vi.fn((accion: (tx: typeof tablas) => unknown) => accion(tablas)) };
  const storage = { guardar: vi.fn().mockResolvedValue({ rutaRelativa: 'trabajadores/t-1/documento.pdf' }), leer: vi.fn().mockResolvedValue(PDF) };
  return { tablas, storage, servicio: new DocumentosTrabajadorService(prisma as unknown as PrismaService, storage as unknown as StorageService) };
}

describe('DocumentosTrabajadorService (RF-PER-06, RNF-SEG-05)', () => {
  let m: ReturnType<typeof montar>;
  beforeEach(() => {
    m = montar();
  });

  it('el contratista sube un certificado de afiliación: se guarda con nombre del servidor y queda auditado', async () => {
    await m.servicio.subir('t-1', archivo(PDF, '../../etc/certificado eps.pdf'), 'CERTIFICADO_AFILIACION', ' Vigente 2026 ', CONTRATISTA);

    expect(m.storage.guardar).toHaveBeenCalledWith('trabajadores/t-1', 'documento.pdf', PDF);
    const datos = m.tablas.documentoTrabajador.create.mock.calls[0][0].data;
    expect(datos).toMatchObject({ trabajadorId: 't-1', tipo: 'CERTIFICADO_AFILIACION', nombreOriginal: 'certificado eps.pdf', tipoMime: 'application/pdf', descripcion: 'Vigente 2026', subidoPorId: 'usuario-prueba' });
    expect(auditoriaDe(m.tablas.registroAuditoria.create, 'TRABAJADOR_DOCUMENTO_SUBIR')).toMatchObject({ entidad: 'TRABAJADOR', entidadId: 't-1' });
  });

  it('el contratista no puede adjuntar un contrato: nada se guarda ni se audita', async () => {
    await expect(m.servicio.subir('t-1', archivo(PDF), 'CONTRATO', undefined, CONTRATISTA)).rejects.toBeInstanceOf(ForbiddenException);
    expect(m.storage.guardar).not.toHaveBeenCalled();
    expect(auditoriasDe(m.tablas.registroAuditoria.create)).toHaveLength(0);
  });

  it('el administrador sí adjunta el contrato', async () => {
    await m.servicio.subir('t-1', archivo(PDF, 'contrato.pdf'), 'CONTRATO', undefined, ADMINISTRADOR);
    expect(m.tablas.documentoTrabajador.create).toHaveBeenCalledTimes(1);
  });

  it('solo se aceptan PDF, PNG y JPG según los primeros bytes, no según la extensión', async () => {
    await expect(m.servicio.subir('t-1', archivo(Buffer.from('<script>alert(1)</script>'), 'certificado.pdf'), 'CERTIFICADO_AFILIACION', undefined, CONTRATISTA)).rejects.toBeInstanceOf(BadRequestException);
    expect(m.storage.guardar).not.toHaveBeenCalled();
  });

  it('pide el archivo y limita la descripción', async () => {
    await expect(m.servicio.subir('t-1', undefined, 'CERTIFICADO_AFILIACION', undefined, CONTRATISTA)).rejects.toBeInstanceOf(BadRequestException);
    await expect(m.servicio.subir('t-1', archivo(PDF), 'CERTIFICADO_AFILIACION', 'x'.repeat(301), CONTRATISTA)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('un trabajador que no existe da 404', async () => {
    m.tablas.trabajador.findUnique.mockResolvedValue(null);
    await expect(m.servicio.subir('x', archivo(PDF), 'CERTIFICADO_AFILIACION', undefined, CONTRATISTA)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('el contratista solo lista los tipos de SST; quien ve la nómina, todos', async () => {
    await m.servicio.listar('t-1', CONTRATISTA);
    expect(m.tablas.documentoTrabajador.findMany.mock.calls[0][0].where.tipo.in.sort()).toEqual(['AUTORIZACION_DATOS', 'CERTIFICADO_AFILIACION']);
    await m.servicio.listar('t-1', ADMINISTRADOR);
    expect(m.tablas.documentoTrabajador.findMany.mock.calls[1][0].where.tipo.in).toHaveLength(4);
  });

  it('descargar un contrato siendo contratista se responde como "no existe"', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue(null);
    await expect(m.servicio.leer('t-1', 'd-contrato', CONTRATISTA)).rejects.toBeInstanceOf(NotFoundException);
    const filtro = m.tablas.documentoTrabajador.findFirst.mock.calls[0][0].where;
    expect(filtro).toMatchObject({ id: 'd-contrato', trabajadorId: 't-1' });
    expect(filtro.tipo.in).not.toContain('CONTRATO');
    expect(m.storage.leer).not.toHaveBeenCalled();
  });

  it('descargar entrega el archivo con su tipo y su nombre original', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue({ ruta: 'trabajadores/t-1/documento.pdf', tipoMime: 'application/pdf', nombreOriginal: 'certificado.pdf' });
    expect(await m.servicio.leer('t-1', 'd-1', CONTRATISTA)).toEqual({ buffer: PDF, contentType: 'application/pdf', nombre: 'certificado.pdf' });
  });

  it('un documento anulado no se puede abrir: la consulta lo excluye y se responde "no existe"', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue(null);
    await expect(m.servicio.leer('t-1', 'd-anulado', ADMINISTRADOR)).rejects.toBeInstanceOf(NotFoundException);
    expect(m.tablas.documentoTrabajador.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'd-anulado', anuladoEn: null });
    expect(m.storage.leer).not.toHaveBeenCalled();
  });
});

describe('DocumentosTrabajadorService.anular y editar (CC-12, RF-PER-33)', () => {
  const VIGENTE = { id: 'd-1', trabajadorId: 't-1', tipo: 'CERTIFICADO_AFILIACION', nombreOriginal: 'equivocado.pdf', descripcion: null, anuladoEn: null };
  let m: ReturnType<typeof montar>;
  beforeEach(() => {
    m = montar();
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue(VIGENTE);
  });

  it('anula con motivo: no borra nada, guarda quién y cuándo, y lo audita', async () => {
    await m.servicio.anular('t-1', 'd-1', { motivo: '  Era de otra persona ' }, CONTRATISTA);

    const datos = m.tablas.documentoTrabajador.update.mock.calls[0][0].data;
    expect(datos).toMatchObject({ anuladoPorId: 'usuario-prueba', motivoAnulacion: 'Era de otra persona' });
    expect(datos.anuladoEn).toBeInstanceOf(Date);
    expect(m.storage.leer).not.toHaveBeenCalled();
    const registro = auditoriaDe(m.tablas.registroAuditoria.create, 'TRABAJADOR_DOCUMENTO_ANULAR');
    expect(registro).toMatchObject({ entidad: 'TRABAJADOR', entidadId: 't-1' });
    expect(registro.resumen).toMatch(/Era de otra persona/);
    expect(registro.despues).toMatchObject({ documentoId: 'd-1', anulado: true, motivo: 'Era de otra persona' });
  });

  it('el motivo es obligatorio (no vale en blanco)', async () => {
    await expect(m.servicio.anular('t-1', 'd-1', { motivo: '   ' }, CONTRATISTA)).rejects.toBeInstanceOf(BadRequestException);
    expect(m.tablas.documentoTrabajador.update).not.toHaveBeenCalled();
    expect(auditoriasDe(m.tablas.registroAuditoria.create)).toHaveLength(0);
  });

  it('un documento ya anulado no se vuelve a anular (409)', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue({ ...VIGENTE, anuladoEn: new Date() });
    await expect(m.servicio.anular('t-1', 'd-1', { motivo: 'otra vez' }, CONTRATISTA)).rejects.toBeInstanceOf(ConflictException);
    expect(m.tablas.documentoTrabajador.update).not.toHaveBeenCalled();
  });

  it('un documento de otro trabajador, inexistente o de un tipo que no ve el usuario da 404', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue(null);
    await expect(m.servicio.anular('t-1', 'd-x', { motivo: 'no existe' }, CONTRATISTA)).rejects.toBeInstanceOf(NotFoundException);
    const filtro = m.tablas.documentoTrabajador.findFirst.mock.calls[0][0].where;
    expect(filtro).toMatchObject({ id: 'd-x', trabajadorId: 't-1' });
    expect(filtro.tipo.in).not.toContain('CONTRATO');
  });

  it('un tipo que el rol no maneja se rechaza: sin permiso de nómina nadie toca un contrato', async () => {
    const sinNomina = { ...CONTRATISTA, permisos: ['sst.ver', 'sst.gestionar', 'nomina.ver'] };
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue({ ...VIGENTE, tipo: 'CONTRATO' });
    await expect(m.servicio.anular('t-1', 'd-1', { motivo: 'error' }, sinNomina)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('corrige el tipo y la descripción y deja lo de antes y lo de después en la auditoría', async () => {
    await m.servicio.editar('t-1', 'd-1', { tipo: 'AUTORIZACION_DATOS', descripcion: ' Firmada 2026 ' }, CONTRATISTA);

    expect(m.tablas.documentoTrabajador.update.mock.calls[0][0].data).toEqual({ tipo: 'AUTORIZACION_DATOS', descripcion: 'Firmada 2026' });
    const registro = auditoriaDe(m.tablas.registroAuditoria.create, 'TRABAJADOR_DOCUMENTO_EDITAR');
    expect(registro.antes).toMatchObject({ tipo: 'CERTIFICADO_AFILIACION', descripcion: null });
    expect(registro.despues).toMatchObject({ tipo: 'AUTORIZACION_DATOS', descripcion: 'Firmada 2026' });
  });

  it('una descripción vacía la quita; sin cambios se rechaza', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue({ ...VIGENTE, descripcion: 'vieja' });
    await m.servicio.editar('t-1', 'd-1', { descripcion: '' }, CONTRATISTA);
    expect(m.tablas.documentoTrabajador.update.mock.calls[0][0].data).toEqual({ tipo: 'CERTIFICADO_AFILIACION', descripcion: null });

    await expect(m.servicio.editar('t-1', 'd-1', { tipo: 'CERTIFICADO_AFILIACION' }, CONTRATISTA)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('el contratista no puede convertir un documento en un contrato', async () => {
    await expect(m.servicio.editar('t-1', 'd-1', { tipo: 'CONTRATO' }, CONTRATISTA)).rejects.toBeInstanceOf(ForbiddenException);
    expect(m.tablas.documentoTrabajador.update).not.toHaveBeenCalled();
  });

  it('un documento anulado no se edita (409)', async () => {
    m.tablas.documentoTrabajador.findFirst.mockResolvedValue({ ...VIGENTE, anuladoEn: new Date() });
    await expect(m.servicio.editar('t-1', 'd-1', { descripcion: 'x' }, CONTRATISTA)).rejects.toBeInstanceOf(ConflictException);
  });
});
