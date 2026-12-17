// Pruebas contra la base de datos de desarrollo (Postgres arriba y backend/.env con DATABASE_URL).
// No dejan datos: cada prueba corre dentro de una transacción que siempre se revierte (un desprendible emitido no se puede borrar).
// Usan fechas de 2031 para no cruzarse con cierres de caja ni con pagos reales de la base de desarrollo.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UsuarioAutenticado } from '../src/auth/usuario-autenticado.js';
import { SERIE_DESPRENDIBLE_NOMINA } from '../src/consecutivos/consecutivo.js';
import { corregirPagoEnTx } from '../src/nomina/corregir-pago.js';
import type { ContenidoDesprendible } from '../src/nomina/desprendible-contenido.js';
import { emitirDesprendiblesEnTx } from '../src/nomina/desprendibles-nomina.service.js';
import { liquidarQuincenaEnTx, prepararLiquidacion } from '../src/nomina/liquidar-quincena.js';
import type { LiquidarQuincenaDto } from '../src/nomina/dto/liquidar-quincena.dto.js';
import { NominaService } from '../src/nomina/nomina.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const REVERTIR = new Error('revertir');
const EMPRESA = {
  nombreComercial: 'Empresa de prueba',
  razonSocial: 'Empresa de prueba SAS',
  nit: '900000000',
  direccion: null,
  telefonos: null,
  correo: null,
  logoRuta: null,
  colorPrimario: '#2563eb',
  textoLegal: 'Recibí a satisfacción.',
};

