import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso, CLASE_BOTON, CLASE_BOTON_SECUNDARIO, Insignia, Seccion } from '../components/formulario'
import { FormularioCapacitacionExterna } from '../components/sst/FormularioCapacitacionExterna'
import { SubpestanasCapacitaciones } from '../components/sst/SubpestanasCapacitaciones'
import { useAuth } from '../contexts/AuthContext'
import { listarCapacitacionesExternas, type RespuestaCapacitacionesExternas } from '../lib/api'
import { formatearFecha } from '../lib/formato'
import { PERMISOS } from '../lib/permisos'
import { formatearDecimalSst } from '../lib/sst'

function Tarjeta({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{titulo}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{valor}</p>
    </div>
  )
}

// Capacitaciones dictadas por entidades externas, como la ARL (RF-SST-24 a 26): fecha, capacitador, entidad y sus soportes.
export function SstCapacitacionesExternasPage() {
  const { tiene } = useAuth()
  const navegar = useNavigate()
  const puedeGestionar = tiene(PERMISOS.SST_GESTIONAR)

  const [anio, setAnio] = useState(() => new Date().getFullYear())
  const [incluirAnuladas, setIncluirAnuladas] = useState(false)
  const [datos, setDatos] = useState<RespuestaCapacitacionesExternas | null>(null)
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(() => {
    listarCapacitacionesExternas({ anio, incluirAnuladas })
      .then((respuesta) => {
        setDatos(respuesta)
        setError(null)
      })
      .catch((err: Error) => setError(err.message))
  }, [anio, incluirAnuladas])

  useEffect(cargar, [cargar])

  return (
    <div className="space-y-6">
      <SubpestanasCapacitaciones />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="anio-ext" className="block text-xs text-slate-500">
            Año
          </label>
          <div className="mt-1 flex items-center gap-1">
            <button type="button" aria-label="Año anterior" className={CLASE_BOTON_SECUNDARIO} onClick={() => setAnio(anio - 1)}>
              ‹
            </button>
            <input id="anio-ext" type="number" min={2000} max={2100} value={anio} onChange={(e) => setAnio(Number(e.target.value) || anio)} className="w-24 rounded-md border border-slate-300 px-2 py-2 text-center text-sm" />
            <button type="button" aria-label="Año siguiente" className={CLASE_BOTON_SECUNDARIO} onClick={() => setAnio(anio + 1)}>
              ›
            </button>
          </div>
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
          <input type="checkbox" checked={incluirAnuladas} onChange={(e) => setIncluirAnuladas(e.target.checked)} className="h-4 w-4" />
          Mostrar las anuladas
        </label>
        {puedeGestionar && !creando && (
          <button type="button" className={`${CLASE_BOTON} sm:ml-auto`} onClick={() => setCreando(true)}>
            Registrar capacitación externa
          </button>
        )}
      </div>

      <Aviso error={error} />

      {creando && (
        <FormularioCapacitacionExterna
          entidadesUsadas={datos?.entidadesUsadas}
          onGuardada={(c) => navegar(`/sst/capacitaciones/externas/${c.id}`)}
          onCancelar={() => setCreando(false)}
        />
      )}

      {datos && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tarjeta titulo="Capacitaciones del año" valor={String(datos.resumen.total)} />
          <Tarjeta titulo="Horas" valor={formatearDecimalSst(datos.resumen.horas)} />
          <Tarjeta titulo="Asistentes" valor={datos.resumen.asistentes.toLocaleString('es-CO')} />
          <Tarjeta titulo="Entidades" valor={String(datos.resumen.entidades)} />
        </div>
      )}

      <Seccion titulo={`Capacitaciones dictadas por entidades externas ${anio}`} descripcion="Lo que dictan la ARL y otras entidades. No tiene alertas ni cuenta en la cobertura del plan. Abre una para adjuntar el listado de asistencia, el certificado o las fotos.">
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Fecha</th>
                <th className="px-3 py-2 font-medium">Tema</th>
                <th className="px-3 py-2 font-medium">Entidad</th>
                <th className="px-3 py-2 font-medium">Capacitador</th>
                <th className="px-3 py-2 font-medium">Horas</th>
                <th className="px-3 py-2 font-medium">Asistentes</th>
                <th className="px-3 py-2 font-medium">Soportes</th>
              </tr>
            </thead>
            <tbody>
              {datos && datos.capacitaciones.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                    No hay capacitaciones externas registradas en {anio}.
                  </td>
                </tr>
              )}
              {datos?.capacitaciones.map((c) => (
                <tr key={c.id} className={`border-b border-slate-100 align-top last:border-0 ${c.anulada ? 'bg-slate-50 text-slate-400' : ''}`}>
                  <td className="whitespace-nowrap px-3 py-2">{formatearFecha(c.fecha)}</td>
                  <td className="px-3 py-2">
                    <Link to={`/sst/capacitaciones/externas/${c.id}`} className="font-medium text-blue-600 hover:underline">
                      {c.tema}
                    </Link>
                    {c.anulada && (
                      <span className="ml-2">
                        <Insignia tono="gris">Anulada</Insignia>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">{c.entidad}</td>
                  <td className="px-3 py-2">{c.capacitador}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatearDecimalSst(c.horas)}</td>
                  <td className="px-3 py-2">{c.asistentes ?? '—'}</td>
                  <td className="px-3 py-2">{c.documentos ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>
    </div>
  )
}
