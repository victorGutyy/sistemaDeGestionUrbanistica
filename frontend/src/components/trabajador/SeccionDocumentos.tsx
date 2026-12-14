import { useRef, useState, type FormEvent } from 'react'
import { abrirDocumentoTrabajador, anularDocumentoTrabajador, editarDocumentoTrabajador, subirDocumentoTrabajador, type DocumentoTrabajador, type TipoDocumentoTrabajador } from '../../lib/api'
import { formatearFecha } from '../../lib/formato'
import { ETIQUETA_TIPO_DOCUMENTO_TRABAJADOR, tamanoLegible } from '../../lib/seguridadSocial'
import { Aviso, CLASE_BOTON, CLASE_BOTON_PELIGRO, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Campo, Seccion } from '../formulario'

const TAMANO_MAXIMO = 10 * 1024 * 1024

interface Props {
  trabajadorId: string
  documentos: DocumentoTrabajador[]
  // Qué tipos puede adjuntar quien mira la pantalla (según sus permisos). Vacío = solo consulta.
  tiposPermitidos: TipoDocumentoTrabajador[]
  onCambio: () => void
}

type Accion = { modo: 'corregir' | 'anular'; documentoId: string }

// Documentos del trabajador (RF-PER-06): certificados de afiliación, autorización de datos, contrato. Se abren con la
// sesión (no hay enlaces públicos) y no se borran: uno subido por error se anula con motivo (CC-12, RF-PER-33) y se
// adjunta el correcto. Un documento anulado queda en su propia lista y ya no se abre.
export function SeccionDocumentos({ trabajadorId, documentos, tiposPermitidos, onCambio }: Props) {
  const [accion, setAccion] = useState<Accion | null>(null)
  const vigentes = documentos.filter((d) => !d.anuladoEn)
  const anulados = documentos.filter((d) => d.anuladoEn)
  const entrada = useRef<HTMLInputElement>(null)
  const [tipo, setTipo] = useState<TipoDocumentoTrabajador>(tiposPermitidos[0] ?? 'CERTIFICADO_AFILIACION')
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  async function abrir(documento: DocumentoTrabajador) {
    setError(null)
    try {
      await abrirDocumentoTrabajador(trabajadorId, documento.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el documento')
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setOk(null)
    if (!archivo) {
      setError('Elige el archivo que vas a adjuntar')
      return
    }
    if (archivo.size > TAMANO_MAXIMO) {
      setError('El archivo pesa más de 10 MB')
      return
    }
    setEnviando(true)
    try {
      await subirDocumentoTrabajador(trabajadorId, archivo, tipo, descripcion.trim() || undefined)
      setOk('Documento adjuntado')
      setArchivo(null)
      setDescripcion('')
      if (entrada.current) entrada.current.value = ''
      onCambio()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo adjuntar el documento')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Seccion titulo="Documentos" descripcion="Certificados de afiliación, autorización de datos y otros soportes. No se borran: si subiste uno por error, anúlalo y adjunta el correcto.">
      <Aviso error={error} ok={ok} />
      <ul className="divide-y divide-slate-100">
        {vigentes.length === 0 && <li className="py-3 text-sm text-slate-400">Todavía no hay documentos adjuntos.</li>}
        {vigentes.map((documento) => {
          const puedeModificar = tiposPermitidos.includes(documento.tipo)
          return (
            <li key={documento.id} className="py-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{documento.nombreOriginal}</p>
                  <p className="text-xs text-slate-500">
                    {ETIQUETA_TIPO_DOCUMENTO_TRABAJADOR[documento.tipo]} · {tamanoLegible(documento.tamano)} · {formatearFecha(documento.createdAt)}
                    {documento.subidoPor && ` · ${documento.subidoPor.nombre}`}
                  </p>
                  {documento.descripcion && <p className="text-xs text-slate-500">{documento.descripcion}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={CLASE_BOTON_SECUNDARIO} onClick={() => void abrir(documento)}>
                    Abrir
                  </button>
                  {puedeModificar && (
                    <>
                      <button type="button" className={CLASE_BOTON_SECUNDARIO} onClick={() => setAccion({ modo: 'corregir', documentoId: documento.id })}>
                        Corregir datos
                      </button>
                      <button type="button" className={CLASE_BOTON_PELIGRO} onClick={() => setAccion({ modo: 'anular', documentoId: documento.id })}>
                        Anular
                      </button>
                    </>
                  )}
                </div>
              </div>
              {accion?.documentoId === documento.id && accion.modo === 'corregir' && (
                <FormularioCorregirDocumento
                  trabajadorId={trabajadorId}
                  documento={documento}
                  tiposPermitidos={tiposPermitidos}
                  onListo={() => {
                    setAccion(null)
                    setOk('Datos del documento corregidos')
                    onCambio()
                  }}
                  onCancelar={() => setAccion(null)}
                />
              )}
              {accion?.documentoId === documento.id && accion.modo === 'anular' && (
                <FormularioAnularDocumento
                  trabajadorId={trabajadorId}
                  documento={documento}
                  onListo={() => {
                    setAccion(null)
                    setOk('Documento anulado. Ahora adjunta el correcto.')
                    onCambio()
                  }}
                  onCancelar={() => setAccion(null)}
                />
              )}
            </li>
          )
        })}
      </ul>

      {anulados.length > 0 && (
        <details className="mt-3 rounded-md border border-slate-200 px-3 py-2">
          <summary className="cursor-pointer text-sm text-slate-600">Documentos anulados ({anulados.length})</summary>
          <ul className="mt-2 divide-y divide-slate-100">
            {anulados.map((documento) => (
              <li key={documento.id} className="py-2">
                <p className="truncate text-sm text-slate-500 line-through">{documento.nombreOriginal}</p>
                <p className="text-xs text-slate-500">
                  {ETIQUETA_TIPO_DOCUMENTO_TRABAJADOR[documento.tipo]} · adjuntado el {formatearFecha(documento.createdAt)}
                  {documento.subidoPor && ` por ${documento.subidoPor.nombre}`}
                </p>
                <p className="text-xs text-red-700">
                  Anulado el {documento.anuladoEn ? formatearFecha(documento.anuladoEn) : ''}
                  {documento.anuladoPor && ` por ${documento.anuladoPor.nombre}`}: {documento.motivoAnulacion}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {tiposPermitidos.length > 0 && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo id="tipo-documento" etiqueta="Tipo de documento">
              <select id="tipo-documento" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumentoTrabajador)} className={CLASE_INPUT}>
                {tiposPermitidos.map((t) => (
                  <option key={t} value={t}>
                    {ETIQUETA_TIPO_DOCUMENTO_TRABAJADOR[t]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="archivo-documento" etiqueta="Archivo" ayuda="PDF, PNG o JPG de hasta 10 MB.">
              <input
                id="archivo-documento"
                ref={entrada}
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700"
              />
            </Campo>
          </div>
          <Campo id="descripcion-documento" etiqueta="Descripción (opcional)">
            <input id="descripcion-documento" maxLength={300} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={CLASE_INPUT} />
          </Campo>
          <button type="submit" disabled={enviando} className={`${CLASE_BOTON} w-full sm:w-auto`}>
            {enviando ? 'Adjuntando…' : 'Adjuntar documento'}
          </button>
        </form>
      )}
    </Seccion>
  )
}

// Corrige el tipo o la descripción; el archivo no cambia. Solo se envía lo que se modificó.
function FormularioCorregirDocumento({
  trabajadorId,
  documento,
  tiposPermitidos,
  onListo,
  onCancelar,
}: {
  trabajadorId: string
  documento: DocumentoTrabajador
  tiposPermitidos: TipoDocumentoTrabajador[]
  onListo: () => void
  onCancelar: () => void
}) {
  const [tipo, setTipo] = useState<TipoDocumentoTrabajador>(documento.tipo)
  const [descripcion, setDescripcion] = useState(documento.descripcion ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const payload: { tipo?: TipoDocumentoTrabajador; descripcion?: string } = {}
    if (tipo !== documento.tipo) payload.tipo = tipo
    if (descripcion.trim() !== (documento.descripcion ?? '')) payload.descripcion = descripcion.trim()
    if (Object.keys(payload).length === 0) {
      setError('Cambia el tipo o la descripción para poder guardar')
      return
    }
    setEnviando(true)
    try {
      await editarDocumentoTrabajador(trabajadorId, documento.id, payload)
      onListo()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo corregir el documento')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
      <Aviso error={error} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo id={`corregir-tipo-${documento.id}`} etiqueta="Tipo de documento" ayuda="El archivo no cambia. Si es otro archivo, anula este y adjunta el correcto.">
          <select id={`corregir-tipo-${documento.id}`} value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumentoTrabajador)} className={CLASE_INPUT}>
            {tiposPermitidos.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO_DOCUMENTO_TRABAJADOR[t]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id={`corregir-descripcion-${documento.id}`} etiqueta="Descripción (opcional)">
          <input id={`corregir-descripcion-${documento.id}`} maxLength={300} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={CLASE_INPUT} />
        </Campo>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={enviando} className={CLASE_BOTON}>
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancelar} className={CLASE_BOTON_SECUNDARIO}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

// Anula un documento subido por error: el motivo es obligatorio y el documento ya no se podrá abrir.
function FormularioAnularDocumento({
  trabajadorId,
  documento,
  onListo,
  onCancelar,
}: {
  trabajadorId: string
  documento: DocumentoTrabajador
  onListo: () => void
  onCancelar: () => void
}) {
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (motivo.trim().length < 3) {
      setError('Escribe el motivo de la anulación')
      return
    }
    setEnviando(true)
    try {
      await anularDocumentoTrabajador(trabajadorId, documento.id, motivo.trim())
      onListo()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo anular el documento')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
      <Aviso error={error} />
      <p className="mb-3 text-sm text-red-800">
        Vas a anular "{documento.nombreOriginal}". No se borra: queda en la lista de anulados con tu nombre y el motivo, pero ya no se podrá abrir. Después puedes adjuntar el documento correcto.
      </p>
      <Campo id={`anular-motivo-${documento.id}`} etiqueta="Motivo de la anulación">
        <input id={`anular-motivo-${documento.id}`} required maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por ejemplo: era el documento de otra persona" className={CLASE_INPUT} />
      </Campo>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={enviando} className={CLASE_BOTON_PELIGRO}>
          {enviando ? 'Anulando…' : 'Anular documento'}
        </button>
        <button type="button" onClick={onCancelar} className={CLASE_BOTON_SECUNDARIO}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
