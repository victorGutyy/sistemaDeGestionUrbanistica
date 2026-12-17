import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BotonCorreoRecibo, BotonWhatsApp } from '../components/BotonesAviso'
import { CuentaYReferencia } from '../components/CuentaYReferencia'
import { EtiquetaVerificacion } from '../components/EtiquetaVerificacion'
import { HistorialAvisos } from '../components/HistorialAvisos'
import { TarjetaAcuerdoPago } from '../components/TarjetaAcuerdoPago'
import { TarjetaCambiarValor } from '../components/TarjetaCambiarValor'
import { TarjetaAjustarPlan } from '../components/TarjetaAjustarPlan'
import { TarjetaComision } from '../components/TarjetaComision'
import { useAuth } from '../contexts/AuthContext'
import { PERMISOS } from '../lib/permisos'
import {
  abrirDocumentoVenta,
  aprobarVenta,
  desistirVenta,
  listarCuentasActivas,
  listarMediosPago,
  subirDocumentosVenta,
  anularAbono,
  obtenerComision,
  obtenerVenta,
  rechazarVenta,
  abrirComprobante,
  abrirRecibo,
  type Abono,
  type Comision,
  type CuentaBancaria,
  type MedioPago,
  type MedioPagoConfig,
  type EstadoCuota,
  type Venta,
} from '../lib/api'
import { formatearCOP, formatearFecha, hoyEnBogota } from '../lib/formato'
import { ESTILO_SEMAFORO, ETIQUETA_SEMAFORO } from '../lib/clientes'
import { CLASE_ESTADO_VENTA, ETIQUETA_ESTADO_VENTA, etiquetaCuota } from '../lib/ventas'

const ESTILO_ESTADO_CUOTA: Record<EstadoCuota, string> = {
  PENDIENTE: 'bg-slate-100 text-slate-600',
  PARCIAL: 'bg-amber-100 text-amber-700',
  PAGADA: 'bg-green-100 text-green-700',
}

const ETIQUETA_MEDIO_PAGO: Record<Abono['medioPago'], string> = {
  EFECTIVO: 'Efectivo',
  CONSIGNACION: 'Consignación',
  TRANSFERENCIA: 'Transferencia',
  NEQUI: 'Nequi',
  DAVIPLATA: 'Daviplata',
  CHEQUE: 'Cheque',
  TARJETA: 'Tarjeta',
}

