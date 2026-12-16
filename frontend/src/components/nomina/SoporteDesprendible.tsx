import { useRef, useState, type FormEvent } from 'react'
import { CLASE_BOTON, CLASE_BOTON_SECUNDARIO, CLASE_INPUT } from '../formulario'
import { abrirSoporteDesprendible, adjuntarSoporteDesprendible, anularSoporteDesprendible } from '../../lib/api'
import { formatearFecha, hoyEnBogota } from '../../lib/formato'

interface Props {
  desprendibleId: string
  /** El soporte firmado vigente, si ya se adjuntó. */
  soporte?: { fechaFirma: string; nombreOriginal: string }
  /** Quien puede adjuntar y anular (nomina.gestionar). Quien solo consulta puede abrir el soporte. */
  puedeGestionar: boolean
  onCambio: () => void
  onError: (mensaje: string) => void
}

type Modo = 'ninguno' | 'adjuntar' | 'anular'

// CC-14 (RF-PER-34): el estado de firma de un desprendible y lo que se puede hacer con él: adjuntar el desprendible firmado (PDF
// o foto), abrirlo, o anularlo con motivo si era el equivocado.
export function SoporteDesprendible({ desprendibleId, soporte, puedeGestionar, onCambio, onError }: Props) {
  const [modo, setModo] = useState<Modo>('ninguno')
  const [fechaFirma, setFechaFirma] = useState(hoyEnBogota())
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  async function ejecutar(accion: () => Promise<unknown>) {
    setEnviando(true)
    try {
      await accion()
      setModo('ninguno')
      setMotivo('')
      onCambio()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo completar la acción')
    } finally {
      setEnviando(false)
    }
  }

  function adjuntar(evento: FormEvent) {
    evento.preventDefault()
    const archivo = entrada.current?.files?.[0]
    if (!archivo) return onError('Elige el archivo del desprendible firmado (PDF, PNG o JPG)')
    void ejecutar(() => adjuntarSoporteDesprendible(desprendibleId, archivo, fechaFirma))
  }

  function anular(evento: FormEvent) {
    evento.preventDefault()
    if (motivo.trim().length < 10) return onError('Explica el motivo con al menos 10 caracteres')
    void ejecutar(() => anularSoporteDesprendible(desprendibleId, motivo.trim()))
  }

  return (
    <div className="mt-2 rounded-md bg-slate-50 p-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {soporte ? (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Firmado el {formatearFecha(soporte.fechaFirma)}</span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Por firmar</span>
        )}
        {soporte && (
          <button type="button" onClick={() => abrirSoporteDesprendible(desprendibleId).catch((err: Error) => onError(err.message))} className="text-blue-600 hover:underline">
            Ver desprendible firmado
          </button>
        )}
        {puedeGestionar && modo === 'ninguno' && !soporte && (
          <button type="button" onClick={() => setModo('adjuntar')} className="text-blue-600 hover:underline">
            Adjuntar firmado
          </button>
        )}
        {puedeGestionar && modo === 'ninguno' && soporte && (
          <button type="button" onClick={() => setModo('anular')} className="text-red-600 hover:underline">
            Anular soporte
          </button>
        )}
      </div>

      {modo === 'adjuntar' && (
        <form onSubmit={adjuntar} className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end">
          <div>
            <label htmlFor={`firma-${desprendibleId}`} className="block text-xs text-slate-500">
              Día en que firmó
            </label>
            <input id={`firma-${desprendibleId}`} type="date" required max={hoyEnBogota()} value={fechaFirma} onChange={(e) => setFechaFirma(e.target.value)} className={CLASE_INPUT} />
          </div>
          <div>
            <label htmlFor={`archivo-${desprendibleId}`} className="block text-xs text-slate-500">
              Desprendible firmado (PDF, PNG o JPG, hasta 10 MB)
            </label>
            <input id={`archivo-${desprendibleId}`} ref={entrada} type="file" required accept="application/pdf,image/png,image/jpeg" className="block w-full text-sm" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={enviando} className={CLASE_BOTON}>
              {enviando ? 'Guardando...' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setModo('ninguno')} className={CLASE_BOTON_SECUNDARIO}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {modo === 'anular' && (
        <form onSubmit={anular} className="mt-2 space-y-2">
          <p className="text-xs text-slate-600">El soporte no se borra: queda anulado con su motivo y el pago vuelve a "Por firmar". Después podrás adjuntar el correcto.</p>
          <label htmlFor={`motivo-${desprendibleId}`} className="block text-xs text-slate-500">
            Motivo de la anulación
          </label>
          <textarea id={`motivo-${desprendibleId}`} rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={CLASE_INPUT} />
          <div className="flex gap-2">
            <button type="submit" disabled={enviando} className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
              {enviando ? 'Anulando...' : 'Anular soporte'}
            </button>
            <button type="button" onClick={() => setModo('ninguno')} className={CLASE_BOTON_SECUNDARIO}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
