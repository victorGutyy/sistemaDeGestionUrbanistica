import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { TipoDocumentoTrabajador } from '../../generated/prisma/enums.js';

// Corregir el tipo o la descripción de un documento ya adjuntado (CC-12, RF-PER-33). El archivo no se cambia.
export class EditarDocumentoTrabajadorDto {
  @IsOptional()
  @IsEnum(TipoDocumentoTrabajador)
  tipo?: TipoDocumentoTrabajador;

  // Texto vacío = quitar la descripción.
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;
}

// Anular un documento subido por error (CC-12, RF-PER-33): el motivo es obligatorio.
export class AnularDocumentoTrabajadorDto {
  @IsString()
  @MinLength(3, { message: 'Escribe el motivo de la anulación' })
  @MaxLength(300)
  motivo!: string;
}
