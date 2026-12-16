import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

// CC-14 (RF-PER-34): el día en que el trabajador firmó el desprendible.
export class AdjuntarSoporteDesprendibleDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'fechaFirma debe tener el formato AAAA-MM-DD' })
  fechaFirma!: string;
}

export class AnularSoporteDesprendibleDto {
  @IsString()
  @MinLength(10, { message: 'Explica el motivo con al menos 10 caracteres' })
  @MaxLength(500)
  motivo!: string;
}
