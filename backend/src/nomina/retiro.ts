import { BadRequestException, ConflictException } from '@nestjs/common';
import { formatearFechaISO } from '../common/fecha.util.js';
import { EstadoTrabajador, TipoNovedad } from '../generated/prisma/enums.js';

// CC-14 (RF-PER-35): la liquidación por retiro es un "otro pago" (suma, con el valor y la descripción que se digitan: el sistema no
// calcula cesantías, intereses, prima, vacaciones ni indemnización). Reglas:
//  - solo la recibe un trabajador retirado, y una sola vez;
//  - a un trabajador retirado solo se le paga con ella (los días del último período y los descuentos van en ese mismo pago);
//  - el período que se liquida no puede empezar después de la fecha de retiro.

export interface TrabajadorParaRetiro {
  nombre: string;
  estado: EstadoTrabajador;
  fechaRetiro: Date | null;
}

export const incluyeLiquidacionDeRetiro = (otrosPagos: { tipo: TipoNovedad }[]): boolean => otrosPagos.some((otro) => otro.tipo === TipoNovedad.LIQUIDACION_RETIRO);

export function exigirReglaDeRetiro(
  trabajador: TrabajadorParaRetiro,
  otrosPagos: { tipo: TipoNovedad }[],
  // `soloConLiquidacion`: un pago NUEVO a un retirado debe llevar su liquidación. Al corregir un pago anterior al retiro (una quincena
  // vieja de quien luego se retiró) no se exige; sí al corregir el pago que ya la tenía (no se puede quitar).
  contexto: { inicioPeriodo: Date; yaTieneLiquidacionDeRetiro: boolean; soloConLiquidacion: boolean },
): void {
  const conLiquidacion = incluyeLiquidacionDeRetiro(otrosPagos);
  const retirado = trabajador.estado !== EstadoTrabajador.ACTIVO;

  if (conLiquidacion && !retirado) {
    throw new BadRequestException(`${trabajador.nombre}: la liquidación por retiro solo se le paga a un trabajador retirado. Registra primero su retiro en su ficha`);
  }
  if (!conLiquidacion && retirado && contexto.soloConLiquidacion) {
    throw new BadRequestException(`${trabajador.nombre} figura como retirado (estado Retirado): solo se le paga con su liquidación por retiro (Liquidar retiro, en su ficha)`);
  }
  if (!conLiquidacion) return;

  if (contexto.yaTieneLiquidacionDeRetiro) {
    throw new ConflictException({ message: `${trabajador.nombre} ya tiene su liquidación por retiro. Si hubo un error, corrige ese pago`, codigo: 'LIQUIDACION_RETIRO_REPETIDA' });
  }
  if (trabajador.fechaRetiro && formatearFechaISO(contexto.inicioPeriodo) > formatearFechaISO(trabajador.fechaRetiro)) {
    throw new BadRequestException(`${trabajador.nombre}: el período no puede empezar después de su fecha de retiro (${formatearFechaISO(trabajador.fechaRetiro).split('-').reverse().join('/')})`);
  }
}
