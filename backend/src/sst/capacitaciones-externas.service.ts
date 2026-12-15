import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { registrarAuditoria, soloCampos } from '../auditoria/auditoria.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { parsearFechaLocal } from '../common/fecha.util.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ActualizarCapacitacionExternaDto,
  AnularCapacitacionExternaDto,
  CrearCapacitacionExternaDto,
  ListarCapacitacionesExternasQueryDto,
} from './dto/capacitaciones-externas.dto.js';
import { inicioDelDia } from './fechas.js';

const CAMPOS_AUDITADOS = ['fecha', 'tema', 'capacitador', 'entidad', 'horas', 'asistentes', 'observaciones'] as const;

const ETIQUETA_CAMPO: Record<(typeof CAMPOS_AUDITADOS)[number], string> = {
  fecha: 'fecha',
  tema: 'tema',
  capacitador: 'capacitador',
  entidad: 'entidad',
  horas: 'horas',
  asistentes: 'asistentes',
  observaciones: 'observaciones',
};

const claveFecha = (fecha: Date) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

// Capacitaciones dictadas por entidades externas, como la ARL (RF-SST-24 a 26). Es un registro de lo que ya ocurrió: no
// tiene estado, alertas ni correos, y no cuenta en la cobertura del plan de capacitación. Se edita con auditoría y no se
// borra: un registro equivocado se anula con motivo. Los soportes (listados, certificados, fotos) son adjuntos SST.
@Injectable()
export class CapacitacionesExternasService {
  constructor(private readonly prisma: PrismaService) {}

  // Las capacitaciones del año (las anuladas solo si se piden), con cuántos soportes tiene cada una. Las entidades ya usadas
  // sirven de sugerencia al registrar una nueva.
  async listar(filtro: ListarCapacitacionesExternasQueryDto = {}, hoy = new Date()) {
    const anio = filtro.anio ? Number(filtro.anio) : hoy.getFullYear();
    const incluirAnuladas = filtro.incluirAnuladas === 'true';
    const [filas, entidades] = await Promise.all([
      this.prisma.capacitacionExterna.findMany({
        where: { fecha: { gte: new Date(anio, 0, 1), lte: new Date(anio, 11, 31) }, ...(incluirAnuladas ? {} : { anulada: false }) },
        orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
        include: { _count: { select: { documentos: true } } },
      }),
      this.prisma.capacitacionExterna.findMany({ where: { anulada: false }, distinct: ['entidad'], select: { entidad: true }, orderBy: { entidad: 'asc' } }),
    ]);

    const capacitaciones = filas.map(({ _count, ...fila }) => ({ ...fila, documentos: _count.documentos }));
    const vigentes = capacitaciones.filter((c) => !c.anulada);
    return {
      anio,
      // Lo anulado no suma.
      resumen: {
        total: vigentes.length,
        horas: vigentes.reduce((suma, c) => suma.plus(c.horas ?? 0), new Prisma.Decimal(0)).toString(),
        asistentes: vigentes.reduce((suma, c) => suma + (c.asistentes ?? 0), 0),
        entidades: new Set(vigentes.map((c) => c.entidad.toLowerCase())).size,
      },
      entidadesUsadas: entidades.map((e) => e.entidad),
      capacitaciones,
    };
  }

  async buscar(id: string) {
    const capacitacion = await this.prisma.capacitacionExterna.findUnique({
      where: { id },
      include: {
        creadaPor: { select: { nombre: true } },
        anuladaPor: { select: { nombre: true } },
        documentos: { orderBy: { createdAt: 'desc' }, include: { subidoPor: { select: { nombre: true } } } },
      },
    });
    if (!capacitacion) {
      throw new NotFoundException(`No existe la capacitación ${id}`);
    }
    return capacitacion;
  }

  async crear(dto: CrearCapacitacionExternaDto, usuario: UsuarioAutenticado, hoy = new Date()) {
    const fecha = this.parsearFecha(dto.fecha, hoy);
    return this.prisma.$transaction(async (tx) => {
      const capacitacion = await tx.capacitacionExterna.create({
        data: {
          fecha,
          tema: dto.tema.trim(),
          capacitador: dto.capacitador.trim(),
          entidad: dto.entidad.trim(),
          horas: dto.horas === undefined ? null : new Prisma.Decimal(dto.horas),
          asistentes: dto.asistentes ?? null,
          observaciones: dto.observaciones?.trim() || null,
          creadaPorId: usuario.id,
        },
      });
      await registrarAuditoria(tx, {
        usuario,
        accion: 'CAPACITACION_EXTERNA_CREAR',
        entidad: 'CAPACITACION_EXTERNA',
        entidadId: capacitacion.id,
        resumen: `Registró la capacitación "${capacitacion.tema}" dictada por ${capacitacion.entidad} el ${claveFecha(capacitacion.fecha)}`,
        despues: soloCampos(capacitacion, CAMPOS_AUDITADOS),
      });
      return capacitacion;
    });
  }

