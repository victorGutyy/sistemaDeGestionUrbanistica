import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { empresaParaRecibo, type EmpresaRecibo } from '../abonos/recibo-contenido.js';
import { registrarAuditoria } from '../auditoria/auditoria.js';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado.js';
import { detectarTipoDocumento } from '../common/tipo-archivo.js';
import { formatearCOP } from '../common/formato.util.js';
import { formatearNumeroRecibo, PREFIJO_DESPRENDIBLE_NOMINA, SERIE_DESPRENDIBLE_NOMINA, siguienteConsecutivo } from '../consecutivos/consecutivo.js';
import { ConfiguracionService } from '../configuracion/configuracion.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { calcularDiasQuincena, pagosDeLaQuincena } from './dias-quincena.js';
import { construirContenidoDesprendible, type ContenidoDesprendible } from './desprendible-contenido.js';
import { generarPdfDesprendibles } from './generar-pdf-desprendibles.js';

// Tope de desprendibles por operación: una quincena de una obra grande cabe de sobra y un error de la pantalla no pide miles.
export const MAXIMO_DESPRENDIBLES_POR_OPERACION = 200;

export interface DesprendibleEmitido {
  id: string;
  pagoId: string;
  numeroTexto: string;
  /** true si se emitió ahora; false si el pago ya tenía su desprendible vigente. */
  nuevo: boolean;
}

type Tx = Prisma.TransactionClient;

// El cuerpo de la emisión, dentro de la transacción de quien la llama (el servicio, o una prueba que luego la revierte).
export async function emitirDesprendiblesEnTx(tx: Tx, ids: string[], empresa: EmpresaRecibo, usuario: UsuarioAutenticado): Promise<DesprendibleEmitido[]> {
  const pagos = await tx.pagoNomina.findMany({
    where: { id: { in: ids } },
    include: { trabajador: true, proyecto: { select: { nombre: true } }, novedades: { orderBy: { createdAt: 'asc' } }, cuenta: true },
  });
  if (pagos.length !== ids.length) {
    const encontrados = new Set(pagos.map((p) => p.id));
    throw new NotFoundException(`No existe el pago de nómina ${ids.find((id) => !encontrados.has(id))}`);
  }
  const vigentes = await tx.desprendibleNomina.findMany({ where: { pagoId: { in: ids }, anuladoEn: null } });
  const vigentePorPago = new Map(vigentes.map((d) => [d.pagoId, d]));

  // Se numeran en orden alfabético por trabajador: la pila impresa queda en un orden fácil de repartir.
  const ordenados = [...pagos].sort((a, b) => a.trabajador.nombre.localeCompare(b.trabajador.nombre, 'es'));
  const resultado = new Map<string, DesprendibleEmitido>();
  for (const pago of ordenados) {
    const existente = vigentePorPago.get(pago.id);
    if (existente) {
      resultado.set(pago.id, { id: existente.id, pagoId: pago.id, numeroTexto: existente.numeroTexto, nuevo: false });
      continue;
    }
    // RF-PER-33: los días del trabajador en la quincena, en TODAS las obras (los pagos que se cruzan con el período de este).
    const cruzados = pago.dias
      ? await tx.pagoNomina.findMany({
          where: { trabajadorId: pago.trabajadorId, dias: { not: null }, periodoInicio: { lte: pago.periodoFin }, periodoFin: { gte: pago.periodoInicio } },
          select: { trabajadorId: true, periodoInicio: true, periodoFin: true, dias: true, proyecto: { select: { nombre: true } } },
        })
      : [];
    const diasQuincena = calcularDiasQuincena(pagosDeLaQuincena(pago, cruzados));
    const numero = await siguienteConsecutivo(tx, SERIE_DESPRENDIBLE_NOMINA);
    const numeroTexto = formatearNumeroRecibo(PREFIJO_DESPRENDIBLE_NOMINA, numero);
    const contenido = construirContenidoDesprendible({
      numeroTexto,
      fechaEmision: new Date(),
      empresa,
      trabajador: { nombre: pago.trabajador.nombre, documento: pago.trabajador.documento, cargo: pago.trabajador.cargo },
      obra: pago.proyecto?.nombre ?? null,
      periodoInicio: pago.periodoInicio,
      periodoFin: pago.periodoFin,
      fechaPago: pago.fechaPago,
      medioPago: pago.medioPago,
      cuenta: pago.cuenta ? { banco: pago.cuenta.banco, alias: pago.cuenta.alias } : null,
      dias: pago.dias,
      valorDia: pago.valorDia,
      salarioBase: pago.salarioBase,
      horasExtra: pago.horasExtra,
      valorHoraExtra: pago.valorHoraExtra,
      valorHorasExtra: pago.valorHorasExtra,
      novedades: pago.novedades.map((n) => ({ tipo: n.tipo, valor: n.valor, descripcion: n.descripcion })),
      diasQuincena,
      valorPagado: pago.valorPagado,
      observaciones: pago.observaciones,
    });
    const creado = await tx.desprendibleNomina.create({
      data: { serie: SERIE_DESPRENDIBLE_NOMINA, numero, numeroTexto, pagoId: pago.id, contenido: contenido as unknown as Prisma.InputJsonValue, emitidoPorId: usuario.id },
    });
    await registrarAuditoria(tx, {
      usuario,
      accion: 'NOMINA_DESPRENDIBLE_EMITIR',
      entidad: 'NOMINA',
      entidadId: pago.id,
      resumen: `Emitió el desprendible ${numeroTexto} de ${pago.trabajador.nombre} por ${formatearCOP(pago.valorPagado)}`,
      despues: { numeroTexto, valorPagado: pago.valorPagado, periodoInicio: contenido.periodoInicio, periodoFin: contenido.periodoFin },
    });
    resultado.set(pago.id, { id: creado.id, pagoId: pago.id, numeroTexto, nuevo: true });
  }
  // Se responde en el orden en que llegaron los pagos.
  return ids.map((id) => resultado.get(id) as DesprendibleEmitido);
}

