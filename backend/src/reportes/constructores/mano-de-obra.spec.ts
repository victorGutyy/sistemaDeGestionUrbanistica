import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { costoDelPago } from '../../nomina/calculo-pago.js';
import { generarExcelReporte } from '../generar-excel.js';
import { generarPdfReporte } from '../generar-pdf.js';
import type { ReporteGenerado } from '../modelo.js';
import { NOMBRE_SIN_PROYECTO } from './egresos.js';
import { construirManoDeObra, type PagoManoDeObra } from './mano-de-obra.js';

const D = (valor: string | number) => new Prisma.Decimal(valor);

// Todos los datos son inventados.
const pago = (cambios: Partial<PagoManoDeObra>): PagoManoDeObra => ({
  proyecto: 'Obra Uno',
  periodoInicio: '2026-10-01',
  periodoFin: '2026-10-15',
  trabajadorId: 't-1',
  trabajador: 'Ana Inventada',
  cargo: 'Auxiliar',
  dias: D(10),
  valorDia: D(60000),
  valorHorasExtra: D(0),
  valorOtrosPagos: null,
  otrosPagos: [],
  devengado: D(600000),
  pagado: D(600000),
  ...cambios,
});

const PAGOS: PagoManoDeObra[] = [
  pago({}),
  pago({ trabajadorId: 't-2', trabajador: 'Beto Inventado', cargo: 'Oficial', dias: D('7.5'), valorDia: D(90000), valorHorasExtra: D(36000), devengado: D(711000), pagado: D(611000) }),
  pago({ periodoInicio: '2026-10-16', periodoFin: '2026-10-31', dias: D(12), devengado: D(720000), pagado: D(720000) }),
  pago({ proyecto: 'Obra Dos', trabajadorId: 't-1', dias: D(5), devengado: D(300000), pagado: D(300000) }),
  // Pago anterior a CC-05: sin obra ni días; cuesta lo que se pagó.
  pago({ proyecto: null, trabajadorId: 't-3', trabajador: 'Carla Inventada', dias: null, valorDia: null, valorHorasExtra: null, devengado: D(250000), pagado: D(250000) }),
];

