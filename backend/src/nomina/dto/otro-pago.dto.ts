import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { TipoNovedad } from '../../generated/prisma/enums.js';

// CC-10 (RF-PER-28): un otro pago al trabajador dentro de una liquidación (prima de servicios, bonificación u otro). El valor es
// el que digita quien liquida, en pesos enteros: el sistema no calcula prestaciones.
export const TIPOS_OTRO_PAGO = [TipoNovedad.PRIMA_SERVICIOS, TipoNovedad.BONIFICACION, TipoNovedad.OTRO_PAGO] as const;
export const MAXIMO_OTROS_PAGOS_POR_PAGO = 5;

export class OtroPagoDto {
  @IsIn(TIPOS_OTRO_PAGO, { message: 'tipo debe ser PRIMA_SERVICIOS, BONIFICACION u OTRO_PAGO' })
  tipo!: TipoNovedad;

  @Matches(/^\d{1,12}$/, { message: 'valor debe ser un valor en pesos enteros' })
  valor!: string;

  // Para "Otro pago" conviene decir qué es (por ejemplo "Prima de junio").
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;
}
