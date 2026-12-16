// Prueba de permisos de punta a punta (RF-USR-10, RF-USR-11, RNF-SEG-08): arranca la app completa con los guardas
// reales y entra con un token de cada rol. Requiere Postgres arriba y backend/.env.
//
// Crea usuarios y un trabajador de prueba (con datos inventados) y los borra al terminar. Solo hace lecturas y
// escrituras que el servidor rechaza, así que no deja afiliaciones, documentos ni auditoría (que no se pueden borrar).
import 'dotenv/config';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ID_AJENO = '00000000-0000-4000-8000-000000000000';
const CORREO = (clave: string) => `e2e-sst-${clave.toLowerCase()}@ejemplo.test`;
const SALARIO_DE_PRUEBA = '1234567';

describe('Trabajadores y SST por rol, con los guardas reales (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let trabajadorId: string;
  const tokens: Record<string, string> = {};
  const usuariosCreados: string[] = [];

  async function limpiar() {
    // Otras pruebas toman "el primer usuario" para firmar su auditoría y, en una corrida en paralelo, pueden tomar uno de estos: la
    // auditoría no se puede borrar, así que un usuario que ya la tiene se conserva y la próxima corrida lo reutiliza.
    await prisma.usuario.deleteMany({ where: { email: { startsWith: 'e2e-sst-' }, registrosAuditoria: { none: {} } } });
    await prisma.trabajador.deleteMany({ where: { documento: { startsWith: 'E2E-SST-' } } });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();
    prisma = app.get(PrismaService);
    const jwt = app.get(JwtService);
    await limpiar();

    const trabajador = await prisma.trabajador.create({
      data: { nombre: 'Persona Inventada', documento: `E2E-SST-${Date.now()}`, cargo: 'Oficial', salarioBase: SALARIO_DE_PRUEBA, fechaIngreso: new Date(2026, 0, 1) },
    });
    trabajadorId = trabajador.id;

    const casos: [clave: string, rolClave: string, limitado: boolean][] = [
      ['GERENTE', 'GERENTE', false],
      ['ADMINISTRADOR', 'ADMINISTRADOR', false],
      ['CONTRATISTA', 'CONTRATISTA_SST', false],
      ['CONSULTA', 'CONSULTA', false],
      ['CONSULTA_LIMITADA', 'CONSULTA', true],
    ];
    for (const [clave, rolClave, limitado] of casos) {
      const rol = await prisma.rolUsuario.findUniqueOrThrow({ where: { clave: rolClave } });
      const datos = { nombre: `Prueba ${clave}`, passwordHash: 'no-sirve-para-ingresar', rolId: rol.id, todosLosProyectos: !limitado };
      const usuario = await prisma.usuario.upsert({ where: { email: CORREO(clave) }, create: { ...datos, email: CORREO(clave) }, update: datos });
      usuariosCreados.push(usuario.id);
      tokens[clave] = await jwt.signAsync({ sub: usuario.id });
    }
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  const como = (clave: string) => ({
    get: (ruta: string) => request(app.getHttpServer()).get(ruta).set('Authorization', `Bearer ${tokens[clave]}`),
    post: (ruta: string) => request(app.getHttpServer()).post(ruta).set('Authorization', `Bearer ${tokens[clave]}`),
    patch: (ruta: string) => request(app.getHttpServer()).patch(ruta).set('Authorization', `Bearer ${tokens[clave]}`),
    put: (ruta: string) => request(app.getHttpServer()).put(ruta).set('Authorization', `Bearer ${tokens[clave]}`),
  });

  describe('contratista SST', () => {
    it('entra al módulo SST: lista, alertas, catálogos y ficha del trabajador', async () => {
      await como('CONTRATISTA').get('/trabajadores/sst').expect(200);
      await como('CONTRATISTA').get('/trabajadores/alertas-sst').expect(200);
      await como('CONTRATISTA').get('/seguridad-social/catalogos').expect(200);
      await como('CONTRATISTA').get(`/trabajadores/${trabajadorId}/ficha-sst`).expect(200);
      await como('CONTRATISTA').get(`/trabajadores/${trabajadorId}/afiliaciones`).expect(200);
      await como('CONTRATISTA').get(`/trabajadores/${trabajadorId}/documentos`).expect(200);
    });

    it('en ninguna respuesta del módulo SST aparece el salario ni los pagos', async () => {
      for (const ruta of ['/trabajadores/sst', `/trabajadores/${trabajadorId}/ficha-sst`]) {
        const { body, text } = await como('CONTRATISTA').get(ruta).expect(200);
        expect(text, ruta).not.toContain(SALARIO_DE_PRUEBA);
        expect(text, ruta).not.toMatch(/salarioBase|"pagos"/);
        expect(body).toBeDefined();
      }
      const ficha = (await como('CONTRATISTA').get(`/trabajadores/${trabajadorId}/ficha-sst`).expect(200)).body;
      expect(ficha).toMatchObject({ id: trabajadorId, cargo: 'Oficial', tipoDocumento: 'CC' });
    });

    it('no llega al detalle con salario, a la lista de nómina, a pagos ni a finanzas', async () => {
      await como('CONTRATISTA').get('/trabajadores').expect(403);
      await como('CONTRATISTA').get(`/trabajadores/${trabajadorId}`).expect(403);
      await como('CONTRATISTA').get('/nomina/pagos').expect(403);
      await como('CONTRATISTA').get('/finanzas/movimientos').expect(403);
      await como('CONTRATISTA').get('/cartera').expect(403);
      await como('CONTRATISTA').get('/configuracion').expect(403);
    });

    it('no edita la ficha de nómina, no cambia la configuración ni adjunta contratos', async () => {
      await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}`).send({ cargo: 'Gerente' }).expect(403);
      await como('CONTRATISTA').post(`/trabajadores/${trabajadorId}/retiro`).send({ fechaRetiro: '2026-06-30', motivo: 'Prueba de permisos' }).expect(403);
      await como('CONTRATISTA').post('/seguridad-social/entidades').send({ tipo: 'EPS', nombre: 'No debería crearse' }).expect(403);
      const pdf = Buffer.from('%PDF-1.4\nprueba');
      await como('CONTRATISTA').post(`/trabajadores/${trabajadorId}/documentos`).field('tipo', 'CONTRATO').attach('documento', pdf, 'contrato.pdf').expect(403);
    });
  });

  // CC-11 (RF-PER-30 y 31): el módulo SST maneja las afiliaciones y los datos personales, pero nunca los de nómina. Solo
  // se envían peticiones que el servidor rechaza, para no dejar afiliaciones ni auditoría.
  describe('afiliaciones y datos del trabajador desde SST (CC-11)', () => {
    const fechas = { fechaInicio: '2026-02-01', motivo: 'Fecha real del certificado' };

    it('el contratista SST pasa la puerta de afiliar, cerrar y corregir (la entidad o la afiliación no existe: 404)', async () => {
      await como('CONTRATISTA').post(`/trabajadores/${trabajadorId}/afiliaciones`).send({ tipo: 'EPS', entidadId: ID_AJENO, fechaInicio: '2026-02-01' }).expect(404);
      await como('CONTRATISTA').post(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}/cerrar`).send({ fechaFin: '2026-08-31' }).expect(404);
      await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send(fechas).expect(404);
    });

    it('el administrador y el gerente también corrigen fechas', async () => {
      await como('ADMINISTRADOR').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send(fechas).expect(404);
      await como('GERENTE').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send(fechas).expect(404);
    });

    it('consulta, con o sin límite de proyecto, no afilia, no cierra, no corrige ni edita datos', async () => {
      for (const quien of ['CONSULTA', 'CONSULTA_LIMITADA']) {
        await como(quien).post(`/trabajadores/${trabajadorId}/afiliaciones`).send({ tipo: 'EPS', entidadId: ID_AJENO, fechaInicio: '2026-02-01' }).expect(403);
        await como(quien).post(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}/cerrar`).send({ fechaFin: '2026-08-31' }).expect(403);
        await como(quien).patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send(fechas).expect(403);
        await como(quien).patch(`/trabajadores/${trabajadorId}/datos-sst`).send({ celular: '3000000000' }).expect(403);
      }
    });

    it('corregir exige el motivo y fechas bien escritas', async () => {
      await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send({ fechaInicio: '2026-02-01' }).expect(400);
      await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send({ fechaInicio: '01/02/2026', motivo: 'Fecha real' }).expect(400);
      await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}/afiliaciones/${ID_AJENO}`).send({ ...fechas, entidadId: ID_AJENO }).expect(400);
    });

    it('los datos básicos que edita SST nunca incluyen salario, valor día, banco, contrato, ingreso ni documento', async () => {
      for (const campo of [{ salarioBase: '9999999' }, { valorDia: '99999' }, { banco: 'Banco Inventado' }, { numeroCuenta: '123' }, { tipoContrato: 'FIJO' }, { fechaIngreso: '2026-01-02' }, { documento: 'otro' }, { cargoNominaId: ID_AJENO }]) {
        await como('CONTRATISTA').patch(`/trabajadores/${trabajadorId}/datos-sst`).send(campo).expect(400);
      }
    });

    it('un trabajador que no existe responde 404 al editar sus datos básicos', async () => {
      await como('CONTRATISTA').patch(`/trabajadores/${ID_AJENO}/datos-sst`).send({ celular: '3000000000' }).expect(404);
    });
  });

  // CC-12 (RF-PER-33): anular y corregir documentos. Como los documentos no se pueden borrar, aquí solo se envían
  // peticiones que el servidor rechaza (guardas, formato y 404), para no dejar documentos que impidan limpiar.
  describe('anular y corregir documentos (CC-12)', () => {
    const rutaDocumento = (id = ID_AJENO) => `/trabajadores/${trabajadorId}/documentos/${id}`;

    it('el contratista SST, el administrador y el gerente pasan la puerta (el documento no existe: 404)', async () => {
      for (const quien of ['CONTRATISTA', 'ADMINISTRADOR', 'GERENTE']) {
        await como(quien).post(`${rutaDocumento()}/anular`).send({ motivo: 'Documento equivocado' }).expect(404);
        await como(quien).patch(rutaDocumento()).send({ descripcion: 'Corregida' }).expect(404);
      }
    });

    it('consulta, con o sin límite de proyecto, no anula ni corrige', async () => {
      for (const quien of ['CONSULTA', 'CONSULTA_LIMITADA']) {
        await como(quien).post(`${rutaDocumento()}/anular`).send({ motivo: 'Documento equivocado' }).expect(403);
        await como(quien).patch(rutaDocumento()).send({ descripcion: 'Corregida' }).expect(403);
      }
    });

    it('anular exige el motivo y corregir no admite campos de más ni tipos inventados', async () => {
      await como('CONTRATISTA').post(`${rutaDocumento()}/anular`).send({}).expect(400);
      await como('CONTRATISTA').post(`${rutaDocumento()}/anular`).send({ motivo: 'ab' }).expect(400);
      await como('CONTRATISTA').post(`${rutaDocumento()}/anular`).send({ motivo: 'Documento equivocado', ruta: 'otra' }).expect(400);
      await como('CONTRATISTA').patch(rutaDocumento()).send({ tipo: 'INVENTADO' }).expect(400);
      await como('CONTRATISTA').patch(rutaDocumento()).send({ ruta: 'otra/ruta.pdf' }).expect(400);
    });

    it('un identificador que no es UUID se rechaza', async () => {
      await como('CONTRATISTA').post(`${rutaDocumento('no-es-uuid')}/anular`).send({ motivo: 'Documento equivocado' }).expect(400);
    });
  });

  describe('administrador', () => {
    it('ve el detalle con salario y también entra al módulo SST', async () => {
      const detalle = await como('ADMINISTRADOR').get(`/trabajadores/${trabajadorId}`).expect(200);
      expect(detalle.body.salarioBase).toBe(SALARIO_DE_PRUEBA);
      expect(detalle.body.legales).toBeDefined();
      await como('ADMINISTRADOR').get('/trabajadores/sst').expect(200);
    });

    it('lee los catálogos de seguridad social pero no los modifica (eso es del gerente)', async () => {
      await como('ADMINISTRADOR').get('/seguridad-social/catalogos').expect(200);
      await como('ADMINISTRADOR').post('/seguridad-social/entidades').send({ tipo: 'EPS', nombre: 'No debería crearse' }).expect(403);
    });
  });

  describe('gerente', () => {
    it('ve el detalle completo y los catálogos', async () => {
      await como('GERENTE').get(`/trabajadores/${trabajadorId}`).expect(200);
      await como('GERENTE').get('/seguridad-social/catalogos').expect(200);
    });
  });

  describe('consulta', () => {
    it('no ve nada del personal ni del módulo SST', async () => {
      for (const ruta of ['/trabajadores', '/trabajadores/sst', '/trabajadores/alertas-sst', `/trabajadores/${trabajadorId}`, `/trabajadores/${trabajadorId}/ficha-sst`, '/seguridad-social/catalogos']) {
        await como('CONSULTA').get(ruta).expect(403);
      }
    });

    it('limitada a ciertos proyectos tampoco', async () => {
      await como('CONSULTA_LIMITADA').get('/trabajadores/sst').expect(403);
      await como('CONSULTA_LIMITADA').get(`/trabajadores/${trabajadorId}/ficha-sst`).expect(403);
    });
  });

  // Solo lecturas y escrituras que el servidor rechaza: una entrega aceptada no se podría borrar de la base.
  describe('elementos de protección personal por rol', () => {
    const LECTURAS = ['/sst/epp/elementos', '/sst/epp/reposiciones', '/sst/epp/entregas'];

    it('el contratista SST y el administrador consultan el catálogo, las reposiciones y las entregas', async () => {
      for (const rol of ['CONTRATISTA', 'ADMINISTRADOR', 'GERENTE']) {
        for (const ruta of LECTURAS) {
          await como(rol).get(ruta).expect(200);
        }
      }
    });

    it('el catálogo y las reposiciones traen la estructura esperada', async () => {
      const elementos = (await como('CONTRATISTA').get('/sst/epp/elementos').expect(200)).body as { nombre: string; vidaUtilDias: number }[];
      expect(elementos.length).toBeGreaterThanOrEqual(18);
      expect(elementos[0]).toHaveProperty('vidaUtilDias');
      const reposiciones = (await como('CONTRATISTA').get('/sst/epp/reposiciones').expect(200)).body;
      expect(reposiciones).toMatchObject({ diasAlerta: 15, resumen: { vencidos: expect.any(Number), porReponer: expect.any(Number), vigentes: expect.any(Number) } });
    });

    it('consulta, con o sin límite de proyecto, no ve ni escribe nada de EPP', async () => {
      for (const rol of ['CONSULTA', 'CONSULTA_LIMITADA']) {
        for (const ruta of LECTURAS) {
          await como(rol).get(ruta).expect(403);
        }
        await como(rol).post('/sst/epp/entregas').send({}).expect(403);
        await como(rol).post('/sst/epp/elementos').send({ nombre: 'No debería crearse', vidaUtilDias: 30 }).expect(403);
      }
    });

    it('los datos de entrada inválidos se rechazan con 400 antes de llegar a la base', async () => {
      await como('CONTRATISTA').post('/sst/epp/entregas').send({}).expect(400);
      await como('CONTRATISTA').post('/sst/epp/entregas').send({ trabajadorId: 'no-es-uuid', elementoId: ID_AJENO, fecha: '2026-01-01', cantidad: 1, motivo: 'DOTACION_INICIAL' }).expect(400);
      await como('CONTRATISTA').post('/sst/epp/entregas').send({ trabajadorId: ID_AJENO, elementoId: ID_AJENO, fecha: '2026-01-01', cantidad: 0, motivo: 'DOTACION_INICIAL' }).expect(400);
      await como('CONTRATISTA').post('/sst/epp/entregas').send({ trabajadorId: ID_AJENO, elementoId: ID_AJENO, fecha: '2026-01-01', cantidad: 1, motivo: 'INVENTADO' }).expect(400);
      await como('CONTRATISTA').post('/sst/epp/elementos').send({ nombre: 'Casco', vidaUtilDias: 0 }).expect(400);
      await como('CONTRATISTA').get('/sst/epp/reposiciones?estado=INVENTADO').expect(400);
      await como('CONTRATISTA').get('/sst/epp/entregas/no-es-uuid').expect(400);
    });

    it('un trabajador, un elemento o una entrega que no existen responden 404 y no se escribe nada', async () => {
      await como('CONTRATISTA').post('/sst/epp/entregas').send({ trabajadorId: ID_AJENO, elementoId: ID_AJENO, fecha: '2026-01-01', cantidad: 1, motivo: 'DOTACION_INICIAL' }).expect(404);
      await como('CONTRATISTA').get(`/sst/epp/entregas/${ID_AJENO}`).expect(404);
      await como('CONTRATISTA').post(`/sst/epp/entregas/${ID_AJENO}/anular`).send({ motivo: 'Prueba de permisos' }).expect(404);
      await como('CONTRATISTA').get(`/sst/epp/entregas/${ID_AJENO}/documentos`).expect(404);
    });
  });

  // Igual que EPP: solo lecturas y escrituras que el servidor rechaza, para no dejar registros que la base no deja borrar.
  describe('plan de trabajo y capacitaciones por rol', () => {
    const LECTURAS = ['/sst/plan', '/sst/capacitaciones'];

    it('el contratista SST, el administrador y el gerente consultan el plan y las capacitaciones', async () => {
      for (const rol of ['CONTRATISTA', 'ADMINISTRADOR', 'GERENTE']) {
        for (const ruta of LECTURAS) {
          await como(rol).get(ruta).expect(200);
        }
      }
    });

    it('el plan y las capacitaciones traen su resumen y la anticipación configurada', async () => {
      const plan = (await como('CONTRATISTA').get('/sst/plan?anio=2031').expect(200)).body;
      expect(plan).toMatchObject({ anio: 2031, diasAlerta: 15, actividades: [], resumen: { total: 0, avancePromedio: 0, cumplimiento: 0 } });
      const capacitaciones = (await como('CONTRATISTA').get('/sst/capacitaciones?anio=2031').expect(200)).body;
      expect(capacitaciones).toMatchObject({ anio: 2031, capacitaciones: [], resumen: { total: 0, ejecutadas: 0, coberturaEjecutadas: null } });
    });

    it('consulta, con o sin límite de proyecto, no ve ni escribe nada', async () => {
      for (const rol of ['CONSULTA', 'CONSULTA_LIMITADA']) {
        for (const ruta of LECTURAS) {
          await como(rol).get(ruta).expect(403);
        }
        await como(rol).post('/sst/plan').send({}).expect(403);
        await como(rol).post('/sst/plan/copiar').send({ anioOrigen: 2026, anioDestino: 2027 }).expect(403);
        await como(rol).post('/sst/capacitaciones').send({}).expect(403);
        await como(rol).post(`/sst/capacitaciones/${ID_AJENO}/asistencias`).send({ asistentes: [] }).expect(403);
      }
    });

    it('los datos de entrada inválidos se rechazan con 400 antes de llegar a la base', async () => {
      await como('CONTRATISTA').post('/sst/plan').send({}).expect(400);
      await como('CONTRATISTA').post('/sst/plan').send({ anio: 2026, ciclo: 'INVENTADO', estandar: 'x', actividad: 'Actividad', meta: 'Meta', responsable: 'Resp', correoResponsable: 'correo@ejemplo.test', fechaInicio: '2026-02-01', fechaFin: '2026-02-02' }).expect(400);
      await como('CONTRATISTA').post('/sst/plan').send({ anio: 2026, ciclo: 'PLANEAR', estandar: 'Recursos', actividad: 'Actividad', meta: 'Meta', responsable: 'Resp', correoResponsable: 'sin-arroba', fechaInicio: '2026-02-01', fechaFin: '2026-02-02' }).expect(400);
      await como('CONTRATISTA').post('/sst/plan').send({ anio: 2026, ciclo: 'PLANEAR', estandar: 'Recursos', actividad: 'Actividad', meta: 'Meta', responsable: 'Resp', correoResponsable: 'correo@ejemplo.test', fechaInicio: '2026-03-01', fechaFin: '2026-02-01' }).expect(400);
      await como('CONTRATISTA').post('/sst/capacitaciones').send({}).expect(400);
      await como('CONTRATISTA').post(`/sst/capacitaciones/${ID_AJENO}/asistencias`).send({ asistentes: [] }).expect(400);
      await como('CONTRATISTA').post(`/sst/capacitaciones/${ID_AJENO}/asistencias`).send({ asistentes: [{ trabajadorId: 'no-es-uuid' }] }).expect(400);
      await como('CONTRATISTA').get('/sst/plan?anio=26').expect(400);
      await como('CONTRATISTA').get('/sst/capacitaciones?estado=INVENTADO').expect(400);
      await como('CONTRATISTA').get('/sst/plan/no-es-uuid').expect(400);
    });

    it('copiar el plan al mismo año o desde un año vacío se rechaza sin escribir nada', async () => {
      await como('CONTRATISTA').post('/sst/plan/copiar').send({ anioOrigen: 2026, anioDestino: 2026 }).expect(400);
      await como('CONTRATISTA').post('/sst/plan/copiar').send({ anioOrigen: 2090, anioDestino: 2091 }).expect(400);
    });

    it('un registro que no existe responde 404', async () => {
      await como('CONTRATISTA').get(`/sst/plan/${ID_AJENO}`).expect(404);
      await como('CONTRATISTA').get(`/sst/capacitaciones/${ID_AJENO}`).expect(404);
      await como('CONTRATISTA').get(`/sst/plan/${ID_AJENO}/documentos`).expect(404);
      await como('CONTRATISTA').post(`/sst/capacitaciones/${ID_AJENO}/asistencias`).send({ asistentes: [{ trabajadorId: ID_AJENO }] }).expect(404);
    });
  });

  // Enviar los avisos ahora escribe en el historial (que no se puede borrar): solo se prueba lo que se rechaza.
  describe('resumen y avisos SST por rol', () => {
    it('el contratista SST, el administrador y el gerente ven el resumen y el historial de avisos', async () => {
      for (const rol of ['CONTRATISTA', 'ADMINISTRADOR', 'GERENTE']) {
        const resumen = (await como(rol).get('/sst/resumen').expect(200)).body;
        expect(resumen).toMatchObject({
          epp: { vencidos: expect.any(Number), porReponer: expect.any(Number) },
          plan: { anio: expect.any(Number), vencidas: expect.any(Number), proximas: expect.any(Number) },
          capacitaciones: { anio: expect.any(Number), vencidas: expect.any(Number), proximas: expect.any(Number) },
          recobros: { pendientes: expect.any(Number) },
          diasAlerta: 15,
          totalAlertas: expect.any(Number),
        });
        expect(Array.isArray((await como(rol).get('/sst/avisos').expect(200)).body)).toBe(true);
      }
    });

    it('consulta, con o sin límite de proyecto, no ve el resumen ni el historial ni envía avisos', async () => {
      for (const rol of ['CONSULTA', 'CONSULTA_LIMITADA']) {
        await como(rol).get('/sst/resumen').expect(403);
        await como(rol).get('/sst/avisos').expect(403);
        await como(rol).post('/sst/avisos/ejecutar').expect(403);
      }
    });

    it('un filtro inválido del historial se rechaza con 400', async () => {
      await como('CONTRATISTA').get('/sst/avisos?tipo=INVENTADO').expect(400);
      await como('CONTRATISTA').get('/sst/avisos?estado=INVENTADO').expect(400);
    });
  });

  describe('validación de los datos de entrada', () => {
    it('un identificador que no es UUID se rechaza con 400 antes de llegar a la base', async () => {
      await como('GERENTE').get('/trabajadores/no-es-un-uuid').expect(400);
      await como('CONTRATISTA').get('/trabajadores/no-es-un-uuid/ficha-sst').expect(400);
    });

    it('un trabajador que no existe responde 404', async () => {
      await como('CONTRATISTA').get(`/trabajadores/${ID_AJENO}/ficha-sst`).expect(404);
      await como('CONTRATISTA').get(`/trabajadores/${ID_AJENO}/afiliaciones`).expect(404);
    });

    it('un tipo de documento inventado o campos de más se rechazan', async () => {
      const pdf = Buffer.from('%PDF-1.4\nprueba');
      await como('GERENTE').post(`/trabajadores/${trabajadorId}/documentos`).field('tipo', 'INVENTADO').attach('documento', pdf, 'x.pdf').expect(400);
      await como('GERENTE').patch(`/trabajadores/${trabajadorId}`).send({ documento: 'cambiar-la-identidad' }).expect(400);
    });
  });
});
