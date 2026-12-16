import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { isUUID } from 'class-validator';
import type { Response } from 'express';
import { CurrentUsuario } from '../auth/current-usuario.decorator.js';
import { PERMISOS } from '../auth/permisos.js';
import { Permiso, SoloAlcanceTotal } from '../auth/roles.decorator.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { EmitirDesprendiblesDto } from './dto/emitir-desprendibles.dto.js';
import { AdjuntarSoporteDesprendibleDto, AnularSoporteDesprendibleDto } from './dto/soporte-desprendible.dto.js';
import { DesprendiblesNominaService } from './desprendibles-nomina.service.js';
import { SoportesDesprendibleService } from './soportes-desprendible.service.js';

const TAMANO_MAXIMO_SOPORTE = 10 * 1024 * 1024;

// CC-14 (RF-PER-08 y RF-PER-33): desprendibles de pago de nómina. Emitirlos (asignarles número) es de quien liquida la nómina;
// verlos e imprimirlos, de quien la consulta. El PDF solo se entrega con sesión válida y permiso (nunca por un enlace público).
@SoloAlcanceTotal()
@Controller('nomina/desprendibles')
export class DesprendiblesNominaController {
  constructor(
    private readonly desprendibles: DesprendiblesNominaService,
    private readonly soportes: SoportesDesprendibleService,
  ) {}

  @Permiso(PERMISOS.NOMINA_GESTIONAR)
  @Post()
  emitir(@Body() dto: EmitirDesprendiblesDto, @CurrentUsuario() usuario: UsuarioAutenticado) {
    return this.desprendibles.emitir(dto.pagoIds, usuario);
  }

  // `ids` son los identificadores de los desprendibles separados por coma; el PDF sale en ese orden.
  @Permiso(PERMISOS.NOMINA_VER)
  @Get('pdf')
  async pdf(@Query('ids') ids: string | undefined, @Res() res: Response) {
    const lista = (ids ?? '').split(',').map((id) => id.trim()).filter(Boolean);
    if (lista.length === 0 || lista.some((id) => !isUUID(id))) {
      throw new BadRequestException('Indica los desprendibles a imprimir (ids separados por coma)');
    }
    const { buffer, nombreArchivo } = await this.desprendibles.generarPdf(lista);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nombreArchivo}"` });
    res.send(buffer);
  }

  // RF-PER-34: el desprendible firmado por el trabajador. Se adjunta con `gestionar`, se abre con `ver` y se anula (con motivo) con
  // `gestionar`; nunca se borra.
  @Permiso(PERMISOS.NOMINA_GESTIONAR)
  @Post(':id/soporte')
  @UseInterceptors(FileInterceptor('documento', { limits: { fileSize: TAMANO_MAXIMO_SOPORTE } }))
  adjuntarSoporte(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body() dto: AdjuntarSoporteDesprendibleDto,
    @CurrentUsuario() usuario: UsuarioAutenticado,
  ) {
    return this.soportes.adjuntar(id, archivo, dto.fechaFirma, usuario);
  }

  @Permiso(PERMISOS.NOMINA_VER)
  @Get(':id/soporte')
  async verSoporte(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const { buffer, contentType, nombre } = await this.soportes.leer(id);
    res.set({ 'Content-Type': contentType, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(nombre)}`, 'X-Content-Type-Options': 'nosniff' });
    res.send(buffer);
  }

  @Permiso(PERMISOS.NOMINA_GESTIONAR)
  @Post(':id/soporte/anular')
  anularSoporte(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AnularSoporteDesprendibleDto, @CurrentUsuario() usuario: UsuarioAutenticado) {
    return this.soportes.anular(id, dto.motivo, usuario);
  }
}