// CC-14 (RF-PER-08 y RF-PER-33): desprendibles de pago de nómina. Emitir es idempotente: un pago con desprendible vigente
// devuelve el mismo (mismo número y mismo contenido); solo un pago sin desprendible, o con el anterior anulado por una
// corrección, recibe un número nuevo.
@Injectable()
export class DesprendiblesNominaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configuracion: ConfiguracionService,
    private readonly storage: StorageService,
  ) {}

  async emitir(pagoIds: string[], usuario: UsuarioAutenticado): Promise<DesprendibleEmitido[]> {
    const ids = [...new Set(pagoIds)];
    if (ids.length === 0) throw new BadRequestException('Indica al menos un pago');
    if (ids.length > MAXIMO_DESPRENDIBLES_POR_OPERACION) {
      throw new BadRequestException(`Se pueden emitir hasta ${MAXIMO_DESPRENDIBLES_POR_OPERACION} desprendibles a la vez`);
    }

    // La empresa tal como está HOY queda congelada en cada desprendible nuevo (con el texto de recibido propio del desprendible).
    const empresaConfig = await this.configuracion.obtenerEmpresa();
    const empresa = { ...empresaParaRecibo(empresaConfig), textoLegal: empresaConfig.textoLegalDesprendible };

    try {
      return await this.prisma.$transaction(async (tx) => {
        return emitirDesprendiblesEnTx(tx, ids, empresa, usuario);
      });
    } catch (error) {
      // Dos personas emitiendo el mismo pago a la vez: la base solo deja un desprendible vigente por pago.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Otra persona está emitiendo ese desprendible en este momento. Vuelve a intentarlo');
      }
      throw error;
    }
  }

  // El PDF de uno o varios desprendibles ya emitidos, en el orden pedido. Solo los vigentes se imprimen: uno reemplazado por
  // una corrección ya no corresponde a lo pagado.
  async generarPdf(ids: string[]): Promise<{ buffer: Buffer; nombreArchivo: string }> {
    const unicos = [...new Set(ids)];
    if (unicos.length === 0) throw new BadRequestException('Indica al menos un desprendible');
    if (unicos.length > MAXIMO_DESPRENDIBLES_POR_OPERACION) {
      throw new BadRequestException(`Se pueden imprimir hasta ${MAXIMO_DESPRENDIBLES_POR_OPERACION} desprendibles a la vez`);
    }
    const filas = await this.prisma.desprendibleNomina.findMany({ where: { id: { in: unicos } } });
    if (filas.length !== unicos.length) throw new NotFoundException('Alguno de los desprendibles no existe');
    const reemplazado = filas.find((f) => f.anuladoEn !== null);
    if (reemplazado) {
      throw new ConflictException(`El desprendible ${reemplazado.numeroTexto} fue reemplazado porque el pago se corrigió. Imprime el vigente`);
    }
    const porId = new Map(filas.map((f) => [f.id, f]));
    const contenidos = unicos.map((id) => (porId.get(id) as (typeof filas)[number]).contenido as unknown as ContenidoDesprendible);

    const logos = new Map<string, Buffer>();
    for (const ruta of new Set(contenidos.map((c) => c.empresa.logoRuta).filter((r): r is string => Boolean(r)))) {
      try {
        const buffer = await this.storage.leer(ruta);
        const tipo = detectarTipoDocumento(buffer);
        if (tipo === 'png' || tipo === 'jpg') logos.set(ruta, buffer);
      } catch {
        // Un logo que no se pueda leer no debe impedir imprimir el desprendible.
      }
    }
    const buffer = await generarPdfDesprendibles(contenidos, { logos });
    const nombreArchivo = contenidos.length === 1 ? `desprendible-${contenidos[0].numeroTexto}.pdf` : `desprendibles-${contenidos.length}.pdf`;
    return { buffer, nombreArchivo };
  }
}
