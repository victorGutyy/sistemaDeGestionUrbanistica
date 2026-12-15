import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Aviso, CLASE_BOTON_PELIGRO, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Dato, Insignia, Seccion } from '../components/formulario'
import { AdjuntosSst } from '../components/sst/AdjuntosSst'
import { FormularioCapacitacionExterna } from '../components/sst/FormularioCapacitacionExterna'
import { useAuth } from '../contexts/AuthContext'
import { anularCapacitacionExterna, obtenerCapacitacionExterna, type CapacitacionExternaDetalle } from '../lib/api'
import { formatearFecha } from '../lib/formato'
import { PERMISOS } from '../lib/permisos'
import { formatearDecimalSst } from '../lib/sst'

// Detalle de una capacitación dictada por una entidad externa (RF-SST-24 y 25): sus datos y sus soportes (PDF o fotos).
export function SstCapacitacionExternaPage() {
  const { tiene } = useAuth()
  const { id } = useParams<{ id: string }>()
  const puedeGestionar = tiene(PERMISOS.SST_GESTIONAR)

  const [capacitacion, setCapacitacion] = useState<CapacitacionExternaDetalle | null>(null)
  const [editando, setEditando] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const cargar = useCallback(() => {
    if (!id) return
    obtenerCapacitacionExterna(id)
      .then(setCapacitacion)
      .catch((err: Error) => setError(err.message))
  }, [id])

  useEffect(cargar, [cargar])

  async function anular(event: FormEvent) {
    event.preventDefault()
    if (!id) return
    setError(null)
    setEnviando(true)
    try {
      await anularCapacitacionExterna(id, motivo.trim())
      setAnulando(false)
      setMotivo('')
      setOk('Capacitación anulada. Sus soportes se conservan.')
      cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo anular la capacitación')
    } finally {
      setEnviando(false)
    }
  }

  if (error && !capacitacion) return <p className="text-sm text-red-600">{error}</p>
  if (!capacitacion || !id) return <p className="text-sm text-slate-500">Cargando capacitación...</p>

  return (
    <div className="max-w-4xl space-y-6">
      <Link to="/sst/capacitaciones/externas" className="text-sm text-blue-600 hover:underline">
        ← Capacitaciones externas
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-900">
            {capacitacion.tema} {capacitacion.anulada && <Insignia tono="gris">Anulada</Insignia>}
          </h2>
          <p className="text-sm text-slate-500">
            {capacitacion.entidad} · {formatearFecha(capacitacion.fecha)}
          </p>
        </div>
        {puedeGestionar && !capacitacion.anulada && !editando && !anulando && (
          <div className="flex gap-2">
            <button type="button" className={CLASE_BOTON_SECUNDARIO} onClick={() => { setOk(null); setEditando(true) }}>
              Editar
            </button>
            <button type="button" className={CLASE_BOTON_PELIGRO} onClick={() => { setOk(null); setAnulando(true) }}>
              Anular
            </button>
          </div>
        )}
      </div>

      <Aviso error={error} ok={ok} />

      {capacitacion.anulada && (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          Anulada el {formatearFecha(capacitacion.anuladaEn)}
          {capacitacion.anuladaPor ? ` por ${capacitacion.anuladaPor.nombre}` : ''}. Motivo: {capacitacion.motivoAnulacion}. Ya no se edita ni admite documentos nuevos, y no cuenta en los totales ni en los reportes.
        </p>
      )}

      {anulando && (
        <form onSubmit={anular} className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-800">La capacitación no se borra: queda anulada con su motivo y deja de contar. Sus soportes se conservan.</p>
          <input aria-label="Motivo de la anulación" required minLength={5} maxLength={300} placeholder="Motivo (mínimo 5 letras)" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={CLASE_INPUT} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" disabled={enviando} className={CLASE_BOTON_PELIGRO}>
              {enviando ? 'Anulando…' : 'Anular capacitación'}
            </button>
            <button type="button" onClick={() => setAnulando(false)} className={CLASE_BOTON_SECUNDARIO}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {editando ? (
        <FormularioCapacitacionExterna
          inicial={capacitacion}
          onGuardada={() => {
            setEditando(false)
            setOk('Capacitación guardada.')
            cargar()
          }}
          onCancelar={() => setEditando(false)}
        />
      ) : (
        <Seccion titulo="Datos de la capacitación">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
            <Dato etiqueta="Fecha">{formatearFecha(capacitacion.fecha)}</Dato>
            <Dato etiqueta="Entidad o empresa">{capacitacion.entidad}</Dato>
            <Dato etiqueta="Capacitador">{capacitacion.capacitador}</Dato>
            <Dato etiqueta="Horas">{formatearDecimalSst(capacitacion.horas)}</Dato>
            <Dato etiqueta="Asistentes">{capacitacion.asistentes ?? '—'}</Dato>
            <Dato etiqueta="Registrada por">{capacitacion.creadaPor.nombre}</Dato>
          </dl>
          {capacitacion.observaciones && <p className="mt-3 text-sm text-slate-600">{capacitacion.observaciones}</p>}
        </Seccion>
      )}

      <Seccion titulo="Soportes de la capacitación" descripcion="Adjunta el listado de asistencia, el certificado o las fotos (PDF, PNG o JPG, hasta 10 MB). Se conservan siempre: no se borran.">
        <AdjuntosSst ruta="capacitaciones-externas" registroId={id} documentos={capacitacion.documentos} puedeAdjuntar={puedeGestionar && !capacitacion.anulada} onCambio={cargar} etiquetaAdjuntar="Adjuntar soporte" />
      </Seccion>
    </div>
  )
}
