import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ValorDeCuotaDto } from './ajustar-plan.dto.js';

const SOLO_PESOS = /^\d{1,12}$/;

// Cambiar el valor total de una venta ya registrada (CC-15, RF-VEN-18). Sin valoresCuotas, la diferencia se reparte en partes iguales
// entre las cuotas que faltan y no tienen pagos; con valoresCuotas, el valor de cada cuota que cambia lo da el usuario (y todas deben
// sumar el nuevo valor de la venta).
export class CambiarValorVentaDto {
  // Obligatorio: queda en la auditoría y explica después por qué cambió el trato.
  @IsString()
  @MinLength(10, { message: 'Explica el cambio con al menos 10 caracteres' })
  @MaxLength(500)
  motivo!: string;

  @Matches(SOLO_PESOS, { message: 'nuevoValorTotal debe ser un valor en pesos enteros' })
  nuevoValorTotal!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(240)
  @ValidateNested({ each: true })
  @Type(() => ValorDeCuotaDto)
  valoresCuotas?: ValorDeCuotaDto[];

  // true: solo calcula y muestra los cambios, sin guardar nada.
  @IsOptional()
  @IsBoolean()
  soloVistaPrevia?: boolean;
}
