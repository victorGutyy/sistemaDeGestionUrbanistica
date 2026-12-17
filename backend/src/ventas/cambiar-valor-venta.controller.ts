import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUsuario } from '../auth/current-usuario.decorator.js';
import { PERMISOS } from '../auth/permisos.js';
import { Permiso } from '../auth/roles.decorator.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { CambiarValorVentaService } from './cambiar-valor-venta.service.js';
import { CambiarValorVentaDto } from './dto/cambiar-valor-venta.dto.js';

// Cambiar el valor total de una venta ya registrada (CC-15). Con soloVistaPrevia no guarda nada.
@Controller('ventas')
export class CambiarValorVentaController {
  constructor(private readonly cambiarValor: CambiarValorVentaService) {}

  @Permiso(PERMISOS.VENTAS_CAMBIAR_VALOR)
  @Post(':id/cambiar-valor')
  cambiar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CambiarValorVentaDto, @CurrentUsuario() usuario: UsuarioAutenticado) {
    return this.cambiarValor.cambiar(id, dto, usuario);
  }
}