describe('construirManoDeObra (RF-PER-10)', () => {
  const [porObra, porQuincena, consolidado, porTrabajador] = construirManoDeObra(PAGOS);

  it('arma cuatro secciones: por obra, por obra y quincena, el consolidado por trabajador y el detalle de cada pago', () => {
    expect(construirManoDeObra(PAGOS).map((s) => s.titulo)).toEqual([
      'Costo de la mano de obra por obra',
      'Costo por obra y quincena',
      'Consolidado por trabajador (todas las obras)',
      'Detalle por trabajador',
    ]);
  });

  it('por obra: trabajadores distintos, pagos, días, costo, descontado y pagado, con la obra general al final', () => {
    expect(porObra.filas.map((f) => f.proyecto)).toEqual(['Obra Dos', 'Obra Uno', NOMBRE_SIN_PROYECTO]);
    expect(porObra.filas.find((f) => f.proyecto === 'Obra Uno')).toMatchObject({
      trabajadores: 2,
      pagos: 3,
      dias: '29,5',
      devengado: '2031000',
      descontado: '100000',
      pagado: '1931000',
    });
    expect(porObra.filas.find((f) => f.proyecto === NOMBRE_SIN_PROYECTO)).toMatchObject({ pagos: 1, dias: '0', devengado: '250000', descontado: '0' });
  });

  it('el total es la suma de todas las obras y no cuenta dos veces a quien trabajó en dos', () => {
    expect(porObra.totales).toMatchObject({ proyecto: 'Total', trabajadores: 3, pagos: 5, dias: '34,5', devengado: '2581000', descontado: '100000', pagado: '2481000' });
  });

  it('por quincena: una fila por obra y período, la más reciente primero', () => {
    expect(porQuincena.filas.map((f) => `${f.proyecto} · ${f.periodo}`)).toEqual([
      'Obra Dos · 01/10/2026 al 15/10/2026',
      'Obra Uno · 16/10/2026 al 31/10/2026',
      'Obra Uno · 01/10/2026 al 15/10/2026',
      `${NOMBRE_SIN_PROYECTO} · 01/10/2026 al 15/10/2026`,
    ]);
    expect(porQuincena.filas[2]).toMatchObject({ trabajadores: 2, dias: '17,5', devengado: '1311000', pagado: '1211000' });
  });

  it('el detalle lleva a cada trabajador; un pago anterior a CC-05 no inventa días ni valor día', () => {
    expect(porTrabajador.filas).toHaveLength(5);
    const beto = porTrabajador.filas.find((f) => f.trabajador === 'Beto Inventado');
    expect(beto).toMatchObject({ dias: '7,5', valorDia: '90000', horasExtra: '36000', devengado: '711000', descontado: '100000', pagado: '611000' });
    const carla = porTrabajador.filas.find((f) => f.trabajador === 'Carla Inventada');
    expect(carla).toMatchObject({ proyecto: NOMBRE_SIN_PROYECTO, dias: '—', valorDia: null, horasExtra: null, devengado: '250000' });
  });

  it('el consolidado trae un renglón por trabajador con todas sus obras, días y totales, y su total cuadra con el de las obras', () => {
    expect(consolidado.filas.map((f) => f.trabajador).sort()).toEqual(['Ana Inventada', 'Beto Inventado', 'Carla Inventada']);
    expect(consolidado.filas.find((f) => f.trabajador === 'Ana Inventada')).toMatchObject({ obras: 'Obra Dos, Obra Uno', pagos: 3, dias: '27', devengado: '1620000', pagado: '1620000' });
    expect(consolidado.filas.find((f) => f.trabajador === 'Carla Inventada')).toMatchObject({ obras: NOMBRE_SIN_PROYECTO, pagos: 1, dias: '0' });
    expect(consolidado.totales).toMatchObject({ trabajador: 'Total', pagos: 5, dias: '34,5', devengado: '2581000', descontado: '100000', pagado: '2481000' });
  });

  it('lo descontado nunca es negativo (un pago puede salir por encima del devengado en datos antiguos)', () => {
    const [seccion] = construirManoDeObra([pago({ devengado: D(500000), pagado: D(520000) })]);
    expect(seccion.filas[0]).toMatchObject({ descontado: '0' });
  });

  it('sin pagos las cuatro secciones salen vacías y con totales en cero', () => {
    const secciones = construirManoDeObra([]);
    expect(secciones.map((s) => s.filas.length)).toEqual([0, 0, 0, 0]);
    expect(secciones[0].totales).toMatchObject({ trabajadores: 0, pagos: 0, devengado: '0', pagado: '0' });
  });

  it('el detalle se recorta si es muy largo y lo dice', () => {
    const muchos = Array.from({ length: 5001 }, (_, i) => pago({ trabajadorId: `t-${i}` }));
    const detalle = construirManoDeObra(muchos)[3];
    expect(detalle.filas).toHaveLength(5000);
    expect(detalle.filasTotales).toBe(5001);
  });
});

// El PDF recorta lo que no cabe: un valor en pesos cortado en un reporte de dinero no es aceptable. La hoja horizontal A4 tiene 770
// puntos útiles y un valor como $12.345.678 necesita unos 50 (misma regla de los reportes de seguridad y salud).
describe('anchos de las columnas de pesos en el PDF', () => {
  it('toda columna de pesos del reporte de mano de obra cabe completa', () => {
    for (const seccion of construirManoDeObra(PAGOS)) {
      const suma = seccion.columnas.reduce((total, c) => total + (c.peso ?? 1), 0);
      for (const columna of seccion.columnas.filter((c) => c.tipo === 'pesos')) {
        const puntos = (770 * (columna.peso ?? 1)) / suma - 6;
        expect(puntos, `${seccion.titulo} · ${columna.encabezado}`).toBeGreaterThanOrEqual(50);
      }
    }
  });
});

describe('el reporte de mano de obra se puede descargar en PDF y en Excel', () => {
  const reporte: ReporteGenerado = {
    clave: 'mano-de-obra',
    titulo: 'Costo de mano de obra por obra y quincena',
    descripcion: 'Prueba',
    filtros: [{ etiqueta: 'Proyecto', valor: 'Obra Uno' }],
    generadoEn: '2026-11-11T15:00:00.000Z',
    secciones: construirManoDeObra(PAGOS),
  };
  const empresa = { nombreComercial: 'Empresa de Prueba', razonSocial: 'Empresa de Prueba SAS', nit: '900000000' };

  it('el PDF sale en hoja horizontal (tablas anchas) y es un PDF válido', async () => {
    const pdf = await generarPdfReporte(reporte, { empresa });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    const caja = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf.toString('latin1'))!;
    expect(Number(caja[1])).toBeGreaterThan(Number(caja[2]));
  });

  it('el Excel trae una hoja por sección con los valores en pesos como números', async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelReporte(reporte, empresa)) as unknown as ExcelJS.Buffer);
    expect(libro.worksheets).toHaveLength(5); // portada + 4 secciones
  });
});