describe('Desprendibles de pago de nómina contra Postgres real (CC-14, RF-PER-08 y RF-PER-33)', () => {
  const prisma = new PrismaService();
  let usuario: UsuarioAutenticado;

  beforeAll(async () => {
    await prisma.$connect();
    const real = await prisma.usuario.findFirstOrThrow({ select: { id: true, nombre: true, email: true } });
    usuario = { ...real, rol: { id: 'r', clave: 'GERENTE', nombre: 'Gerente' }, permisos: [], proyectoIds: null };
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

  // Dos trabajadores (Ana y Beto) con un pago cada uno en una obra nueva.
  async function escenario(tx: Tx) {
    const sufijo = randomUUID().slice(0, 8);
    const obra = await tx.proyecto.create({ data: { nombre: `Obra E2E ${sufijo}`, areaTotal: 1, tipo: 'REMODELACION' } });
    const crear = (nombre: string, valorDia: number) =>
      tx.trabajador.create({ data: { nombre: `${nombre} ${sufijo}`, documento: `D-${nombre}-${sufijo}`, cargo: 'Auxiliar', salarioBase: 1_000_000, valorDia, fechaIngreso: new Date('2031-01-01') } });
    const beto = await crear('Beto', 80_000);
    const ana = await crear('Ana', 60_000);
    const dto: LiquidarQuincenaDto = {
      proyectoId: obra.id,
      periodoInicio: '2031-03-01',
      periodoFin: '2031-03-15',
      fechaPago: '2031-03-15',
      medioPago: 'EFECTIVO',
      pagos: [
        { trabajadorId: beto.id, dias: '15' },
        { trabajadorId: ana.id, dias: '10', novedades: [{ tipo: 'ANTICIPO', valor: '100000' }] },
      ],
    };
    const resultado = await liquidarQuincenaEnTx(tx, prepararLiquidacion(dto, null), usuario);
    const pagoDe = (trabajadorId: string) => resultado.pagos.find((p) => p.trabajador.id === trabajadorId)!.id;
    return { obra, ana, beto, pagoAna: pagoDe(ana.id), pagoBeto: pagoDe(beto.id) };
  }

  const numeroDe = (texto: string) => Number(texto.replace('N-', ''));

  // CC-14 (RF-PER-33): el total de días de la quincena en todas las obras.
  it('el desprendible lleva el total de días de la quincena en todas las obras y la lista avisa si quedó desactualizado', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx); // Ana: 10 días en la obra del escenario, del 1 al 15 de marzo de 2031
      const otraObra = async (nombre: string, dias: string) => {
        const obra = await tx.proyecto.create({ data: { nombre: `${nombre} ${randomUUID().slice(0, 8)}`, areaTotal: 1, tipo: 'REMODELACION' } });
        const dto: LiquidarQuincenaDto = { proyectoId: obra.id, periodoInicio: '2031-03-01', periodoFin: '2031-03-15', fechaPago: '2031-03-15', medioPago: 'EFECTIVO', pagos: [{ trabajadorId: e.ana.id, dias }] };
        await liquidarQuincenaEnTx(tx, prepararLiquidacion(dto, null), usuario);
        return obra;
      };
      const obraB = await otraObra('Obra B', '5');

      const servicio = new NominaService(tx as never, {} as never);
      const antes = (await servicio.listarPagos({ trabajadorId: e.ana.id })).find((p) => p.id === e.pagoAna)!;
      expect(antes.quincena?.totalDias).toBe('15');
      expect(antes.quincena?.otrasObras).toEqual([{ obra: obraB.nombre, dias: '5' }]);

      const [emitido] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
      const contenido = (await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: emitido.id } })).contenido as unknown as ContenidoDesprendible;
      expect(contenido.diasQuincena?.total).toBe('15');
      expect(contenido.diasQuincena?.obras.map((o) => o.dias).sort()).toEqual(['10', '5']);

      // Beto trabajó solo en una obra: su total es el de su pago.
      const [emitidoBeto] = await emitirDesprendiblesEnTx(tx, [e.pagoBeto], EMPRESA, usuario);
      const contenidoBeto = (await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: emitidoBeto.id } })).contenido as unknown as ContenidoDesprendible;
      expect(contenidoBeto.diasQuincena).toEqual({ total: '15', obras: [{ obra: e.obra.nombre, dias: '15' }] });

      // Se liquida otra obra DESPUÉS de imprimir: lo impreso sigue diciendo 15 y la lista avisa que hoy el total es 17.
      await otraObra('Obra C', '2');
      const despues = (await servicio.listarPagos({ trabajadorId: e.ana.id })).find((p) => p.id === e.pagoAna)!;
      expect(despues.quincena?.totalDias).toBe('17');
      expect(despues.desprendibles[0].diasImpresos).toBe('15');
      expect((despues.desprendibles[0] as Record<string, unknown>).contenido).toBeUndefined();
    });
  });

  // CC-14 (RF-PER-35): la liquidación por retiro, contra la base real.
  it('liquidación por retiro: solo a un retirado, una vez, con su desprendible y corregible', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      const retiro = (trabajadorId: string, valor = '3200000') => ({
        proyectoId: e.obra.id,
        periodoInicio: '2031-03-16',
        periodoFin: '2031-03-20',
        fechaPago: '2031-03-20',
        medioPago: 'EFECTIVO' as const,
        pagos: [{ trabajadorId, dias: '5', otrosPagos: [{ tipo: 'LIQUIDACION_RETIRO' as const, valor, descripcion: 'Cesantías y vacaciones' }] }],
      });

      // Mientras está activa no se le paga la liquidación por retiro.
      await expect(liquidarQuincenaEnTx(tx, prepararLiquidacion(retiro(e.ana.id), null), usuario)).rejects.toThrow(/solo se le paga a un trabajador retirado/);

      // Retirada: ya no se le paga una quincena común, pero sí su liquidación.
      await tx.trabajador.update({ where: { id: e.ana.id }, data: { estado: 'INACTIVO', fechaRetiro: new Date('2031-03-20'), motivoRetiro: 'Fin de obra' } });
      const comun = { ...retiro(e.ana.id), periodoInicio: '2031-04-01', periodoFin: '2031-04-15', fechaPago: '2031-04-15', pagos: [{ trabajadorId: e.ana.id, dias: '5' }] };
      await expect(liquidarQuincenaEnTx(tx, prepararLiquidacion(comun, null), usuario)).rejects.toThrow(/solo se le paga con su liquidación por retiro/);

      const resultado = await liquidarQuincenaEnTx(tx, prepararLiquidacion(retiro(e.ana.id), null), usuario);
      expect(resultado.pagos[0].valorDevengado.toString()).toBe('3500000'); // 5 x 60.000 + 3.200.000
      expect(resultado.pagos[0].valorOtrosPagos.toString()).toBe('3200000');

      // Una sola vez.
      const otra = { ...retiro(e.ana.id), periodoInicio: '2031-03-21', periodoFin: '2031-03-25', fechaPago: '2031-03-25' };
      await expect(liquidarQuincenaEnTx(tx, prepararLiquidacion(otra, null), usuario)).rejects.toThrow(/ya tiene su liquidación por retiro/);

      // Sale en el desprendible como un renglón que suma, con su concepto.
      const [emitido] = await emitirDesprendiblesEnTx(tx, [resultado.pagos[0].id], EMPRESA, usuario);
      const contenido = (await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: emitido.id } })).contenido as unknown as ContenidoDesprendible;
      expect(contenido.conceptos).toContainEqual(expect.objectContaining({ etiqueta: 'Liquidación por retiro', detalle: 'Cesantías y vacaciones', tipo: 'suma' }));

      // Se puede corregir el valor (el desprendible se reemplaza) pero no quitarle la liquidación a un retirado.
      await corregirPagoEnTx(tx, resultado.pagos[0].id, { motivo: 'Se ajustó el valor de las cesantías', otrosPagos: [{ tipo: 'LIQUIDACION_RETIRO', valor: '3300000', descripcion: 'Cesantías y vacaciones' }] }, usuario);
      const corregido = await tx.pagoNomina.findUniqueOrThrow({ where: { id: resultado.pagos[0].id } });
      expect(corregido.valorOtrosPagos?.toString()).toBe('3300000');
      await expect(corregirPagoEnTx(tx, resultado.pagos[0].id, { motivo: 'Quitar la liquidación por error', otrosPagos: [] }, usuario)).rejects.toThrow(/solo se le paga con su liquidación por retiro/);
    });
  });

  it('emite un desprendible por pago con números seguidos, en orden alfabético, con la fotografía del pago', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      // Se piden en orden Beto, Ana: se numeran alfabéticamente (Ana primero) pero se responden en el orden pedido.
      const emitidos = await emitirDesprendiblesEnTx(tx, [e.pagoBeto, e.pagoAna], EMPRESA, usuario);
      expect(emitidos.map((d) => d.pagoId)).toEqual([e.pagoBeto, e.pagoAna]);
      expect(emitidos.every((d) => d.nuevo)).toBe(true);
      const [beto, ana] = emitidos;
      expect(numeroDe(beto.numeroTexto)).toBe(numeroDe(ana.numeroTexto) + 1);
      expect(ana.numeroTexto).toMatch(/^N-\d{6}$/);

      const guardado = await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: ana.id } });
      expect(guardado.serie).toBe(SERIE_DESPRENDIBLE_NOMINA);
      expect(guardado.emitidoPorId).toBe(usuario.id);
      const c = guardado.contenido as unknown as ContenidoDesprendible;
      expect(c.numeroTexto).toBe(ana.numeroTexto);
      expect(c.obra).toBe(e.obra.nombre);
      expect(c.periodoInicio).toBe('2031-03-01');
      expect(c.valorPagado).toBe('500000'); // 10 x 60.000 menos el anticipo de 100.000
      expect(c.totalDevengado).toBe('600000');
      expect(c.totalDescuentos).toBe('100000');
      expect(c.conceptos.map((x) => x.etiqueta)).toEqual(['Días trabajados', 'Anticipo']);
      expect(c.empresa.textoLegal).toBe('Recibí a satisfacción.');
      expect(await tx.registroAuditoria.count({ where: { accion: 'NOMINA_DESPRENDIBLE_EMITIR', entidadId: { in: [e.pagoAna, e.pagoBeto] } } })).toBe(2);
    });
  });

  it('emitir de nuevo devuelve el mismo desprendible sin gastar números', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      const primera = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
      const segunda = await emitirDesprendiblesEnTx(tx, [e.pagoAna, e.pagoBeto], EMPRESA, usuario);
      expect(segunda[0]).toMatchObject({ id: primera[0].id, numeroTexto: primera[0].numeroTexto, nuevo: false });
      expect(segunda[1].nuevo).toBe(true);
      // Beto recibió el número siguiente al de Ana: no se gastó ninguno al repetir.
      expect(numeroDe(segunda[1].numeroTexto)).toBe(numeroDe(primera[0].numeroTexto) + 1);
      expect(await tx.desprendibleNomina.count({ where: { pagoId: e.pagoAna } })).toBe(1);
    });
  });

  it('un pago que no existe se rechaza y no emite ninguno', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      await expect(emitirDesprendiblesEnTx(tx, [e.pagoAna, randomUUID()], EMPRESA, usuario)).rejects.toThrow(/No existe el pago/);
      expect(await tx.desprendibleNomina.count({ where: { pagoId: e.pagoAna } })).toBe(0);
    });
  });

  it('corregir el pago anula el desprendible vigente y el siguiente que se imprime tiene otro número', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      const [original] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);

      await corregirPagoEnTx(tx, e.pagoAna, { motivo: 'Se corrigen los días trabajados', dias: '12' }, usuario);

      const anulado = await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: original.id } });
      expect(anulado.anuladoEn).not.toBeNull();
      expect(anulado.anuladoPorId).toBe(usuario.id);
      expect(anulado.motivoAnulacion).toMatch(/Se corrigen los días trabajados/);
      expect(await tx.registroAuditoria.count({ where: { accion: 'NOMINA_DESPRENDIBLE_ANULAR', entidadId: e.pagoAna } })).toBe(1);

      const [nuevo] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
      expect(nuevo.nuevo).toBe(true);
      expect(numeroDe(nuevo.numeroTexto)).toBeGreaterThan(numeroDe(original.numeroTexto));
      const c = (await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: nuevo.id } })).contenido as unknown as ContenidoDesprendible;
      expect(c.valorPagado).toBe('620000'); // 12 x 60.000 menos el anticipo
      // El anulado y el nuevo conviven: el número anulado no se reutiliza.
      expect(await tx.desprendibleNomina.count({ where: { pagoId: e.pagoAna } })).toBe(2);
    });
  });

  it('corregir un pago sin desprendible no anula nada ni falla', async () => {
    await enTransaccionRevertida(async (tx) => {
      const e = await escenario(tx);
      await corregirPagoEnTx(tx, e.pagoBeto, { motivo: 'Se corrigen los días trabajados', dias: '14' }, usuario);
      expect(await tx.registroAuditoria.count({ where: { accion: 'NOMINA_DESPRENDIBLE_ANULAR', entidadId: e.pagoBeto } })).toBe(0);
    });
  });

  describe('soporte firmado (RF-PER-34)', () => {
    const soporteDe = (desprendibleId: string, cambios: Record<string, unknown> = {}) => ({
      desprendibleId,
      fechaFirma: new Date('2031-03-16'),
      nombreOriginal: 'firmado.pdf',
      ruta: `nomina/desprendibles/${desprendibleId}/firmado.pdf`,
      tipoMime: 'application/pdf',
      tamano: 100,
      subidoPorId: usuario.id,
      ...cambios,
    });

    it('con el desprendible firmado el pago no se corrige; al anular el soporte sí, y el desprendible se reemplaza', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const soporte = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });

        await expect(corregirPagoEnTx(tx, e.pagoAna, { motivo: 'Se corrigen los días trabajados', dias: '12' }, usuario)).rejects.toThrow(/ya está firmado/);
        expect((await tx.pagoNomina.findUniqueOrThrow({ where: { id: e.pagoAna } })).dias?.toString()).toBe('10');

        await tx.soporteDesprendible.update({ where: { id: soporte.id }, data: { anuladoEn: new Date(), anuladoPorId: usuario.id, motivoAnulacion: 'Estaba firmado con otro valor' } });
        await corregirPagoEnTx(tx, e.pagoAna, { motivo: 'Se corrigen los días trabajados', dias: '12' }, usuario);
        expect((await tx.desprendibleNomina.findUniqueOrThrow({ where: { id: d.id } })).anuladoEn).not.toBeNull();
      });
    });

    it('un soporte anulado deja adjuntar el correcto: conviven y solo uno es vigente', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const primero = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await tx.soporteDesprendible.update({ where: { id: primero.id }, data: { anuladoEn: new Date(), anuladoPorId: usuario.id, motivoAnulacion: 'Foto movida, no se lee la firma' } });
        await tx.soporteDesprendible.create({ data: soporteDe(d.id, { nombreOriginal: 'firmado-2.pdf' }) });
        expect(await tx.soporteDesprendible.count({ where: { desprendibleId: d.id } })).toBe(2);
        expect(await tx.soporteDesprendible.count({ where: { desprendibleId: d.id, anuladoEn: null } })).toBe(1);
      });
    });

    it('la base no deja dos soportes vigentes en el mismo desprendible', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await expect(tx.soporteDesprendible.create({ data: soporteDe(d.id, { nombreOriginal: 'otro.pdf' }) })).rejects.toThrow();
      });
    });

    it('la base no deja adjuntar a un desprendible reemplazado', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        await corregirPagoEnTx(tx, e.pagoAna, { motivo: 'Se corrigen los días trabajados', dias: '12' }, usuario);
        await expect(tx.soporteDesprendible.create({ data: soporteDe(d.id) })).rejects.toThrow(/fue reemplazado/);
      });
    });

    it('un soporte no se borra ni se edita; la anulación exige motivo completo y un anulado no vuelve a cambiar', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const s = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await expect(tx.soporteDesprendible.delete({ where: { id: s.id } })).rejects.toThrow(/no se puede borrar/);
      });
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const s = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await expect(tx.soporteDesprendible.update({ where: { id: s.id }, data: { ruta: 'otra/ruta.pdf' } })).rejects.toThrow(/no se edita/);
      });
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const s = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await expect(tx.soporteDesprendible.update({ where: { id: s.id }, data: { anuladoEn: new Date() } })).rejects.toThrow();
      });
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
        const s = await tx.soporteDesprendible.create({ data: soporteDe(d.id) });
        await tx.soporteDesprendible.update({ where: { id: s.id }, data: { anuladoEn: new Date(), anuladoPorId: usuario.id, motivoAnulacion: 'Motivo suficientemente largo' } });
        await expect(tx.soporteDesprendible.update({ where: { id: s.id }, data: { motivoAnulacion: 'Otro motivo distinto' } })).rejects.toThrow(/ya no se modifica/);
      });
    });

    it('la lista de liquidaciones cuenta los desprendibles sin imprimir, por firmar y firmados', async () => {
      await enTransaccionRevertida(async (tx) => {
        const e = await escenario(tx);
        // Beto: firmado; Ana: impreso por firmar. Nadie sin imprimir; luego se agrega un tercero sin imprimir.
        const [db, da] = await emitirDesprendiblesEnTx(tx, [e.pagoBeto, e.pagoAna], EMPRESA, usuario);
        void da;
        await tx.soporteDesprendible.create({ data: soporteDe(db.id) });
        const extra = await tx.trabajador.create({ data: { nombre: `Carlos ${e.obra.id.slice(0, 6)}`, documento: `D-Carlos-${e.obra.id.slice(0, 6)}`, cargo: 'Auxiliar', salarioBase: 1, valorDia: 50_000, fechaIngreso: new Date('2031-01-01') } });
        await tx.pagoNomina.create({ data: { trabajadorId: extra.id, proyectoId: e.obra.id, periodoInicio: new Date(2031, 2, 1), periodoFin: new Date(2031, 2, 15), fechaPago: new Date(2031, 2, 15), salarioBase: 500_000, valorPagado: 500_000, medioPago: 'EFECTIVO' } });

        const servicio = new NominaService(tx as never, {} as never);
        const lista = await servicio.listarLiquidaciones({ proyectoId: e.obra.id });
        expect(lista).toHaveLength(1);
        expect(lista[0].desprendibles).toEqual({ sinImprimir: 1, porFirmar: 1, firmados: 1 });
      });
    });
  });

  describe('reglas de la base de datos', () => {
    async function conUnDesprendible(tx: Tx) {
      const e = await escenario(tx);
      const [d] = await emitirDesprendiblesEnTx(tx, [e.pagoAna], EMPRESA, usuario);
      return { e, d };
    }

    it('no deja dos desprendibles vigentes para el mismo pago', async () => {
      await enTransaccionRevertida(async (tx) => {
        const { e } = await conUnDesprendible(tx);
        await expect(
          tx.desprendibleNomina.create({ data: { serie: SERIE_DESPRENDIBLE_NOMINA, numero: 999_999_001, numeroTexto: 'N-X-1', pagoId: e.pagoAna, contenido: {}, emitidoPorId: usuario.id } }),
        ).rejects.toThrow();
      });
    });

    it('no se puede borrar', async () => {
      await enTransaccionRevertida(async (tx) => {
        const { d } = await conUnDesprendible(tx);
        await expect(tx.desprendibleNomina.delete({ where: { id: d.id } })).rejects.toThrow(/no se puede borrar/);
      });
    });

    it('no se puede editar su contenido ni su número', async () => {
      await enTransaccionRevertida(async (tx) => {
        const { d } = await conUnDesprendible(tx);
        await expect(tx.desprendibleNomina.update({ where: { id: d.id }, data: { contenido: { alterado: true } } })).rejects.toThrow(/no se edita/);
      });
    });

    it('la anulación exige fecha, quién y motivo, y un anulado ya no cambia', async () => {
      await enTransaccionRevertida(async (tx) => {
        const { d } = await conUnDesprendible(tx);
        await expect(tx.desprendibleNomina.update({ where: { id: d.id }, data: { anuladoEn: new Date() } })).rejects.toThrow();
      });
      await enTransaccionRevertida(async (tx) => {
        const { d } = await conUnDesprendible(tx);
        await tx.desprendibleNomina.update({ where: { id: d.id }, data: { anuladoEn: new Date(), anuladoPorId: usuario.id, motivoAnulacion: 'Reemplazado por una corrección' } });
        await expect(tx.desprendibleNomina.update({ where: { id: d.id }, data: { motivoAnulacion: 'Otro motivo distinto' } })).rejects.toThrow(/ya no se modifica/);
      });
    });
  });
});
