import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hoyISO } from '../cierres-caja/periodo.js';
import { usuarioDePrueba } from '../test-utils/usuario-prueba.js';
import { SoportesDesprendibleService } from './soportes-desprendible.service.js';

const USUARIO = usuarioDePrueba();
const PDF = Buffer.from('%PDF-1.4 firmado');
const archivo = (buffer: Buffer = PDF, nombre = 'firmado.pdf') => ({ buffer, originalname: nombre }) as Express.Multer.File;

function desprendible(cambios: Record<string, unknown> = {}) {
  return { id: 'd-1', numeroTexto: 'N-000001', pagoId: 'p-1', anuladoEn: null, createdAt: new Date(), pago: { trabajador: { nombre: 'Ana de Prueba' } }, ...cambios };
}

function crear() {
  const tx = {
    soporteDesprendible: { create: vi.fn().mockImplementation(async ({ data }) => ({ id: 's-1', ...data })), update: vi.fn().mockImplementation(async ({ data }) => ({ id: 's-1', fechaFirma: new Date(), nombreOriginal: 'f.pdf', tipoMime: 'application/pdf', tamano: 5, ...data })), findFirst: vi.fn() },
    registroAuditoria: { create: vi.fn() },
  };
  const prisma = {
    desprendibleNomina: { findUnique: vi.fn().mockResolvedValue(desprendible()) },
    soporteDesprendible: { findFirst: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn().mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const storage = { guardar: vi.fn().mockResolvedValue({ rutaRelativa: 'nomina/desprendibles/d-1/firmado.pdf' }), leer: vi.fn().mockResolvedValue(PDF) };
  return { tx, prisma, storage, servicio: new SoportesDesprendibleService(prisma as never, storage as never) };
}

describe('SoportesDesprendibleService (CC-14, RF-PER-34)', () => {
  let c: ReturnType<typeof crear>;
  beforeEach(() => {
    c = crear();
  });

  describe('adjuntar', () => {
    it('guarda el archivo y el soporte con su fecha de firma y lo deja en la auditoría', async () => {
      const resultado = await c.servicio.adjuntar('d-1', archivo(), hoyISO(), USUARIO);
      expect(c.storage.guardar).toHaveBeenCalledWith('nomina/desprendibles/d-1', 'firmado.pdf', PDF);
      expect(c.tx.soporteDesprendible.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ desprendibleId: 'd-1', subidoPorId: USUARIO.id, tipoMime: 'application/pdf', ruta: 'nomina/desprendibles/d-1/firmado.pdf' }),
      });
      expect(c.tx.registroAuditoria.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ accion: 'NOMINA_DESPRENDIBLE_SOPORTE_ADJUNTAR', entidadId: 'p-1' }) }));
      expect(resultado.nombreOriginal).toBe('firmado.pdf');
    });

    it('acepta una foto PNG o JPG', async () => {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      await c.servicio.adjuntar('d-1', archivo(png, 'foto.png'), hoyISO(), USUARIO);
      expect(c.storage.guardar).toHaveBeenCalledWith('nomina/desprendibles/d-1', 'firmado.png', png);
    });

    it('rechaza un desprendible que no existe', async () => {
      c.prisma.desprendibleNomina.findUnique.mockResolvedValue(null);
      await expect(c.servicio.adjuntar('d-1', archivo(), hoyISO(), USUARIO)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rechaza un desprendible reemplazado por una corrección del pago', async () => {
      c.prisma.desprendibleNomina.findUnique.mockResolvedValue(desprendible({ anuladoEn: new Date() }));
      await expect(c.servicio.adjuntar('d-1', archivo(), hoyISO(), USUARIO)).rejects.toThrow(/fue reemplazado/);
      expect(c.storage.guardar).not.toHaveBeenCalled();
    });

    it('exige un archivo, de tipo PDF o imagen, de hasta 10 MB', async () => {
      await expect(c.servicio.adjuntar('d-1', undefined, hoyISO(), USUARIO)).rejects.toThrow(/Adjunta/);
      await expect(c.servicio.adjuntar('d-1', archivo(Buffer.from('MZ no es un pdf'), 'virus.exe'), hoyISO(), USUARIO)).rejects.toThrow(/no es un PDF/);
      await expect(c.servicio.adjuntar('d-1', archivo(Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)])), hoyISO(), USUARIO)).rejects.toThrow(/10 MB/);
      expect(c.storage.guardar).not.toHaveBeenCalled();
    });

    it('la fecha de firma debe ser real, no futura y no anterior a la emisión', async () => {
      await expect(c.servicio.adjuntar('d-1', archivo(), '2031-02-30', USUARIO)).rejects.toThrow(/no es una fecha real/);
      await expect(c.servicio.adjuntar('d-1', archivo(), '2999-01-01', USUARIO)).rejects.toThrow(/futura/);
      await expect(c.servicio.adjuntar('d-1', archivo(), '2020-01-01', USUARIO)).rejects.toThrow(/anterior al día en que se emitió/);
      expect(c.storage.guardar).not.toHaveBeenCalled();
    });

    it('si ya hay un soporte vigente pide anularlo antes', async () => {
      c.prisma.soporteDesprendible.findFirst.mockResolvedValue({ id: 's-0' });
      await expect(c.servicio.adjuntar('d-1', archivo(), hoyISO(), USUARIO)).rejects.toBeInstanceOf(ConflictException);
      expect(c.storage.guardar).not.toHaveBeenCalled();
    });
  });

  describe('anular', () => {
    const vigente = () => ({ id: 's-1', nombreOriginal: 'f.pdf', desprendible: desprendible() });

    it('anula con motivo y deja la auditoría con lo anterior', async () => {
      c.tx.soporteDesprendible.findFirst.mockResolvedValue(vigente());
      await c.servicio.anular('d-1', '  Era el desprendible de otro trabajador  ', USUARIO);
      expect(c.tx.soporteDesprendible.update).toHaveBeenCalledWith({
        where: { id: 's-1' },
        data: expect.objectContaining({ anuladoPorId: USUARIO.id, motivoAnulacion: 'Era el desprendible de otro trabajador' }),
      });
      expect(c.tx.registroAuditoria.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ accion: 'NOMINA_DESPRENDIBLE_SOPORTE_ANULAR' }) }));
    });

    it('exige un motivo de al menos 10 caracteres', async () => {
      await expect(c.servicio.anular('d-1', 'corto', USUARIO)).rejects.toBeInstanceOf(BadRequestException);
      expect(c.prisma.$transaction).not.toHaveBeenCalled();
    });

    it('sin soporte vigente no hay nada que anular', async () => {
      c.tx.soporteDesprendible.findFirst.mockResolvedValue(null);
      await expect(c.servicio.anular('d-1', 'Motivo suficientemente largo', USUARIO)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('leer', () => {
    it('entrega el archivo del soporte vigente', async () => {
      c.prisma.soporteDesprendible.findFirst.mockResolvedValue({ ruta: 'r.pdf', tipoMime: 'application/pdf', nombreOriginal: 'f.pdf' });
      expect(await c.servicio.leer('d-1')).toEqual({ buffer: PDF, contentType: 'application/pdf', nombre: 'f.pdf' });
    });

    it('un desprendible sin soporte vigente no tiene nada que abrir', async () => {
      await expect(c.servicio.leer('d-1')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
