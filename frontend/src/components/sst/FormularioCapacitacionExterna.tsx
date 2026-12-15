import { useState, type FormEvent } from 'react'
import { actualizarCapacitacionExterna, crearCapacitacionExterna, type CapacitacionExterna, type DatosCapacitacionExterna } from '../../lib/api'
import { fechaParaInput, hoyEnBogota } from '../../lib/formato'
import { aNumero } from '../../lib/seguridadSocial'
import { Aviso, CLASE_BOTON, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Campo } from '../formulario'

interface Props {
  // Con una capacitación, el formulario la edita; sin ella, registra una nueva.
  inicial?: Omit<CapacitacionExterna, 'documentos'>
  // Entidades que ya se usaron: se ofrecen como sugerencia para no escribir "ARL" de tres maneras.
  entidadesUsadas?: string[]
  onGuardada: (capacitacion: CapacitacionExterna) => void
  onCancelar: () => void
}

const textoNumero = (valor: string | number | null | undefined) => (valor === null || valor === undefined ? '' : String(Number(valor)).replace('.', ','))

// Capacitación dictada por una entidad externa, como la ARL (RF-SST-24): lo que ya ocurrió, con quién la dictó y su soporte.
// No tiene estado ni alertas. Los soportes (listado, certificado, fotos) se adjuntan después, en el detalle.
export function FormularioCapacitacionExterna({ inicial, entidadesUsadas = [], onGuardada, onCancelar }: Props) {
  const [fecha, setFecha] = useState(inicial ? fechaParaInput(inicial.fecha) : '')
  const [tema, setTema] = useState(inicial?.tema ?? '')
  const [capacitador, setCapacitador] = useState(inicial?.capacitador ?? '')
  const [entidad, setEntidad] = useState(inicial?.entidad ?? '')
  const [horas, setHoras] = useState(textoNumero(inicial?.horas))
  const [asistentes, setAsistentes] = useState(inicial?.asistentes === null || inicial?.asistentes === undefined ? '' : String(inicial.asistentes))
  const [observaciones, setObservaciones] = useState(inicial?.observaciones ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      const datos: DatosCapacitacionExterna = {
        fecha,
        tema: tema.trim(),
        capacitador: capacitador.trim(),
        entidad: entidad.trim(),
        // Al editar, null borra el dato; al crear, se omite.
        horas: horas.trim() === '' ? (inicial ? null : undefined) : aNumero(horas),
        asistentes: asistentes.trim() === '' ? (inicial ? null : undefined) : Number(asistentes),
        observaciones: observaciones.trim() === '' ? (inicial ? null : undefined) : observaciones.trim(),
      }
      onGuardada(inicial ? await actualizarCapacitacionExterna(inicial.id, datos) : await crearCapacitacionExterna(datos))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la capacitación')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="text-base font-semibold text-slate-900">{inicial ? 'Editar capacitación externa' : 'Registrar capacitación externa'}</h3>
      <Aviso error={error} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo id="ext-fecha" etiqueta="Fecha en que se dictó">
          <input id="ext-fecha" type="date" required max={hoyEnBogota()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="ext-entidad" etiqueta="Entidad o empresa que la dictó" ayuda="Por ejemplo la ARL, el SENA o la caja de compensación.">
          <input id="ext-entidad" required minLength={2} maxLength={120} list="entidades-externas" value={entidad} onChange={(e) => setEntidad(e.target.value)} className={CLASE_INPUT} />
          <datalist id="entidades-externas">
            {entidadesUsadas.map((e) => (
              <option key={e} value={e} />
            ))}
          </datalist>
        </Campo>
        <Campo id="ext-capacitador" etiqueta="Capacitador" ayuda="La persona que la dictó.">
          <input id="ext-capacitador" required minLength={2} maxLength={120} value={capacitador} onChange={(e) => setCapacitador(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="ext-tema" etiqueta="Tema">
          <input id="ext-tema" required minLength={3} maxLength={200} value={tema} onChange={(e) => setTema(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="ext-horas" etiqueta="Horas (opcional)">
          <input id="ext-horas" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="ext-asistentes" etiqueta="Asistentes (opcional)" ayuda="Cuántas personas asistieron.">
          <input id="ext-asistentes" type="number" min={0} max={10000} value={asistentes} onChange={(e) => setAsistentes(e.target.value)} className={CLASE_INPUT} />
        </Campo>
      </div>
      <Campo id="ext-observaciones" etiqueta="Observaciones (opcional)">
        <textarea id="ext-observaciones" rows={2} maxLength={500} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={CLASE_INPUT} />
      </Campo>
      {!inicial && <p className="text-xs text-slate-500">Al guardar podrás adjuntar el listado de asistencia, el certificado o las fotos.</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={enviando} className={CLASE_BOTON}>
          {enviando ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Registrar capacitación'}
        </button>
        <button type="button" onClick={onCancelar} className={CLASE_BOTON_SECUNDARIO}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