export function VentaDetallePage() {
  const { tiene } = useAuth()
  const { id } = useParams<{ id: string }>()
  const [venta, setVenta] = useState<Venta | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [errorComprobante, setErrorComprobante] = useState<string | null>(null)
  const [anulandoId, setAnulandoId] = useState<string | null>(null)
  const [resolviendo, setResolviendo] = useState(false)

  // Documentos firmados
  const inputArchivos = useRef<HTMLInputElement>(null)
  const [descripcionDoc, setDescripcionDoc] = useState('')
  const [subiendo, setSubiendo] = useState(false)

  // Desistimiento
  const [mostrarDesistir, setMostrarDesistir] = useState(false)
  const [desistimiento, setDesistimiento] = useState({ fecha: hoyEnBogota(), motivo: '', valorDevolver: '', valorRetener: '' })
  const [desistiendo, setDesistiendo] = useState(false)
  // RF-COM-04: si la comisión sigue pendiente, el gerente decide aquí si se anula junto con el desistimiento.
  const [anularComision, setAnularComision] = useState(false)
  const [comision, setComision] = useState<Comision | null>(null)
  // La devolución es un egreso: necesita medio de pago y, si no es efectivo, la cuenta de donde sale el dinero.
  const [mediosDevolucion, setMediosDevolucion] = useState<MedioPagoConfig[]>([])
  const [cuentasDevolucion, setCuentasDevolucion] = useState<CuentaBancaria[]>([])
  const [medioDevolucion, setMedioDevolucion] = useState<MedioPago | ''>('')
  const [cuentaDevolucionId, setCuentaDevolucionId] = useState('')
  const [referenciaDevolucion, setReferenciaDevolucion] = useState('')

  useEffect(() => {
    if (!mostrarDesistir) return
    Promise.all([listarMediosPago(), listarCuentasActivas().catch(() => [] as CuentaBancaria[])])
      .then(([medios, cuentas]) => {
        const activos = medios.filter((m) => m.activo)
        setMediosDevolucion(activos)
        setMedioDevolucion((actual) => actual || (activos[0]?.medio ?? ''))
        setCuentasDevolucion(cuentas)
      })
      .catch((err: Error) => setError(err.message))
  }, [mostrarDesistir])

  async function handleSubirDocumentos(event: FormEvent) {
    event.preventDefault()
    if (!venta) return
    const archivos = Array.from(inputArchivos.current?.files ?? [])
    if (archivos.length === 0) {
      setError('Elige al menos un archivo (PDF, PNG o JPG).')
      return
    }
    setSubiendo(true)
    setError(null)
    try {
      await subirDocumentosVenta(venta.id, archivos, descripcionDoc.trim() || undefined)
      setDescripcionDoc('')
      if (inputArchivos.current) inputArchivos.current.value = ''
      setRecarga((n) => n + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron subir los documentos')
    } finally {
      setSubiendo(false)
    }
  }

  async function handleAbrirDocumento(documentoId: string) {
    if (!venta) return
    setError(null)
    try {
      await abrirDocumentoVenta(venta.id, documentoId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el documento')
    }
  }

  async function handleDesistir(event: FormEvent) {
    event.preventDefault()
    if (!venta) return
    if (!window.confirm('¿Registrar el desistimiento? El lote quedará desistido y la venta saldrá de la cartera. Los abonos y recibos se conservan.')) return
    setDesistiendo(true)
    setError(null)
    try {
      await desistirVenta(venta.id, {
        fecha: desistimiento.fecha,
        motivo: desistimiento.motivo.trim(),
        valorDevolver: desistimiento.valorDevolver || undefined,
        valorRetener: desistimiento.valorRetener || undefined,
        ...(anularComision && venta.comision?.estado === 'PENDIENTE' ? { anularComision: true } : {}),
        ...(Number(desistimiento.valorDevolver) > 0 && medioDevolucion
          ? {
              medioPagoDevolucion: medioDevolucion,
              cuentaDevolucionId: medioDevolucion !== 'EFECTIVO' && cuentaDevolucionId ? cuentaDevolucionId : undefined,
              referenciaDevolucion: referenciaDevolucion.trim() || undefined,
            }
          : {}),
      })
      setMostrarDesistir(false)
      setRecarga((n) => n + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el desistimiento')
    } finally {
      setDesistiendo(false)
    }
  }
  const [recarga, setRecarga] = useState(0)

  async function resolver(accion: 'aprobar' | 'rechazar') {
    if (!venta) return
    let motivo = ''
    if (accion === 'rechazar') {
      motivo = window.prompt('Motivo del rechazo (queda registrado):')?.trim() ?? ''
      if (motivo.length < 3) return
    } else if (!window.confirm('¿Aprobar esta venta? Se generará su plan de cuotas y el lote pasará a vendido.')) {
      return
    }

    setResolviendo(true)
    setError(null)
    try {
      if (accion === 'aprobar') await aprobarVenta(venta.id)
      else await rechazarVenta(venta.id, motivo)
      setRecarga((n) => n + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo resolver la venta')
    } finally {
      setResolviendo(false)
    }
  }

  async function handleVerRecibo(abonoId: string) {
    setErrorComprobante(null)
    try {
      await abrirRecibo(abonoId)
    } catch (err) {
      setErrorComprobante(err instanceof Error ? err.message : 'No se pudo abrir el recibo')
    }
  }

  // Anular (solo gerente): el abono y su recibo se conservan, marcados como anulados con el motivo.
  async function handleAnular(abono: Abono) {
    const motivo = window.prompt(
      `Anular el recibo ${abono.recibo?.numeroTexto ?? ''} por ${formatearCOP(abono.valor)}.
El valor volverá al saldo de la venta y el recibo quedará marcado como ANULADO.

Motivo (queda registrado):`,
    )?.trim()
    if (!motivo) return
    if (motivo.length < 5) {
      setErrorComprobante('Explica el motivo de la anulación (mínimo 5 caracteres).')
      return
    }
    setAnulandoId(abono.id)
    setErrorComprobante(null)
    try {
      await anularAbono(abono.id, motivo)
      setRecarga((n) => n + 1)
    } catch (err) {
      setErrorComprobante(err instanceof Error ? err.message : 'No se pudo anular el abono')
    } finally {
      setAnulandoId(null)
    }
  }

  async function handleVerComprobante(abonoId: string) {
    setErrorComprobante(null)
    try {
      await abrirComprobante(abonoId)
    } catch (err) {
      setErrorComprobante(err instanceof Error ? err.message : 'No se pudo abrir el comprobante')
    }
  }

  useEffect(() => {
    if (!id) return
    obtenerVenta(id)
      .then(setVenta)
      .catch((err: Error) => setError(err.message))
  }, [id, recarga])

  // La comisión completa (con su pago, si lo hay) se pide aparte: el detalle de la venta solo trae su resumen.
  const comisionId = venta?.comision?.id
  useEffect(() => {
    if (!comisionId) return
    obtenerComision(comisionId)
      .then(setComision)
      .catch(() => setComision(null))
  }, [comisionId, recarga])

  if (error && !venta) {
    return <p className="text-sm text-red-600">{error}</p>
  }

  if (!venta) {
    return <p className="text-sm text-slate-500">Cargando venta...</p>
  }

  const estadoCuenta = venta.estadoCuenta
  const activa = venta.estado === 'ACTIVA'
  const abonos = venta.abonos ?? []

  return (
    <div className="max-w-2xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-slate-900">
              {venta.lote.manzana ? `Mz. ${venta.lote.manzana.nombre} · ` : ''}Lote {venta.lote.numero} — {venta.cliente.nombre}
            </h1>
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${CLASE_ESTADO_VENTA[venta.estado]}`}>
              {ETIQUETA_ESTADO_VENTA[venta.estado]}
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Valor total: {formatearCOP(venta.valorTotal)} · Cuota inicial: {formatearCOP(venta.cuotaInicial)} ·{' '}
            {venta.formaPago === 'CONTADO' ? 'Contado' : `Financiado en ${venta.numeroCuotas} cuotas`} · Vendida el {formatearFecha(venta.fechaVenta)}
          </p>
          {tiene(PERMISOS.CLIENTES_VER) && (
            <p className="text-sm">
              <Link to={`/clientes/${venta.cliente.id}`} className="font-medium text-blue-600 hover:underline">
                Ver la ficha del cliente
              </Link>
            </p>
          )}
          {venta.vendedor && (
            <p className="text-sm text-slate-500">
              Vendedor: {venta.vendedor.nombre} ({venta.vendedor.tipo === 'ASESOR_INMOBILIARIO' ? 'asesor inmobiliario' : 'referido'})
            </p>
          )}
        </div>
        {activa && tiene(PERMISOS.ABONOS_REGISTRAR) && (
          <Link
            to={`/ventas/${venta.id}/abonos/nuevo`}
            className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Registrar abono
          </Link>
        )}
      </div>

      {error && <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {venta.estado === 'DESISTIDA' && venta.desistimiento && (
        <div className="mt-4 space-y-1 rounded-md border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-800">
          <p className="font-medium">Venta desistida el {formatearFecha(venta.desistimiento.fecha)}</p>
          <p>Motivo: {venta.desistimiento.motivo}</p>
          <p>
            A devolver: {venta.desistimiento.valorDevolver ? formatearCOP(venta.desistimiento.valorDevolver) : '—'} · A retener:{' '}
            {venta.desistimiento.valorRetener ? formatearCOP(venta.desistimiento.valorRetener) : '—'}
          </p>
          {venta.desistimiento.registradoPor && <p className="text-xs text-slate-500">Registrado por {venta.desistimiento.registradoPor.nombre}. Los abonos y recibos se conservan.</p>}
        </div>
      )}

      {venta.esExcepcion && (
        <div className="mt-4 space-y-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">Venta con excepción</p>
          <p>Motivo: {venta.motivoExcepcion}</p>
          {venta.registradaPor && <p>Registrada por {venta.registradaPor.nombre}.</p>}
          {venta.estado === 'ACTIVA' && venta.resueltaPor && venta.resueltaEn && (
            <p>
              Autorizada por {venta.resueltaPor.nombre} el {formatearFecha(venta.resueltaEn)}.
            </p>
          )}
          {venta.estado === 'RECHAZADA' && (
            <p>
              Rechazada{venta.resueltaPor ? ` por ${venta.resueltaPor.nombre}` : ''}
              {venta.resueltaEn ? ` el ${formatearFecha(venta.resueltaEn)}` : ''}: {venta.motivoRechazo}
            </p>
          )}
          {venta.estado === 'PENDIENTE_APROBACION' && (
            <>
              <p>Espera la aprobación del gerente. El lote está apartado y todavía no hay plan de cuotas.</p>
              {tiene(PERMISOS.VENTAS_AUTORIZAR) && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resolviendo}
                    onClick={() => void resolver('aprobar')}
                    className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Aprobar
                  </button>
                  <button
                    type="button"
                    disabled={resolviendo}
                    onClick={() => void resolver('rechazar')}
                    className="rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Rechazar
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {estadoCuenta && venta.estado !== 'PENDIENTE_APROBACION' && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total pagado</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatearCOP(estadoCuenta.totalPagado)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Saldo pendiente</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{formatearCOP(estadoCuenta.saldoPendiente)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Próxima cuota</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {estadoCuenta.proximaCuota
                ? `${etiquetaCuota(estadoCuenta.proximaCuota.numero)} · ${formatearFecha(estadoCuenta.proximaCuota.fechaVencimiento)}`
                : '—'}
            </p>
          </div>
        </div>
      )}

      {estadoCuenta?.cartera && venta.estado === 'ACTIVA' && (
        <div className={`mt-3 rounded-lg border px-4 py-3 text-sm ${estadoCuenta.cartera.cuotasVencidas > 0 ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTILO_SEMAFORO[estadoCuenta.cartera.semaforo]}`}>{ETIQUETA_SEMAFORO[estadoCuenta.cartera.semaforo]}</span>
            {estadoCuenta.cartera.cuotasVencidas > 0 ? (
              <span className="font-medium text-red-700">
                {estadoCuenta.cartera.cuotasVencidas} cuota{estadoCuenta.cartera.cuotasVencidas === 1 ? '' : 's'} vencida{estadoCuenta.cartera.cuotasVencidas === 1 ? '' : 's'} por {formatearCOP(estadoCuenta.cartera.saldoVencido)}
              </span>
            ) : (
              <span className="text-slate-600">No tiene cuotas vencidas.</span>
            )}
          </div>
          {estadoCuenta.cartera.cuotasVencidas > 0 && (
            <p className="mt-1 text-slate-700">
              Interés de mora (informativo): <span className="font-medium">{estadoCuenta.cartera.moraConfigurada ? formatearCOP(estadoCuenta.cartera.interesMora) : 'sin tasa de mora definida'}</span>
              {!estadoCuenta.cartera.moraConfigurada && ' — el gerente la define en Configuración.'}
              {venta.acuerdosPago?.some((acuerdo) => acuerdo.estado === 'VIGENTE') && ' — el interés no crece mientras dure el acuerdo de pago.'}
            </p>
          )}
          {Number(estadoCuenta.cartera.saldoPorVencer) > 0 && <p className="mt-1 text-xs text-slate-500">Por vencer: {formatearCOP(estadoCuenta.cartera.saldoPorVencer)}</p>}
        </div>
      )}

      <TarjetaAcuerdoPago
        ventaId={venta.id}
        acuerdos={venta.acuerdosPago ?? []}
        puedeGestionar={tiene(PERMISOS.ACUERDOS_GESTIONAR)}
        admiteAcuerdo={venta.estado === 'ACTIVA' && venta.formaPago === 'FINANCIADO'}
        onCambio={() => setRecarga((n) => n + 1)}
      />

      <TarjetaCambiarValor
        ventaId={venta.id}
        valorTotal={venta.valorTotal}
        cuotas={venta.cuotas}
        puedeCambiar={tiene(PERMISOS.VENTAS_CAMBIAR_VALOR) && venta.estado === 'ACTIVA'}
        onCambio={() => setRecarga((n) => n + 1)}
      />

      <TarjetaAjustarPlan
        ventaId={venta.id}
        cuotas={venta.cuotas}
        puedeAjustar={tiene(PERMISOS.VENTAS_AJUSTAR_PLAN) && venta.estado === 'ACTIVA' && venta.formaPago === 'FINANCIADO'}
        onCambio={() => setRecarga((n) => n + 1)}
      />

      {venta.cuotas.length > 0 && (
        <ul className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {venta.cuotas.map((cuota) => (
            <li key={cuota.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{etiquetaCuota(cuota.numero)}</p>
                <p className="text-xs text-slate-500">Vence {formatearFecha(cuota.fechaVencimiento)}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-900">{formatearCOP(cuota.valor)}</p>
                {cuota.estado === 'PARCIAL' && <p className="text-xs text-slate-500">Pagado {formatearCOP(cuota.pagado ?? 0)}</p>}
                <span className={`mt-0.5 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${ESTILO_ESTADO_CUOTA[cuota.estado]}`}>
                  {cuota.estado}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-slate-900">Documentos firmados</h2>
        <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {(venta.documentos ?? []).length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Todavía no hay documentos adjuntos.</li>}
          {(venta.documentos ?? []).map((documento) => (
            <li key={documento.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <div className="min-w-0">
                <button type="button" onClick={() => void handleAbrirDocumento(documento.id)} className="truncate text-left font-medium text-blue-600 hover:underline">
                  {documento.nombreOriginal}
                </button>
                <p className="text-xs text-slate-500">
                  {documento.descripcion ? `${documento.descripcion} · ` : ''}
                  {formatearFecha(documento.createdAt)}
                  {documento.subidoPor ? ` · ${documento.subidoPor.nombre}` : ''} · {Math.max(1, Math.round(documento.tamano / 1024))} KB
                </p>
              </div>
            </li>
          ))}
        </ul>
        {tiene(PERMISOS.VENTAS_CREAR) && (
          <form onSubmit={handleSubirDocumentos} className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-white p-3">
            <label htmlFor="archivosVenta" className="block text-sm font-medium text-slate-700">
              Adjuntar documentos (PDF, PNG o JPG; hasta 10 a la vez)
            </label>
            <input id="archivosVenta" ref={inputArchivos} type="file" multiple accept="application/pdf,image/png,image/jpeg" className="w-full text-sm text-slate-700" />
            <input
              aria-label="Descripción de los documentos"
              maxLength={300}
              value={descripcionDoc}
              onChange={(event) => setDescripcionDoc(event.target.value)}
              placeholder="Descripción (opcional), p. ej. Contrato firmado"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            <button type="submit" disabled={subiendo} className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
              {subiendo ? 'Subiendo...' : 'Subir documentos'}
            </button>
          </form>
        )}
      </section>

      {venta.comision && comision && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-slate-900">Comisión de la venta</h2>
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
            <TarjetaComision
              comision={comision}
              puedePagar={tiene(PERMISOS.COMISIONES_PAGAR)}
              puedeAnular={tiene(PERMISOS.COMISIONES_ANULAR)}
              mostrarVenta={false}
              onCambio={(actualizada) => {
                setComision(actualizada)
                setRecarga((n) => n + 1)
              }}
            />
          </div>
        </section>
      )}

      {activa && tiene(PERMISOS.VENTAS_DESISTIR) && (
        <section className="mt-8">
          <button
            type="button"
            onClick={() => setMostrarDesistir((v) => !v)}
            className="rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Registrar desistimiento
          </button>
          {mostrarDesistir && (
            <form onSubmit={handleDesistir} className="mt-3 space-y-3 rounded-lg border border-red-200 bg-white p-4">
              <p className="text-sm text-slate-600">
                El cliente desiste de la compra. No se borra ningún abono ni recibo; los valores a devolver y a retener los escribes tú (el sistema no mueve dinero).
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="desFecha" className="block text-sm text-slate-700">Fecha</label>
                  <input id="desFecha" type="date" required value={desistimiento.fecha} onChange={(e) => setDesistimiento({ ...desistimiento, fecha: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900" />
                </div>
                <div>
                  <label htmlFor="desDevolver" className="block text-sm text-slate-700">A devolver (pesos)</label>
                  <input id="desDevolver" inputMode="numeric" value={desistimiento.valorDevolver} onChange={(e) => setDesistimiento({ ...desistimiento, valorDevolver: e.target.value.replace(/\D/g, '') })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900" />
                </div>
                <div>
                  <label htmlFor="desRetener" className="block text-sm text-slate-700">A retener (pesos)</label>
                  <input id="desRetener" inputMode="numeric" value={desistimiento.valorRetener} onChange={(e) => setDesistimiento({ ...desistimiento, valorRetener: e.target.value.replace(/\D/g, '') })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900" />
                </div>
              </div>
              {Number(desistimiento.valorDevolver) > 0 && (
                <div className="space-y-3 rounded-md border border-slate-200 p-3">
                  <p className="text-sm text-slate-600">La devolución queda registrada como un egreso del proyecto.</p>
                  <div>
                    <label htmlFor="desMedio" className="block text-sm text-slate-700">Medio de pago de la devolución</label>
                    <select id="desMedio" value={medioDevolucion} onChange={(e) => setMedioDevolucion(e.target.value as MedioPago)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900">
                      {mediosDevolucion.map((medio) => (
                        <option key={medio.medio} value={medio.medio}>{medio.etiqueta}</option>
                      ))}
                    </select>
                  </div>
                  <CuentaYReferencia
                    medioPago={medioDevolucion}
                    cuentas={cuentasDevolucion}
                    cuentaId={cuentaDevolucionId}
                    onCuentaChange={setCuentaDevolucionId}
                    referencia={referenciaDevolucion}
                    onReferenciaChange={setReferenciaDevolucion}
                    etiquetaCuenta="Cuenta de donde sale el dinero"
                    ayudaReferencia=""
                  />
                </div>
              )}
              <div>
                <label htmlFor="desMotivo" className="block text-sm text-slate-700">Motivo</label>
                <textarea id="desMotivo" required minLength={5} maxLength={500} rows={2} value={desistimiento.motivo} onChange={(e) => setDesistimiento({ ...desistimiento, motivo: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900" />
              </div>
              {venta.comision?.estado === 'PENDIENTE' && (
                <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <input type="checkbox" checked={anularComision} onChange={(e) => setAnularComision(e.target.checked)} className="mt-0.5" />
                  <span>
                    Esta venta tiene una comisión <strong>pendiente</strong> de {formatearCOP(venta.comision.valor)}. Marca la casilla para anularla junto con el desistimiento; si no, queda pendiente y la decides después en Comisiones.
                  </span>
                </label>
              )}
              {venta.comision?.estado === 'PAGADA' && (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  La comisión de esta venta ({formatearCOP(venta.comision.valor)}) <strong>ya se pagó</strong>. El desistimiento no la toca: si hay que recuperarla, anúlala después en Comisiones.
                </p>
              )}
              <button type="submit" disabled={desistiendo} className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                {desistiendo ? 'Registrando...' : 'Confirmar desistimiento'}
              </button>
            </form>
          )}
        </section>
      )}

      <h2 className="mt-8 text-sm font-semibold text-slate-900">Abonos registrados</h2>
      {errorComprobante && (
        <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorComprobante}
        </div>
      )}
      <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {abonos.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-400">Todavía no hay abonos registrados.</li>}
        {abonos.map((abono) => {
          const anulado = abono.estado === 'ANULADO'
          return (
            <li key={abono.id} className={`px-4 py-3 text-sm ${anulado ? 'bg-red-50/60' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={anulado ? 'text-slate-500 line-through' : 'font-medium text-slate-900'}>{formatearCOP(abono.valor)}</p>
                  <p className="text-xs text-slate-500">
                    {formatearFecha(abono.fecha)} · {ETIQUETA_MEDIO_PAGO[abono.medioPago]}
                    {abono.cuentaDestino ? ` · ${abono.cuentaDestino.alias}` : ''}
                    {abono.referencia ? ` · Ref. ${abono.referencia}` : ''}
                  </p>
                  {abono.registradoPor && <p className="text-xs text-slate-400">Registró {abono.registradoPor.nombre}</p>}
                  {abono.verificacion === 'VERIFICADO' && abono.verificadoEn && (
                    <p className="text-xs text-slate-400">
                      Verificado el {formatearFecha(abono.verificadoEn)}
                      {abono.notaVerificacion ? ` · ${abono.notaVerificacion}` : ''}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  {abono.recibo && (
                    <p className="font-mono text-xs text-slate-700">
                      {abono.recibo.numeroTexto}
                      {abono.recibo.esHistorico ? ' (histórico)' : ''}
                    </p>
                  )}
                  {anulado && <span className="mt-0.5 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">ANULADO</span>}
                  {!anulado && (
                    <div className="mt-0.5">
                      <EtiquetaVerificacion estado={abono.verificacion} />
                    </div>
                  )}
                </div>
              </div>
              {anulado && (
                <p className="mt-1 text-xs text-red-700">
                  Anulado{abono.anuladoPor ? ` por ${abono.anuladoPor.nombre}` : ''}
                  {abono.anuladoEn ? ` el ${formatearFecha(abono.anuladoEn)}` : ''}: {abono.motivoAnulacion}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                {abono.recibo && (
                  <button type="button" onClick={() => void handleVerRecibo(abono.id)} className="font-medium text-blue-600 hover:underline">
                    Ver recibo
                  </button>
                )}
                {abono.comprobanteUrl && (
                  <button type="button" onClick={() => void handleVerComprobante(abono.id)} className="text-blue-600 hover:underline">
                    Ver soporte
                  </button>
                )}
                {!anulado && abono.recibo && <BotonWhatsApp tipo="RECIBO" ventaId={venta.id} abonoId={abono.id} estilo="enlace" etiqueta="Avisar por WhatsApp" />}
                {!anulado && abono.recibo && <BotonCorreoRecibo abonoId={abono.id} estilo="enlace" etiqueta="Enviar por correo" />}
                {!anulado && tiene(PERMISOS.ABONOS_ANULAR) && (
                  <button
                    type="button"
                    disabled={anulandoId === abono.id}
                    onClick={() => void handleAnular(abono)}
                    className="text-red-600 hover:underline disabled:opacity-50"
                  >
                    {anulandoId === abono.id ? 'Anulando...' : 'Anular'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <HistorialAvisos filtro={{ ventaId: venta.id }} verTodo={`/notificaciones?ventaId=${venta.id}`} titulo="Avisos al cliente de esta venta" />
    </div>
  )
}
