import { useState, type FormEvent } from 'react'
import { actualizarDatosSst, type ActualizarDatosSstPayload, type FichaTrabajadorSst, type SexoTrabajador } from '../../lib/api'
import { fechaParaInput } from '../../lib/formato'
import { ETIQUETA_SEXO } from '../../lib/seguridadSocial'
import { Aviso, CLASE_BOTON, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Campo, Seccion } from '../formulario'
import { DatosPersonales } from './DatosPersonales'

interface Props {
  ficha: FichaTrabajadorSst
  // Quien gestiona SST corrige los datos personales y de contacto; los demás solo los consultan.
  puedeGestionar: boolean
  onCambio: () => void
}

// Datos del trabajador para el módulo SST (CC-11, RF-PER-31). Solo datos personales y de contacto: el salario, el valor día,
// los datos bancarios, la fecha de ingreso, el tipo de contrato y el documento se cambian desde nómina.
export function EditarDatosSst({ ficha, puedeGestionar, onCambio }: Props) {
  const [editando, setEditando] = useState(false)

  return (
    <Seccion
      titulo="Datos del trabajador"
      acciones={
        puedeGestionar && !editando ? (
          <button type="button" className={CLASE_BOTON_SECUNDARIO} onClick={() => setEditando(true)}>
            Corregir datos
          </button>
        ) : undefined
      }
    >
      {editando ? (
        <Formulario
          ficha={ficha}
          onListo={() => {
            setEditando(false)
            onCambio()
          }}
          onCancelar={() => setEditando(false)}
        />
      ) : (
        <DatosPersonales trabajador={ficha} />
      )}
    </Seccion>
  )
}

function Formulario({ ficha, onListo, onCancelar }: { ficha: FichaTrabajadorSst; onListo: () => void; onCancelar: () => void }) {
  const [nombres, setNombres] = useState(ficha.nombres ?? '')
  const [apellidos, setApellidos] = useState(ficha.apellidos ?? '')
  const [fechaNacimiento, setFechaNacimiento] = useState(ficha.fechaNacimiento ? fechaParaInput(ficha.fechaNacimiento) : '')
  const [sexo, setSexo] = useState<SexoTrabajador | ''>(ficha.sexo ?? '')
  const [cargo, setCargo] = useState(ficha.cargo)
  const [area, setArea] = useState(ficha.area ?? '')
  const [celular, setCelular] = useState(ficha.celular ?? '')
  const [telefono, setTelefono] = useState(ficha.telefono ?? '')
  const [email, setEmail] = useState(ficha.email ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Solo se envía lo que cambió. En los textos opcionales, vaciar el campo borra el dato.
  function cambios(): ActualizarDatosSstPayload {
    const payload: ActualizarDatosSstPayload = {}
    const textos = { nombres, apellidos, area, celular, telefono, email } as const
    const actuales = { nombres: ficha.nombres, apellidos: ficha.apellidos, area: ficha.area, celular: ficha.celular, telefono: ficha.telefono, email: ficha.email }
    for (const campo of Object.keys(textos) as (keyof typeof textos)[]) {
      if (textos[campo].trim() !== (actuales[campo] ?? '')) payload[campo] = textos[campo].trim()
    }
    if (cargo.trim() !== ficha.cargo && cargo.trim()) payload.cargo = cargo.trim()
    if (fechaNacimiento && fechaNacimiento !== (ficha.fechaNacimiento ? fechaParaInput(ficha.fechaNacimiento) : '')) payload.fechaNacimiento = fechaNacimiento
    if (sexo && sexo !== ficha.sexo) payload.sexo = sexo
    return payload
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const payload = cambios()
    if (Object.keys(payload).length === 0) {
      setError('No hay cambios para guardar')
      return
    }
    setEnviando(true)
    try {
      await actualizarDatosSst(ficha.id, payload)
      onListo()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los datos')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Aviso error={error} />
      <p className="mb-3 text-sm text-slate-500">
        Aquí se corrigen los datos personales y de contacto. El documento, la fecha de ingreso, el tipo de contrato y los datos de pago los cambia nómina.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo id="sst-nombres" etiqueta="Nombres">
          <input id="sst-nombres" value={nombres} maxLength={80} onChange={(e) => setNombres(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-apellidos" etiqueta="Apellidos">
          <input id="sst-apellidos" value={apellidos} maxLength={80} onChange={(e) => setApellidos(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-nacimiento" etiqueta="Fecha de nacimiento">
          <input id="sst-nacimiento" type="date" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-sexo" etiqueta="Sexo">
          <select id="sst-sexo" value={sexo} onChange={(e) => setSexo(e.target.value as SexoTrabajador | '')} className={CLASE_INPUT}>
            <option value="">Sin indicar</option>
            {(Object.keys(ETIQUETA_SEXO) as SexoTrabajador[]).map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETA_SEXO[valor]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="sst-cargo" etiqueta="Cargo">
          <input id="sst-cargo" required minLength={2} value={cargo} onChange={(e) => setCargo(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-area" etiqueta="Área">
          <input id="sst-area" value={area} maxLength={80} onChange={(e) => setArea(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-celular" etiqueta="Celular">
          <input id="sst-celular" type="tel" value={celular} maxLength={30} onChange={(e) => setCelular(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-telefono" etiqueta="Teléfono">
          <input id="sst-telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} className={CLASE_INPUT} />
        </Campo>
        <Campo id="sst-email" etiqueta="Correo">
          <input id="sst-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={CLASE_INPUT} />
        </Campo>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={enviando} className={CLASE_BOTON}>
          {enviando ? 'Guardando…' : 'Guardar datos'}
        </button>
        <button type="button" onClick={onCancelar} className={CLASE_BOTON_SECUNDARIO}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
