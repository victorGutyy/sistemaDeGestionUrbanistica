import PDFDocument from 'pdfkit';
import { ajustarAlAncho } from '../common/pdf-texto.js';
import { formatearCOP, formatearFechaISO as aDiaMesAnio } from '../common/formato.util.js';
import type { ContenidoDesprendible } from './desprendible-contenido.js';

// CC-14 (RF-PER-08 y RF-PER-33): PDF de uno o varios desprendibles de pago. Cada desprendible ocupa media hoja carta/A4, así que
// una quincena completa se imprime con la mitad del papel (dos por página, con una línea de corte). Un desprendible con muchos
// conceptos ocupa una hoja entera. El PDF sale siempre de la fotografía guardada al emitir el desprendible.

export interface OpcionesPdfDesprendibles {
  /** Logos ya leídos del almacenamiento, por la ruta que guarda cada desprendible (solo PNG o JPG; pdfkit no dibuja WebP). */
  logos?: Map<string, Buffer>;
}

export const CONCEPTOS_POR_MEDIA_HOJA = 7;

// Cabe en media hoja si sus renglones (conceptos y líneas de días de la quincena) no pasan de lo que cabe: cada línea de días ocupa
// casi lo mismo que un concepto.
export const cabeEnMediaHoja = (contenido: ContenidoDesprendible) =>
  contenido.conceptos.length + (contenido.diasQuincena ? (contenido.diasQuincena.obras.length > 1 ? 2 : 1) : 0) <= CONCEPTOS_POR_MEDIA_HOJA;
const ALTO_MEDIA_HOJA = 421;
const MARGEN = 40;
const TEXTO_POR_DEFECTO = 'Declaro que recibí el pago descrito en este desprendible.';

