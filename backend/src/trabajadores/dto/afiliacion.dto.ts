import { IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { TipoEntidadSS } from '../../generated/prisma/enums.js';
import { FORMATO_FECHA } from './crear-trabajador.dto.js';

export class RegistrarAfiliacionDto {
  @IsEnum(TipoEntidadSS)
  tipo!: TipoEntidadSS;

  @IsUUID()
  entidadId!: string;

  // Obligatoria en la ARL y prohibida en las demás.
  @IsOptional()
  @IsUUID()
  claseRiesgoId?: string;

  @Matches(FORMATO_FECHA, { message: 'fechaInicio debe tener el formato YYYY-MM-DD' })
  fechaInicio!: string;
}

export class CerrarAfiliacionDto {
  @Matches(FORMATO_FECHA, { message: 'fechaFin debe tener el formato YYYY-MM-DD' })
  fechaFin!: string;
}

// Corrige las fechas de una afiliación ya registrada (CC-11). Se envía la que cambia o las dos; el motivo es obligatorio.
export class CorregirAfiliacionDto {
  @IsOptional()
  @Matches(FORMATO_FECHA, { message: 'fechaInicio debe tener el formato YYYY-MM-DD' })
  fechaInicio?: string;

  // Solo en una afiliación que ya está cerrada.
  @IsOptional()
  @Matches(FORMATO_FECHA, { message: 'fechaFin debe tener el formato YYYY-MM-DD' })
  fechaFin?: string;

  @IsString()
  @MinLength(3, { message: 'Escribe el motivo de la corrección' })
  @MaxLength(300)
  motivo!: string;
}
