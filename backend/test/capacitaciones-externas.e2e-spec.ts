// Pruebas contra la base de datos de desarrollo (Postgres arriba y backend/.env con DATABASE_URL).
// No dejan datos: cada prueba corre dentro de una transacción que siempre se revierte.
// Fijan las reglas que la base de datos exige por sí sola en las capacitaciones dictadas por entidades externas (CC-13).
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { CapacitacionesExternasService } from '../src/sst/capacitaciones-externas.service.js';
import { DocumentosSstService } from '../src/sst/documentos-sst.service.js';
import type { StorageService } from '../src/storage/storage.service.js';

const REVERTIR = new Error('revertir');
const PDF = Buffer.from('%PDF-1.4\nlistado de asistencia de prueba');
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

describe('Capacitaciones externas contra Postgres real (RF-SST-24 a 26)', () => {
  const prisma = new PrismaService();
  let usuarioId: string;

  beforeAll(async () => {
    await prisma.$connect();
    usuarioId = (await prisma.usuario.findFirstOrThrow({ select: { id: true } })).id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

  async function enTransaccionRevertida(prueba: (tx: Tx) => Promise<void>) {
    await expect(
      prisma.$transaction(async (tx) => {
        await prueba(tx);
        throw REVERTIR;
      }),
    ).rejects.toBe(REVERTIR);
  }

  // Dentro de una transacción, un error de Postgres la aborta: cada rechazo va en su propio punto de guardado.
  let contadorPuntos = 0;
  async function rechaza(tx: Tx, operacion: () => Promise<unknown>, esperado: RegExp) {
    const punto = `p${++contadorPuntos}`;
    await tx.$executeRawUnsafe(`SAVEPOINT ${punto}`);
    await expect(operacion()).rejects.toThrow(esperado);
    await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${punto}`);
  }

  const dia = (mes: number, diaDelMes: number) => new Date(2026, mes - 1, diaDelMes);

  const datos = () => ({ fecha: dia(5, 6), tema: 'Pausas activas', capacitador: 'Capacitador Inventado', entidad: 'ARL de Ejemplo', creadaPorId: usuarioId });

  // Los servicios reales, trabajando dentro de la transacción de la prueba: lo que escriben se revierte al final.
  async function serviciosEnTransaccion(tx: Tx) {
    const proxy = new Proxy(tx, { get: (objetivo, clave) => (clave === '$transaction' ? (accion: (t: Tx) => unknown) => accion(objetivo) : Reflect.get(objetivo, clave)) }) as unknown as PrismaService;
    const archivos = new Map<string, Buffer>();
    const almacenamiento = {
      guardar: (carpeta: string, nombre: string, buffer: Buffer) => {
        const rutaRelativa = `${carpeta}/${nombre}`;
        archivos.set(rutaRelativa, buffer);
        return Promise.resolve({ rutaRelativa });
      },
      leer: (ruta: string) => Promise.resolve(archivos.get(ruta) ?? Buffer.alloc(0)),
    } as unknown as StorageService;
    const fila = await prisma.usuario.findFirstOrThrow({ include: { rol: true } });
    const usuario = { id: fila.id, email: fila.email, nombre: fila.nombre, rol: { id: fila.rol.id, clave: fila.rol.clave, nombre: fila.rol.nombre }, permisos: fila.rol.permisos, proyectoIds: null };
    return { externas: new CapacitacionesExternasService(proxy), documentos: new DocumentosSstService(proxy, almacenamiento), usuario };
  }

  it('la base exige textos con contenido, horas y asistentes válidos', async () => {
    await enTransaccionRevertida(async (tx) => {
      await rechaza(tx, () => tx.capacitacionExterna.create({ data: { ...datos(), tema: '   ' } }), /textos_no_vacios/);
      await rechaza(tx, () => tx.capacitacionExterna.create({ data: { ...datos(), capacitador: '' } }), /textos_no_vacios/);
      await rechaza(tx, () => tx.capacitacionExterna.create({ data: { ...datos(), entidad: ' ' } }), /textos_no_vacios/);
      await rechaza(tx, () => tx.capacitacionExterna.create({ data: { ...datos(), horas: 0 } }), /horas_validas/);
      await rechaza(tx, () => tx.capacitacionExterna.create({ data: { ...datos(), asistentes: -1 } }), /asistentes_validos/);
      const completa = await tx.capacitacionExterna.create({ data: { ...datos(), horas: 1.5, asistentes: 12 } });
      const minima = await tx.capacitacionExterna.create({ data: datos() });
      expect(completa.horas?.toString()).toBe('1.5');
      expect(minima.horas).toBeNull();
      expect(minima.asistentes).toBeNull();
    });
  });

  it('no se borra; anular exige fecha, quién y motivo, y una anulada no se modifica ni se reactiva', async () => {
    await enTransaccionRevertida(async (tx) => {
      const externa = await tx.capacitacionExterna.create({ data: datos() });
      await rechaza(tx, () => tx.$executeRaw`DELETE FROM "CapacitacionExterna" WHERE "id" = ${externa.id}`, /no se borran/);
      await rechaza(tx, () => tx.capacitacionExterna.update({ where: { id: externa.id }, data: { anulada: true, anuladaEn: new Date(), anuladaPorId: usuarioId } }), /anulacion_completa/);
      await rechaza(tx, () => tx.capacitacionExterna.update({ where: { id: externa.id }, data: { anulada: true, anuladaEn: new Date(), anuladaPorId: usuarioId, motivoAnulacion: '  ' } }), /anulacion_completa/);

      await tx.capacitacionExterna.update({ where: { id: externa.id }, data: { anulada: true, anuladaEn: new Date(), anuladaPorId: usuarioId, motivoAnulacion: 'Registrada por error' } });
      await rechaza(tx, () => tx.capacitacionExterna.update({ where: { id: externa.id }, data: { tema: 'Otro tema' } }), /anulada ya no se modifica/);
      await rechaza(
        tx,
        () => tx.$executeRaw`UPDATE "CapacitacionExterna" SET "anulada" = false, "anuladaEn" = NULL, "anuladaPorId" = NULL, "motivoAnulacion" = NULL WHERE "id" = ${externa.id}`,
        /anulada ya no se modifica/,
      );
    });
  });

  it('un adjunto pertenece a exactamente un registro, también con el quinto dueño; y no se borra', async () => {
    await enTransaccionRevertida(async (tx) => {
      const externa = await tx.capacitacionExterna.create({ data: datos() });
      const plan = await tx.capacitacion.create({
        data: { tema: 'Tema de prueba', objetivo: 'Objetivo', dirigidoA: 'Todos', modalidad: 'PRESENCIAL', horas: 1, fechaProgramada: dia(4, 10), responsable: 'Facilitador', correoResponsable: 'f@ejemplo.test', ejecutor: 'ARL', asistentesProgramados: 5, creadaPorId: usuarioId },
      });
      const base = { nombreOriginal: 'listado.pdf', ruta: 'sst/prueba/documento.pdf', tipoMime: 'application/pdf', tamano: 10, subidoPorId: usuarioId };

      await rechaza(tx, () => tx.documentoSst.create({ data: base }), /un_solo_dueno/);
      await rechaza(tx, () => tx.documentoSst.create({ data: { ...base, capacitacionId: plan.id, capacitacionExternaId: externa.id } }), /un_solo_dueno/);
      const documento = await tx.documentoSst.create({ data: { ...base, capacitacionExternaId: externa.id } });
      await tx.documentoSst.create({ data: { ...base, capacitacionId: plan.id } });
      expect(await tx.documentoSst.count({ where: { capacitacionExternaId: externa.id } })).toBe(1);
      await rechaza(tx, () => tx.$executeRaw`DELETE FROM "DocumentoSst" WHERE "id" = ${documento.id}`, /no se borran/);
    });
  });

  it('recorrido con los servicios reales: registrar, adjuntar PDF y foto, corregir, listar, anular', async () => {
    await enTransaccionRevertida(async (tx) => {
      const { externas, documentos, usuario } = await serviciosEnTransaccion(tx);
      const hoy = new Date(2026, 5, 30);

      const creada = await externas.crear({ fecha: '2026-06-15', tema: 'Prueba E2E de pausas activas', capacitador: 'Capacitador Inventado', entidad: 'ARL de Ejemplo E2E', horas: 2, asistentes: 8 }, usuario, hoy);
      await expect(externas.crear({ fecha: '2026-07-15', tema: 'Futura', capacitador: 'Capacitador', entidad: 'ARL' }, usuario, hoy)).rejects.toThrow(/futura/);

      await documentos.subir({ tipo: 'capacitacionExterna', id: creada.id }, { buffer: PDF, originalname: 'listado.pdf' } as Express.Multer.File, 'Listado firmado', usuario);
      const foto = await documentos.subir({ tipo: 'capacitacionExterna', id: creada.id }, { buffer: JPG, originalname: 'foto.jpg' } as Express.Multer.File, undefined, usuario);
      expect((await documentos.leer({ tipo: 'capacitacionExterna', id: creada.id }, foto.id)).contentType).toBe('image/jpeg');

      const detalle = await externas.buscar(creada.id);
      expect(detalle.documentos).toHaveLength(2);
      expect(detalle.creadaPor.nombre).toBe(usuario.nombre);

      const editada = await externas.actualizar(creada.id, { asistentes: 10, observaciones: 'Asistió todo el personal' }, usuario, hoy);
      expect(editada).toMatchObject({ asistentes: 10, observaciones: 'Asistió todo el personal' });

      const lista = await externas.listar({ anio: '2026' }, hoy);
      const propia = lista.capacitaciones.find((c) => c.id === creada.id)!;
      expect(propia).toMatchObject({ entidad: 'ARL de Ejemplo E2E', documentos: 2 });
      expect(lista.entidadesUsadas).toContain('ARL de Ejemplo E2E');
      expect(lista.resumen.total).toBeGreaterThanOrEqual(1);

      // Un adjunto de otra capacitación no se puede descargar por esta ruta.
      const otra = await externas.crear({ fecha: '2026-06-16', tema: 'Otra prueba E2E', capacitador: 'Capacitador', entidad: 'SENA' }, usuario, hoy);
      await expect(documentos.leer({ tipo: 'capacitacionExterna', id: otra.id }, foto.id)).rejects.toThrow(/No existe el documento/);

      await externas.anular(creada.id, { motivo: 'Se registró dos veces' }, usuario);
      await expect(externas.actualizar(creada.id, { tema: 'Cambio tardío' }, usuario, hoy)).rejects.toThrow(/anulada/);
      await expect(documentos.subir({ tipo: 'capacitacionExterna', id: creada.id }, { buffer: PDF, originalname: 'otro.pdf' } as Express.Multer.File, undefined, usuario)).rejects.toThrow(/anulada/);
      // Sus adjuntos se conservan y se pueden abrir.
      expect((await documentos.listar({ tipo: 'capacitacionExterna', id: creada.id })).length).toBe(2);

      const sinAnuladas = await externas.listar({ anio: '2026' }, hoy);
      expect(sinAnuladas.capacitaciones.some((c) => c.id === creada.id)).toBe(false);
      const conAnuladas = await externas.listar({ anio: '2026', incluirAnuladas: 'true' }, hoy);
      expect(conAnuladas.capacitaciones.find((c) => c.id === creada.id)).toMatchObject({ anulada: true, motivoAnulacion: 'Se registró dos veces' });

      const auditoria = await tx.registroAuditoria.findMany({ where: { entidad: 'CAPACITACION_EXTERNA', entidadId: creada.id }, orderBy: { createdAt: 'asc' }, select: { accion: true } });
      expect(auditoria.map((a) => a.accion)).toEqual(expect.arrayContaining(['CAPACITACION_EXTERNA_CREAR', 'CAPACITACION_EXTERNA_EDITAR', 'CAPACITACION_EXTERNA_ANULAR', 'SST_DOCUMENTO_SUBIR']));
    });
  });
});