const FORMATO_FECHA_HORA = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const colorSeguro = (color: string) => (/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#2563eb');

type Documento = InstanceType<typeof PDFDocument>;

function dibujarDesprendible(documento: Documento, contenido: ContenidoDesprendible, y0: number, logo: Buffer | undefined, conCorte: boolean) {
  const color = colorSeguro(contenido.empresa.colorPrimario);
  const ancho = documento.page.width - MARGEN * 2;
  const { empresa } = contenido;

  if (conCorte) {
    documento.save();
    documento.moveTo(MARGEN, y0 - 1).lineTo(MARGEN + ancho, y0 - 1).dash(4, { space: 3 }).lineWidth(0.6).strokeColor('#94a3b8').stroke();
    documento.restore();
  }

  // ---- Encabezado: empresa ----
  const anchoCaja = 170;
  let xTexto = MARGEN;
  if (logo) {
    try {
      documento.image(logo, MARGEN, y0 + 24, { fit: [48, 48] });
      xTexto = MARGEN + 58;
    } catch {
      // Un logo que no se pueda dibujar no debe impedir imprimir el desprendible.
    }
  }
  const anchoEmpresa = ancho - anchoCaja - (xTexto - MARGEN) - 10;
  documento.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12.5);
  documento.text(ajustarAlAncho(documento, empresa.nombreComercial, anchoEmpresa), xTexto, y0 + 26, { width: anchoEmpresa, lineBreak: false });
  documento.font('Helvetica').fontSize(8).fillColor('#475569');
  documento.text(ajustarAlAncho(documento, `${empresa.razonSocial} · NIT ${empresa.nit}`, anchoEmpresa), xTexto, y0 + 42, { width: anchoEmpresa, lineBreak: false });
  const contacto = [empresa.direccion, empresa.telefonos, empresa.correo].filter(Boolean).join(' · ');
  if (contacto) documento.text(ajustarAlAncho(documento, contacto, anchoEmpresa), xTexto, y0 + 53, { width: anchoEmpresa, lineBreak: false });

  // ---- Encabezado: número ----
  const xCaja = MARGEN + ancho - anchoCaja;
  documento.roundedRect(xCaja, y0 + 22, anchoCaja, 50, 6).lineWidth(1.2).strokeColor(color).stroke();
  documento.fillColor(color).font('Helvetica-Bold').fontSize(9).text('DESPRENDIBLE DE PAGO', xCaja, y0 + 30, { width: anchoCaja, align: 'center', lineBreak: false });
  documento.fillColor('#0f172a').fontSize(14).text(`No. ${contenido.numeroTexto}`, xCaja, y0 + 46, { width: anchoCaja, align: 'center', lineBreak: false });

  documento.moveTo(MARGEN, y0 + 82).lineTo(MARGEN + ancho, y0 + 82).strokeColor('#e2e8f0').lineWidth(1).stroke();

  // ---- Datos del trabajador y del pago ----
  const campo = (etiqueta: string, valor: string, x: number, y: number, anchoCampo: number) => {
    documento.font('Helvetica').fontSize(7).fillColor('#64748b').text(etiqueta.toUpperCase(), x, y, { width: anchoCampo, lineBreak: false });
    documento.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a');
    documento.text(ajustarAlAncho(documento, valor, anchoCampo), x, y + 9, { width: anchoCampo, lineBreak: false });
  };
  let y = y0 + 90;
  campo('Trabajador', contenido.trabajador.nombre, MARGEN, y, ancho * 0.48);
  campo('Documento', contenido.trabajador.documento, MARGEN + ancho * 0.5, y, ancho * 0.22);
  campo('Cargo', contenido.trabajador.cargo, MARGEN + ancho * 0.74, y, ancho * 0.26);
  y += 28;
  campo('Obra', contenido.obra ?? '—', MARGEN, y, ancho * 0.36);
  campo('Período', `${aDiaMesAnio(contenido.periodoInicio)} al ${aDiaMesAnio(contenido.periodoFin)}`, MARGEN + ancho * 0.38, y, ancho * 0.26);
  const medio = contenido.cuenta ? `${contenido.medioPagoEtiqueta} · ${contenido.cuenta.banco}` : contenido.medioPagoEtiqueta;
  campo('Pagado el ' + aDiaMesAnio(contenido.fechaPago), medio, MARGEN + ancho * 0.66, y, ancho * 0.34);

  // ---- Tabla de conceptos ----
  y += 36;
  const xDetalle = MARGEN + ancho * 0.27;
  const xDevengado = MARGEN + ancho * 0.62;
  const xDescuentos = MARGEN + ancho * 0.81;
  const anchoMonto = ancho * 0.19 - 6;
  documento.rect(MARGEN, y, ancho, 15).fill('#f1f5f9');
  documento.fillColor('#334155').font('Helvetica-Bold').fontSize(7.5);
  documento.text('CONCEPTO', MARGEN + 4, y + 4, { lineBreak: false });
  documento.text('DETALLE', xDetalle, y + 4, { lineBreak: false });
  documento.text('DEVENGADO', xDevengado, y + 4, { width: anchoMonto, align: 'right', lineBreak: false });
  documento.text('DESCUENTOS', xDescuentos, y + 4, { width: anchoMonto, align: 'right', lineBreak: false });
  y += 19;
  documento.font('Helvetica').fontSize(8.5).fillColor('#0f172a');
  for (const concepto of contenido.conceptos) {
    documento.fillColor('#0f172a').font('Helvetica');
    documento.text(ajustarAlAncho(documento, concepto.etiqueta, ancho * 0.27 - 8), MARGEN + 4, y, { width: ancho * 0.27 - 8, lineBreak: false });
    documento.fillColor('#475569').fontSize(8);
    documento.text(ajustarAlAncho(documento, concepto.detalle ?? '', ancho * 0.35 - 8), xDetalle, y, { width: ancho * 0.35 - 8, lineBreak: false });
    documento.fillColor('#0f172a').fontSize(8.5);
    documento.text(formatearCOP(concepto.valor), concepto.tipo === 'suma' ? xDevengado : xDescuentos, y, { width: anchoMonto, align: 'right', lineBreak: false });
    y += 13;
  }
  documento.moveTo(MARGEN, y + 1).lineTo(MARGEN + ancho, y + 1).strokeColor('#cbd5e1').lineWidth(0.6).stroke();
  y += 5;
  documento.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a');
  documento.text('Totales', MARGEN + 4, y, { lineBreak: false });
  documento.text(formatearCOP(contenido.totalDevengado), xDevengado, y, { width: anchoMonto, align: 'right', lineBreak: false });
  documento.text(contenido.totalDescuentos === '0' ? '—' : formatearCOP(contenido.totalDescuentos), xDescuentos, y, { width: anchoMonto, align: 'right', lineBreak: false });

  // ---- Total de días de la quincena en todas las obras (RF-PER-33) ----
  y += 15;
  if (contenido.diasQuincena) {
    const { total, obras } = contenido.diasQuincena;
    documento.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a');
    documento.text(`Total de días laborados en la quincena (todas las obras): ${total.replace('.', ',')}`, MARGEN + 4, y, { width: ancho - 8, lineBreak: false });
    y += 11;
    if (obras.length > 1) {
      documento.font('Helvetica').fontSize(7.5).fillColor('#475569');
      const desglose = obras.map((o) => `${o.obra}: ${o.dias.replace('.', ',')}`).join(' · ');
      documento.text(ajustarAlAncho(documento, desglose, ancho - 8), MARGEN + 4, y, { width: ancho - 8, lineBreak: false });
      y += 11;
    }
    y += 2;
  }

  // ---- Neto pagado ----
  y += 3;
  documento.roundedRect(MARGEN, y, ancho, 36, 6).fillAndStroke('#f8fafc', '#cbd5e1');
  documento.fillColor('#64748b').font('Helvetica').fontSize(7).text('NETO PAGADO', MARGEN + 10, y + 6, { lineBreak: false });
  documento.fillColor('#0f172a').font('Helvetica-Bold').fontSize(16).text(formatearCOP(contenido.valorPagado), MARGEN + 10, y + 15, { lineBreak: false });
  documento.font('Helvetica').fontSize(7.5).fillColor('#334155');
  documento.text(contenido.valorEnLetras, MARGEN + ancho * 0.42, y + 8, { width: ancho * 0.58 - 12, height: 22, ellipsis: true });
  y += 42;

  if (contenido.observaciones) {
    documento.font('Helvetica-Oblique').fontSize(7.5).fillColor('#475569');
    documento.text(`Observaciones: ${contenido.observaciones}`, MARGEN, y, { width: ancho, height: 10, ellipsis: true });
    y += 11;
  }

  // ---- Texto de recibido y firma ----
  documento.font('Helvetica').fontSize(7.5).fillColor('#475569');
  documento.text(empresa.textoLegal?.trim() || TEXTO_POR_DEFECTO, MARGEN, y + 2, { width: ancho, height: 30, ellipsis: true });
  const ySobre = Math.max(y + 46, y0 + 386);
  documento.moveTo(MARGEN, ySobre).lineTo(MARGEN + 210, ySobre).strokeColor('#94a3b8').lineWidth(0.8).stroke();
  documento.moveTo(MARGEN + 235, ySobre).lineTo(MARGEN + 355, ySobre).strokeColor('#94a3b8').lineWidth(0.8).stroke();
  documento.moveTo(MARGEN + 380, ySobre).lineTo(MARGEN + ancho, ySobre).strokeColor('#94a3b8').lineWidth(0.8).stroke();
  documento.font('Helvetica').fontSize(7).fillColor('#64748b');
  documento.text('Firma del trabajador', MARGEN, ySobre + 3, { lineBreak: false });
  documento.text('C.C. No.', MARGEN + 235, ySobre + 3, { lineBreak: false });
  documento.text('Fecha en que recibe', MARGEN + 380, ySobre + 3, { lineBreak: false });
  documento.fontSize(6.5).fillColor('#94a3b8');
  documento.text(`Emitido el ${FORMATO_FECHA_HORA.format(new Date(contenido.fechaEmision))}`, MARGEN, ySobre + 13, { width: ancho, align: 'right', lineBreak: false });
}

