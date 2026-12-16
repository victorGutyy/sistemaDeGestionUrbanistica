import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';
import { MAXIMO_DESPRENDIBLES_POR_OPERACION } from '../desprendibles-nomina.service.js';

// CC-14: los pagos de nómina de los que se quiere el desprendible.
export class EmitirDesprendiblesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAXIMO_DESPRENDIBLES_POR_OPERACION)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  pagoIds!: string[];
}
