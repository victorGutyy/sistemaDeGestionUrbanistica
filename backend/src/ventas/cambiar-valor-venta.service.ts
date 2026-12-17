import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { registrarAuditoria } from '../auditoria/auditoria.js';
import { filtroVenta } from '../auth/alcance.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { formatearCOP } from '../common/formato.util.js';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoAbono, EstadoCuota, EstadoVenta } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { calcularCambiosDeValor, type CuotaConValor, ValoresInvalidos } from './ajustar-valores.js';
import { repartirDiferencia, sumaDeCuotas, validarNuevoValorTotal } from './cambiar-valor-venta.js';
import { CambiarValorVentaDto } from './dto/cambiar-valor-venta.dto.js';

// Cambiar el valor total de una venta ya registrada (CC-15, RF-VEN-18): el trato cambia después de registrar la venta (por ejemplo,
// el lote sube con el avance de la obra). Cambia `Venta.valorTotal` y los valores de las cuotas que faltan, de modo que las cuotas
// sigan sumando el total; una cuota pagada no se toca y ninguna con pagos queda por debajo de lo pagado. Queda en la auditoría con su
// motivo, y a las cuotas que cambian se les libera el recordatorio. No toca el precio del lote (es el precio de lista) ni los recibos
// ya emitidos (son una fotografía de su momento).
@Injectable()
export class CambiarValorVentaService {
  constructor(private readonly prisma: PrismaService) {}

  async cambiar(ventaId: string, dto: CambiarValorVentaDto, usuario: UsuarioAutenticado) {
    const visible = await this.prisma.venta.findFirst({ where: { id: ventaId, AND: [filtroVenta(usuario)] }, select: { id: true } });
    if (!visible) throw new NotFoundException(`No existe la venta ${ventaId}`);
    const motivo = dto.motivo.trim();
    if (motivo.length < 10) throw new BadRequestException('Explica el cambio con al menos 10 caracteres');
    const nuevoTotal = new Prisma.Decimal(dto.nuevoValorTotal);

    return this.prisma.$transaction(async (tx) => {
      // Se bloquea la venta: dos cambios (o un abono) a la vez esperan su turno.
      await tx.$queryRaw`SELECT "id" FROM "Venta" WHERE "id" = ${ventaId} FOR UPDATE`;
      const venta = await tx.venta.findUnique({ where: { id: ventaId }, select: { estado: true, valorTotal: true, lote: { select: { numero: true } } } });
      if (!venta) throw new NotFoundException(`No existe la venta ${ventaId}`);
      if (venta.estado !== EstadoVenta.ACTIVA) {
        throw new ConflictException('Solo se cambia el valor de una venta activa (una pendiente de aprobación se aprueba primero; una desistida o rechazada no se modifica)');
      }

      const filas = await tx.cuota.findMany({
        where: { ventaId },
        orderBy: { numero: 'asc' },
        select: { id: true, numero: true, valor: true, estado: true, aplicaciones: { where: { abono: { estado: EstadoAbono.ACTIVO } }, select: { valor: true } } },
      });
      const cuotas: CuotaConValor[] = filas.map((c) => ({
        id: c.id,
        numero: c.numero,
        estado: c.estado,
        valor: c.valor,
        pagado: c.aplicaciones.reduce((suma, a) => suma.plus(a.valor), new Prisma.Decimal(0)),
      }));
      const totalAntes = sumaDeCuotas(cuotas);
      // El plan y el valor de la venta tienen que ir de la mano para poder repartir el cambio.
      if (!totalAntes.equals(venta.valorTotal)) {
        throw new ConflictException(`Las cuotas de esta venta suman ${formatearCOP(totalAntes)} y su valor es ${formatearCOP(venta.valorTotal)}: hay que revisarla antes de cambiar su valor`);
      }

      let cambios;
      try {
        // Con el reparto a mano también se revisa que el nuevo valor sea válido (entero, distinto y mayor a lo pagado).
        validarNuevoValorTotal(cuotas, nuevoTotal);
        const pedidos = dto.valoresCuotas?.length
          ? dto.valoresCuotas.map((v) => ({ numero: v.numero, valor: new Prisma.Decimal(v.valor) }))
          : repartirDiferencia(cuotas, nuevoTotal);
        cambios = calcularCambiosDeValor(cuotas, pedidos, nuevoTotal);
      } catch (error) {
        if (error instanceof ValoresInvalidos) throw new BadRequestException(error.message);
        throw error;
      }

      const presentados = cambios.map((c) => ({ cuotaId: c.cuotaId, numero: c.numero, valorAntes: c.antes.toString(), valorDespues: c.despues.toString() }));
      if (dto.soloVistaPrevia) return { guardado: false, valorAntes: totalAntes.toString(), valorDespues: nuevoTotal.toString(), cambios: presentados };

      for (const cambio of cambios) {
        await tx.cuota.update({
          where: { id: cambio.cuotaId },
          data: { valor: cambio.despues, estado: cambio.estadoDespues as EstadoCuota, recordatorioEnviadoEn: null },
        });
      }
      // La cuota inicial de la venta tiene que coincidir con la cuota 0 del plan (en una venta de contado es el valor total).
      const cambioInicial = cambios.find((c) => c.numero === 0);
      await tx.venta.update({ where: { id: ventaId }, data: { valorTotal: nuevoTotal, ...(cambioInicial ? { cuotaInicial: cambioInicial.despues } : {}) } });

      const paraAuditoria = (lado: 'antes' | 'despues') => cambios.map((c) => ({ numero: c.numero, valor: (lado === 'antes' ? c.antes : c.despues).toString() }));
      await registrarAuditoria(tx, {
        usuario,
        accion: 'VENTA_CAMBIAR_VALOR',
        entidad: 'VENTA',
        entidadId: ventaId,
        resumen: `Cambió el valor de la venta del lote ${venta.lote.numero} de ${formatearCOP(totalAntes)} a ${formatearCOP(nuevoTotal)}: ${motivo}`,
        antes: { valorTotal: totalAntes, cuotas: paraAuditoria('antes') },
        despues: { valorTotal: nuevoTotal, cuotas: paraAuditoria('despues'), motivo },
      });
      return { guardado: true, valorAntes: totalAntes.toString(), valorDespues: nuevoTotal.toString(), cambios: presentados };
    });
  }
}