export function generarPdfDesprendibles(contenidos: ContenidoDesprendible[], opciones: OpcionesPdfDesprendibles = {}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const titulo = contenidos.length === 1 ? `Desprendible de pago ${contenidos[0].numeroTexto}` : `Desprendibles de pago (${contenidos.length})`;
    const documento = new PDFDocument({ size: 'A4', margin: 0, info: { Title: titulo } });
    const trozos: Buffer[] = [];
    documento.on('data', (trozo: Buffer) => trozos.push(trozo));
    documento.on('end', () => resolve(Buffer.concat(trozos)));
    documento.on('error', reject);

    // La hoja nueva ya existe al crear el documento; cada desprendible va arriba, abajo o (si es largo) ocupa la hoja entera.
    let hoja: 'vacia' | 'arriba' | 'llena' = 'vacia';
    for (const contenido of contenidos) {
      const logo = contenido.empresa.logoRuta ? opciones.logos?.get(contenido.empresa.logoRuta) : undefined;
      if (!cabeEnMediaHoja(contenido)) {
        if (hoja !== 'vacia') documento.addPage();
        dibujarDesprendible(documento, contenido, 0, logo, false);
        hoja = 'llena';
      } else if (hoja === 'arriba') {
        dibujarDesprendible(documento, contenido, ALTO_MEDIA_HOJA, logo, true);
        hoja = 'llena';
      } else {
        if (hoja === 'llena') documento.addPage();
        dibujarDesprendible(documento, contenido, 0, logo, false);
        hoja = 'arriba';
      }
    }
    if (contenidos.length === 0) documento.text('Sin desprendibles', MARGEN, MARGEN);
    documento.end();
  });
}