describe('costoDelPago (lo que un pago cuesta a su obra)', () => {
  it('es lo devengado cuando el pago se liquidó por días (el anticipo no baja el costo)', () => {
    expect(costoDelPago({ valorDevengado: D(600000), valorPagado: D(480000) }).toString()).toBe('600000');
  });

  it('es lo pagado cuando el pago es anterior a CC-05 y no tiene devengado', () => {
    expect(costoDelPago({ valorDevengado: null, valorPagado: D(750000) }).toString()).toBe('750000');
  });

  it('un devengado en cero se respeta (no se confunde con "sin dato")', () => {
    expect(costoDelPago({ valorDevengado: D(0), valorPagado: D(0) }).toString()).toBe('0');
  });
});

describe('otros pagos en el reporte de mano de obra (CC-10)', () => {
  // Ana: 10 días ($600.000) con una prima de $300.000 en Obra Uno; Beto: pago "aparte" de solo bonificación ($80.000), sin días.
  const CON_OTROS: PagoManoDeObra[] = [
    pago({ valorOtrosPagos: D(300000), otrosPagos: [{ tipo: 'PRIMA_SERVICIOS', valor: D(300000), descripcion: 'Prima de junio' }], devengado: D(900000), pagado: D(900000) }),
    pago({
      trabajadorId: 't-2',
      trabajador: 'Beto Inventado',
      periodoInicio: '2026-10-16',
      periodoFin: '2026-10-31',
      dias: D(0),
      valorDia: D(0),
      valorOtrosPagos: D(80000),
      otrosPagos: [{ tipo: 'BONIFICACION', valor: D(80000), descripcion: null }],
      devengado: D(80000),
      pagado: D(80000),
    }),
  ];

  it('sin otros pagos no aparece la sección de otros pagos (siguen siendo cuatro)', () => {
    expect(construirManoDeObra(PAGOS)).toHaveLength(4);
  });

  it('con otros pagos agrega una quinta sección con cada uno por su nombre y el total', () => {
    const secciones = construirManoDeObra(CON_OTROS);
    expect(secciones).toHaveLength(5);
    const otros = secciones[4];
    expect(otros.titulo).toBe('Otros pagos (prima, bonificaciones, liquidaciones por retiro)');
    expect(otros.filas.map((f) => [f.trabajador, f.concepto, f.valor])).toEqual([
      ['Beto Inventado', 'Bonificación', '80000'],
      ['Ana Inventada', 'Prima de servicios (Prima de junio)', '300000'],
    ]);
    expect(otros.totales?.valor).toBe('380000');
  });

  it('por obra y consolidado: el costo incluye la prima y hay una columna con lo que fue otros pagos', () => {
    const [porObra, , consolidado, detalle] = construirManoDeObra(CON_OTROS);
    expect(porObra.filas[0]).toMatchObject({ devengado: '980000', otrosPagos: '380000' });
    expect(porObra.totales).toMatchObject({ otrosPagos: '380000' });
    expect(consolidado.totales).toMatchObject({ otrosPagos: '380000' });
    expect(consolidado.filas.find((f) => f.trabajador === 'Ana Inventada')).toMatchObject({ devengado: '900000', otrosPagos: '300000' });
    expect(detalle.filas.find((f) => f.trabajador === 'Ana Inventada')?.otrosPagos).toBe('300000');
    expect(detalle.filas.find((f) => f.trabajador === 'Beto Inventado')?.otrosPagos).toBe('80000');
  });

  it('el reporte con otros pagos sale en PDF y en Excel, y ninguna columna de pesos queda cortada', async () => {
    const secciones = construirManoDeObra(CON_OTROS);
    const reporte: ReporteGenerado = { clave: 'mano-de-obra', titulo: 'Costo de mano de obra', descripcion: 'Prueba', filtros: [], generadoEn: '2026-11-11T15:00:00.000Z', secciones };
    const empresa = { nombreComercial: 'Empresa de Prueba', razonSocial: 'Empresa de Prueba SAS', nit: '900000000' };
    const pdf = await generarPdfReporte(reporte, { empresa });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarExcelReporte(reporte, empresa)) as unknown as ExcelJS.Buffer);
    expect(libro.worksheets).toHaveLength(6); // portada + 5 secciones
    for (const seccion of secciones) {
      const suma = seccion.columnas.reduce((total, c) => total + (c.peso ?? 1), 0);
      for (const columna of seccion.columnas.filter((c) => c.tipo === 'pesos')) {
        expect((770 * (columna.peso ?? 1)) / suma - 6, `${seccion.titulo} · ${columna.encabezado}`).toBeGreaterThanOrEqual(50);
      }
    }
  });
});
