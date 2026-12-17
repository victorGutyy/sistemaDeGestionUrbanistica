// Prepara la base de DEMOSTRACIÓN con los datos que necesitan las figuras nuevas del manual v1.4 (nómina por obra, desprendibles,
// retiro, afiliaciones, documentos y capacitaciones externas). Todo es inventado y va por la API, como lo haría una persona.
//
// Antes: en backend/ -> npm run demo:preparar -- --reiniciar, luego npm run demo:api (puerto 3001). Después, desde la raíz:
//   node docs/manual/herramientas/preparar-demo-v14.mjs
// Escribe docs/manual/capturas/datos-v14.json con los ids que usa capturar-manual.mjs. Las fechas se calculan respecto a hoy.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const API = 'http://localhost:3001';
const RAIZ = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/');
const lineas = readFileSync(RAIZ + 'backend/.demo/demo/credenciales.txt', 'utf8').split('\n');
const l = lineas.find((x) => x.startsWith('Gerente:'));
const [, correo, clave] = l.match(/(\S+@\S+)\s+(\S+)\s*$/);
const login = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: correo, password: clave }) })).json();
const H = { authorization: 'Bearer ' + login.accessToken, 'content-type': 'application/json' };

async function api(ruta, metodo = 'GET', cuerpo) {
  const r = await fetch(API + ruta, { method: metodo, headers: H, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  const d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(`${metodo} ${ruta} → ${r.status} ${t.slice(0, 300)}`);
  return d;
}
// Sube un archivo (una imagen mínima inventada) como multipart.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function subir(ruta, campos) {
  const f = new FormData();
  f.append('documento', new Blob([PNG], { type: 'image/png' }), 'soporte-demo.png');
  for (const [k, v] of Object.entries(campos)) f.append(k, v);
  const r = await fetch(API + ruta, { method: 'POST', headers: { authorization: H.authorization }, body: f });
  const t = await r.text();
  if (!r.ok) throw new Error(`POST ${ruta} → ${r.status} ${t.slice(0, 300)}`);
  return JSON.parse(t);
}

const iso = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
const hoy = new Date();
// La quincena anterior: si hoy es del 1 al 15, la que va del 16 al fin del mes pasado; si no, la del 1 al 15 de este mes.
const q = hoy.getDate() <= 15
  ? { ini: new Date(hoy.getFullYear(), hoy.getMonth() - 1, 16), fin: new Date(hoy.getFullYear(), hoy.getMonth(), 0) }
  : { ini: new Date(hoy.getFullYear(), hoy.getMonth(), 1), fin: new Date(hoy.getFullYear(), hoy.getMonth(), 15) };
// La fecha de pago es hoy: los días anteriores pueden estar en un cierre de caja ya cerrado.
const quincena = { periodoInicio: iso(q.ini), periodoFin: iso(q.fin), fechaPago: iso(hoy) };
const hace = (dias) => iso(new Date(hoy.getTime() - dias * 86400000));

const proyectos = await api('/proyectos');
const obra = (n) => proyectos.find((p) => p.nombre.includes(n)).id;
const remodelacion = obra('Remodelación');
const floresta = obra('La Floresta');

// ---- Cargos y valor día
const cargos = {};
const existentes = await api('/nomina/cargos');
for (const [nombre, valorDia] of [['Maestro de obra', '95000'], ['Oficial', '78000'], ['Ayudante', '62000']]) {
  cargos[nombre] = (existentes.find((c) => c.nombre === nombre) ?? (await api('/nomina/cargos', 'POST', { nombre, valorDia }))).id;
}
const trabajadores = await api('/trabajadores');
const porDoc = (d) => trabajadores.find((t) => t.documento === d);
const asignar = { 1000000500: ['Maestro de obra', '95000'], 1000000501: ['Oficial', '78000'], 1000000502: ['Ayudante', '62000'], 1000000503: ['Oficial', '78000'], 1000000504: ['Ayudante', '62000'], 1000000505: ['Oficial', '78000'] };
for (const [doc, [cargo, valorDia]] of Object.entries(asignar)) {
  const t = porDoc(doc);
  // El maestro conserva el cargo «Maestro de obra» que busca el capítulo de SST (se identifica por cargo).
  await api(`/trabajadores/${t.id}`, 'PATCH', { cargoNominaId: cargos[cargo], valorDia, ...(doc === '1000000500' ? { cargo: 'Maestro de obra' } : {}) });
}

// ---- Quincena anterior a la anterior... la inmediatamente previa a `q`: sirve para "Copiar la quincena anterior" y deja a Juan con más
// días de los que tiene el período (19,5 en una de 15) para mostrar la alerta del consolidado.
const dia = new Date(q.ini.getTime() - 86400000); // último día de la quincena previa
const qa = dia.getDate() === 15
  ? { ini: new Date(dia.getFullYear(), dia.getMonth(), 1), fin: dia }
  : { ini: new Date(dia.getFullYear(), dia.getMonth(), 16), fin: dia };
const quincenaAnterior = { periodoInicio: iso(qa.ini), periodoFin: iso(qa.fin), fechaPago: iso(hoy) };
const juan0 = porDoc('1000000501'), maria0 = porDoc('1000000500'), jorge0 = porDoc('1000000505'), luisa0 = porDoc('1000000502'), ana0 = porDoc('1000000504');
await api('/nomina/liquidaciones', 'POST', { proyectoId: remodelacion, ...quincenaAnterior, medioPago: 'EFECTIVO', pagos: [
  { trabajadorId: maria0.id, dias: '15' }, { trabajadorId: juan0.id, dias: '13.5' }, { trabajadorId: jorge0.id, dias: '10' }, { trabajadorId: luisa0.id, dias: '14' } ] });
await api('/nomina/liquidaciones', 'POST', { proyectoId: floresta, ...quincenaAnterior, medioPago: 'EFECTIVO', pagos: [
  { trabajadorId: juan0.id, dias: '6' }, { trabajadorId: ana0.id, dias: '10' } ] });

// ---- Liquidaciones de la quincena anterior en DOS obras (Jorge y Luisa trabajaron en las dos)
const juan = porDoc('1000000501'), luisa = porDoc('1000000502'), ana = porDoc('1000000504'), jorge = porDoc('1000000505'), maria = porDoc('1000000500'), carlos = porDoc('1000000503');
const liqRemodelacion = await api('/nomina/liquidaciones', 'POST', {
  proyectoId: remodelacion, ...quincena, medioPago: 'EFECTIVO',
  pagos: [
    { trabajadorId: maria.id, dias: '15' },
    { trabajadorId: juan.id, dias: '13.5', horasExtra: '6', valorHoraExtra: '12000', novedades: [{ tipo: 'ANTICIPO', valor: '150000', descripcion: 'Anticipo entregado el día 8' }] },
    { trabajadorId: jorge.id, dias: '8', otrosPagos: [{ tipo: 'PRIMA_SERVICIOS', valor: '420000', descripcion: 'Prima del semestre' }] },
    { trabajadorId: luisa.id, dias: '9' },
  ],
});
const liqFloresta = await api('/nomina/liquidaciones', 'POST', {
  proyectoId: floresta, ...quincena, medioPago: 'EFECTIVO',
  pagos: [{ trabajadorId: jorge.id, dias: '7' }, { trabajadorId: luisa.id, dias: '6' }],
});

// ---- Desprendibles de la obra de remodelación: se imprimen todos y uno queda firmado
const emitidos = await api('/nomina/desprendibles', 'POST', { pagoIds: liqRemodelacion.pagos.map((p) => p.id) });
const desprendibleMaria = emitidos.find((e) => e.pagoId === liqRemodelacion.pagos.find((p) => p.trabajador.id === maria.id).id);
await subir(`/nomina/desprendibles/${desprendibleMaria.id}/soporte`, { fechaFirma: quincena.fechaPago });
const desprendibleJorge = emitidos.find((e) => e.pagoId === liqRemodelacion.pagos.find((p) => p.trabajador.id === jorge.id).id);

// ---- Retiro: Carlos Andrés se retira (la liquidación se hace desde la pantalla)
await api(`/trabajadores/${carlos.id}/retiro`, 'POST', { fechaRetiro: hace(2), motivo: 'Terminó la obra para la que fue contratado' });

// ---- SST: un documento anulado y dos capacitaciones externas (una con soporte)
const doc = await subir(`/trabajadores/${juan.id}/documentos`, { tipo: 'OTRO', descripcion: 'Copia de la cédula (fotografía movida)' });
await api(`/trabajadores/${juan.id}/documentos/${doc.id}/anular`, 'POST', { motivo: 'Se subió la foto equivocada: se vuelve a subir la correcta' });
await subir(`/trabajadores/${juan.id}/documentos`, { tipo: 'OTRO', descripcion: 'Copia de la cédula' });
const ext1 = await api('/sst/capacitaciones-externas', 'POST', { fecha: hace(20), tema: 'Trabajo seguro en alturas', capacitador: 'Instructor de demostración', entidad: 'ARL de demostración', horas: 8, asistentes: 12, observaciones: 'Curso dictado en la obra' });
await subir(`/sst/capacitaciones-externas/${ext1.id}/documentos`, { descripcion: 'Listado de asistencia firmado' });
await api('/sst/capacitaciones-externas', 'POST', { fecha: hace(45), tema: 'Manejo de extintores', capacitador: 'Bomberos de demostración', entidad: 'Cuerpo de bomberos de demostración', horas: 4, asistentes: 9 });

mkdirSync(RAIZ + 'docs/manual/capturas', { recursive: true });
const datos = {
  quincena, quincenaAnterior, remodelacion, floresta,
  trabajadores: { maria: maria.id, juan: juan.id, luisa: luisa.id, ana: ana.id, jorge: jorge.id, carlos: carlos.id },
  desprendibleMaria: desprendibleMaria.id, desprendibleJorge: desprendibleJorge.id, desprendibleJorgeNumero: desprendibleJorge.numeroTexto, capacitacionExterna: ext1.id,
};
writeFileSync(RAIZ + 'docs/manual/capturas/datos-v14.json', JSON.stringify(datos, null, 2));
console.log('Listo:', JSON.stringify(quincena), '\nDesprendible de Jorge:', datos.desprendibleJorgeNumero);