  // Solo lo que cambia queda en la auditoría, con su valor anterior. Una anulada ya no se edita.
  async actualizar(id: string, dto: ActualizarCapacitacionExternaDto, usuario: UsuarioAutenticado, hoy = new Date()) {
    const actual = await this.buscarSimple(id);
    if (actual.anulada) {
      throw new ConflictException('La capacitación está anulada: ya no se edita. Si sí se dictó, regístrala de nuevo');
    }

    const cambios: Prisma.CapacitacionExternaUncheckedUpdateInput = {};
    if (dto.fecha !== undefined) {
      const fecha = this.parsearFecha(dto.fecha, hoy);
      if (claveFecha(fecha) !== claveFecha(actual.fecha)) cambios.fecha = fecha;
    }
    for (const campo of ['tema', 'capacitador', 'entidad'] as const) {
      const nuevo = dto[campo]?.trim();
      if (nuevo !== undefined && nuevo !== actual[campo]) cambios[campo] = nuevo;
    }
    if (dto.horas !== undefined) {
      const nuevas = dto.horas === null ? null : new Prisma.Decimal(dto.horas);
      const igual = nuevas === null ? actual.horas === null : actual.horas !== null && nuevas.equals(actual.horas);
      if (!igual) cambios.horas = nuevas;
    }
    if (dto.asistentes !== undefined && dto.asistentes !== actual.asistentes) cambios.asistentes = dto.asistentes;
    if (dto.observaciones !== undefined) {
      const nuevas = dto.observaciones?.trim() || null;
      if (nuevas !== actual.observaciones) cambios.observaciones = nuevas;
    }

    if (Object.keys(cambios).length === 0) {
      return actual;
    }

    return this.prisma.$transaction(async (tx) => {
      const actualizada = await tx.capacitacionExterna.update({ where: { id }, data: cambios });
      const cambiados = CAMPOS_AUDITADOS.filter((campo) => campo in cambios);
      await registrarAuditoria(tx, {
        usuario,
        accion: 'CAPACITACION_EXTERNA_EDITAR',
        entidad: 'CAPACITACION_EXTERNA',
        entidadId: id,
        resumen: `Editó la capacitación "${actual.tema}" dictada por ${actual.entidad}: ${cambiados.map((campo) => ETIQUETA_CAMPO[campo]).join(', ')}`,
        antes: soloCampos(actual, cambiados),
        despues: soloCampos(actualizada, cambiados),
      });
      return actualizada;
    });
  }

  // Un registro equivocado no se borra: se anula con motivo y deja de contar. Sus adjuntos se conservan.
  async anular(id: string, dto: AnularCapacitacionExternaDto, usuario: UsuarioAutenticado) {
    const actual = await this.buscarSimple(id);
    if (actual.anulada) {
      throw new ConflictException('La capacitación ya está anulada');
    }
    return this.prisma.$transaction(async (tx) => {
      const anulada = await tx.capacitacionExterna.update({
        where: { id },
        data: { anulada: true, anuladaEn: new Date(), anuladaPorId: usuario.id, motivoAnulacion: dto.motivo.trim() },
      });
      await registrarAuditoria(tx, {
        usuario,
        accion: 'CAPACITACION_EXTERNA_ANULAR',
        entidad: 'CAPACITACION_EXTERNA',
        entidadId: id,
        resumen: `Anuló la capacitación "${actual.tema}" dictada por ${actual.entidad}: ${anulada.motivoAnulacion}`,
        antes: { anulada: false },
        despues: { anulada: true, motivoAnulacion: anulada.motivoAnulacion },
      });
      return anulada;
    });
  }

  private async buscarSimple(id: string) {
    const capacitacion = await this.prisma.capacitacionExterna.findUnique({ where: { id } });
    if (!capacitacion) {
      throw new NotFoundException(`No existe la capacitación ${id}`);
    }
    return capacitacion;
  }

  // Es un registro de lo que ya ocurrió: la fecha no puede ser de un día que todavía no llega.
  private parsearFecha(texto: string, hoy: Date): Date {
    const fecha = parsearFechaLocal(texto);
    if (Number.isNaN(fecha.getTime()) || claveFecha(fecha) !== texto) {
      throw new BadRequestException('La fecha no es válida');
    }
    if (fecha.getTime() > inicioDelDia(hoy).getTime()) {
      throw new BadRequestException('La fecha no puede ser futura: registra la capacitación cuando ya se dictó');
    }
    return fecha;
  }
}
