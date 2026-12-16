import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { construirContenidoDesprendible, type ContenidoDesprendible } from './desprendible-contenido.js';
import { CONCEPTOS_POR_MEDIA_HOJA, generarPdfDesprendibles } from './generar-pdf-desprendibles.js';

const D = (v: string) => new Prisma.Decimal(v);

function contenido(numero: number, conceptosExtra = 0): ContenidoDesprendible {
  const novedades = Array.from({ length: conceptosExtra }, (_, i) => ({ tipo: 'DESCUENTO' as const, valor: D('1000'), descripcion: `Descuento ${i + 1}` }));
  return construirContenidoDesprendible({
    numeroTexto: `N-${String(numero).padStart(6, '0')}`,
    fechaEmision: new Date('2031-03-15T15:00:00Z'),
    empresa: { nombreComercial: 'Empresa de prueba', razonSocial: 'Empresa de prueba SAS', nit: '900000000', direccion: 'Calle 1 # 2-3', telefonos: '3000000000', correo: 'contacto@ejemplo.test', logoRuta: null, colorPrimario: '#2563eb', textoLegal: 'Recibí a satisfacción el valor descrito.' },
    trabajador: { nombre: `Trabajador de prueba con un nombre bastante largo número ${numero}`, documento: `100000000${numero}`, cargo: 'Oficial de construcción' },
    obra: 'Obra de prueba',
    periodoInicio: new Date(2031, 2, 1),
    periodoFin: new Date(2031, 2, 15),
    fechaPago: new Date(2031, 2, 15),
    medioPago: 'TRANSFERENCIA',
    cuenta: { banco: 'Banco de prueba', alias: 'Ahorros' },
    dias: D('15'),
    valorDia: D('60000'),
    salarioBase: D('900000'),
    horasExtra: null,
    valorHoraExtra: null,
    valorHorasExtra: null,
    novedades,
    valorPagado: D('900000').minus(D('1000').mul(conceptosExtra)),
    observaciones: 'Quincena de prueba',
  });
}

// pdfkit escribe un objeto "/Type /Page" por hoja y uno "/Type /Pages" para el árbol.
const contarHojas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page(?!s)/g) ?? []).length;

describe('generarPdfDesprendibles (CC-14, RF-PER-08)', () => {
  it('un desprendible es un PDF válido de una hoja', async () => {
    const pdf = await generarPdfDesprendibles([contenido(1)]);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(contarHojas(pdf)).toBe(1);
  });

  it('van dos por hoja: 3 desprendibles ocupan 2 hojas y 4 también', async () => {
    expect(contarHojas(await generarPdfDesprendibles([1, 2, 3].map((n) => contenido(n))))).toBe(2);
    expect(contarHojas(await generarPdfDesprendibles([1, 2, 3, 4].map((n) => contenido(n))))).toBe(2);
  });

  it('un desprendible con muchos conceptos ocupa una hoja entera y no se mezcla con el siguiente', async () => {
    const largo = contenido(1, CONCEPTOS_POR_MEDIA_HOJA + 3);
    expect(largo.conceptos.length).toBeGreaterThan(CONCEPTOS_POR_MEDIA_HOJA);
    // largo (1 hoja) + normal (hoja nueva, arriba) + normal (abajo de esa hoja) = 2 hojas.
    expect(contarHojas(await generarPdfDesprendibles([largo, contenido(2), contenido(3)]))).toBe(2);
  });

  it('sin desprendibles igual produce un PDF válido', async () => {
    expect((await generarPdfDesprendibles([])).subarray(0, 5).toString()).toBe('%PDF-');
  });
});
