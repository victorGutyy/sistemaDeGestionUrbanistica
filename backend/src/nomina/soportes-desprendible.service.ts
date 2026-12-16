import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { basename } from 'node:path';
import { registrarAuditoria } from '../auditoria/auditoria.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { exigirFechaReal } from './liquidar-quincena.js';
import { diaEnBogota, hoyISO } from '../cierres-caja/periodo.js';
import { parsearFechaLocal } from '../common/fecha.util.js';
import { CONTENT_TYPE_DOCUMENTO, detectarTipoDocumento } from '../common/tipo-archivo.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

const TAMANO_MAXIMO = 10 * 1024 * 1024;

// CC-14 (RF-PER-34): el desprendible firmado por el trabajador. Se adjunta al desprendible vigente; uno equivocado se anula con
// motivo (no se borra) y se adjunta el correcto. Mientras haya un soporte vigente el pago no se puede corregir.
@Injectable()
export class SoportesDesprendibleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async adjuntar(desprendibleId: string, archivo: Express.Multer.File | undefined, fechaFirma: string, usuario: UsuarioAutenticado) {
    const desprendible = await this.prisma.desprendibleNomina.findUnique({
      where: { id: desprendibleId },
      include: { pago: { include: { trabajador: { select: { nombre: true } } } } },
    });
    if (!desprendible) throw new NotFoundException(`No existe el desprendible ${desprendibleId}`);
    if (desprendible.anuladoEn) {
      throw new ConflictException(`El desprendible ${desprendible.numeroTexto} fue reemplazado porque el pago se corrigió: firma e imprime el vigente`);
    }
    if (!archivo) throw new BadRequestException('Adjunta el desprendible firmado');
    if (archivo.buffer.length > TAMANO_MAXIMO) throw new BadRequestException('El archivo pesa más de 10 MB');
    const tipoArchivo = detectarTipoDocumento(archivo.buffer);
    if (!tipoArchivo) throw new BadRequestException(`El archivo "${archivo.originalname}" no es un PDF ni una imagen PNG o JPG`);

    exigirFechaReal(fechaFirma, 'La fecha de firma');
    if (fechaFirma > hoyISO()) throw new BadRequestException('La fecha de firma no puede ser futura');
    // No se puede firmar antes de que exista el desprendible.
    if (fechaFirma < diaEnBogota(desprendible.createdAt)) {
      throw new BadRequestException('La fecha de firma no puede ser anterior al día en que se emitió el desprendible');
    }

    const vigente = await this.prisma.soporteDesprendible.findFirst({ where: { desprendibleId, anuladoEn: null } });
    if (vigente) {
      throw new ConflictException('Este desprendible ya tiene su soporte firmado. Si es el equivocado, anúlalo con su motivo y adjunta el correcto');
    }

    // Primero se guarda el archivo; el registro y su auditoría se crean juntos (todo o nada).
    const { rutaRelativa } = await this.storage.guardar(`nomina/desprendibles/${desprendibleId}`, `firmado.${tipoArchivo}`, archivo.buffer);
    return this.prisma.$transaction(async (tx) => {
      const soporte = await tx.soporteDesprendible.create({
        data: {
          desprendibleId,
          fechaFirma: parsearFechaLocal(fechaFirma),
          nombreOriginal: basename(archivo.originalname).slice(0, 200),
          ruta: rutaRelativa,
          tipoMime: CONTENT_TYPE_DOCUMENTO[tipoArchivo],
          tamano: archivo.buffer.length,
          subidoPorId: usuario.id,
        },
      });
      await registrarAuditoria(tx, {
        usuario,
        accion: 'NOMINA_DESPRENDIBLE_SOPORTE_ADJUNTAR',
        entidad: 'NOMINA',
        entidadId: desprendible.pagoId,
        resumen: `Adjuntó el desprendible ${desprendible.numeroTexto} firmado por ${desprendible.pago.trabajador.nombre} el ${fechaFirma.split('-').reverse().join('/')}`,
        despues: { soporteId: soporte.id, numeroTexto: desprendible.numeroTexto, fechaFirma, nombre: soporte.nombreOriginal, tipoMime: soporte.tipoMime, tamano: soporte.tamano },
      });
      return this.resumir(soporte);
    });
  }

  // El soporte firmado vigente de un desprendible, para abrirlo. Solo con sesión y permiso: nunca por un enlace público.
  async leer(desprendibleId: string) {
    const soporte = await this.prisma.soporteDesprendible.findFirst({ where: { desprendibleId, anuladoEn: null } });
    if (!soporte) throw new NotFoundException('Este desprendible no tiene soporte firmado');
    const buffer = await this.storage.leer(soporte.ruta);
    return { buffer, contentType: soporte.tipoMime, nombre: soporte.nombreOriginal };
  }

  async anular(desprendibleId: string, motivoTexto: string, usuario: UsuarioAutenticado) {
    const motivo = motivoTexto.trim();
    if (motivo.length < 10) throw new BadRequestException('Explica el motivo con al menos 10 caracteres');
    return this.prisma.$transaction(async (tx) => {
      const soporte = await tx.soporteDesprendible.findFirst({
        where: { desprendibleId, anuladoEn: null },
        include: { desprendible: { include: { pago: { include: { trabajador: { select: { nombre: true } } } } } } },
      });
      if (!soporte) throw new NotFoundException('Este desprendible no tiene soporte firmado vigente');
      const anulado = await tx.soporteDesprendible.update({
        where: { id: soporte.id },
        data: { anuladoEn: new Date(), anuladoPorId: usuario.id, motivoAnulacion: motivo },
      });
      await registrarAuditoria(tx, {
        usuario,
        accion: 'NOMINA_DESPRENDIBLE_SOPORTE_ANULAR',
        entidad: 'NOMINA',
        entidadId: soporte.desprendible.pagoId,
        resumen: `Anuló el soporte firmado del desprendible ${soporte.desprendible.numeroTexto} de ${soporte.desprendible.pago.trabajador.nombre}: ${motivo}`,
        antes: { soporteId: soporte.id, numeroTexto: soporte.desprendible.numeroTexto, nombre: soporte.nombreOriginal },
        despues: { motivo },
      });
      return this.resumir(anulado);
    });
  }

  private resumir(soporte: { id: string; fechaFirma: Date; nombreOriginal: string; tipoMime: string; tamano: number }) {
    return { id: soporte.id, fechaFirma: soporte.fechaFirma, nombreOriginal: soporte.nombreOriginal, tipoMime: soporte.tipoMime, tamano: soporte.tamano };
  }
}
