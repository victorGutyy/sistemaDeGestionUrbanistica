import { IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Capacitación dictada por una entidad externa, como la ARL (RF-SST-24). Se registra lo que ya ocurrió.
export class CrearCapacitacionExternaDto {
  // Día en que se dictó (no puede ser futuro).
  @Matches(FORMATO_FECHA, { message: 'fecha debe tener el formato YYYY-MM-DD' })
  fecha!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  tema!: string;

  // Persona que dictó la capacitación.
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  capacitador!: string;

  // Entidad o empresa a la que pertenece: la ARL, el SENA, los bomberos...
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  entidad!: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.25)
  @Max(500)
  horas?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  asistentes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observaciones?: string;
}

// Solo se cambia lo que se envía. Las horas, los asistentes y las observaciones se borran con null.
export class ActualizarCapacitacionExternaDto {
  @IsOptional()
  @Matches(FORMATO_FECHA, { message: 'fecha debe tener el formato YYYY-MM-DD' })
  fecha?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  tema?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  capacitador?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  entidad?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.25)
  @Max(500)
  horas?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  asistentes?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observaciones?: string | null;
}

export class ListarCapacitacionesExternasQueryDto {
  // Sin indicar, el año en curso.
  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'anio debe ser un año de cuatro cifras' })
  anio?: string;

  // Por defecto las anuladas no se listan.
  @IsOptional()
  @IsIn(['true', 'false'])
  incluirAnuladas?: string;
}

export class AnularCapacitacionExternaDto {
  @IsString()
  @MinLength(5)
  @MaxLength(300)
  motivo!: string;
}
