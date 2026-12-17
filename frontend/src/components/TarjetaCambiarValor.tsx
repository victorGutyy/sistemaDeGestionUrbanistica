import { useState, type FormEvent } from 'react'
import { cambiarValorDeVenta, type Cuota, type RespuestaCambiarValor } from '../lib/api'
import { formatearCOP } from '../lib/formato'
import { etiquetaCuota } from '../lib/ventas'
import { Aviso, CLASE_BOTON, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Campo } from './formulario'

interface Props {
  ventaId: string
  valorTotal: string
  cuotas: Cuota[]
  // Solo una venta activa, y solo con el permiso de cambiar el valor de una venta.
  puedeCambiar: boolean
  // Se llama después de guardar, para recargar la venta (el valor, las cuotas y los avisos cambian).
  onCambio: () => void
}

const soloDigitos = (texto: string) => texto.replace(/\D/g, '')

// Cambiar el valor total de una venta ya registrada (CC-15, RF-VEN-18): el trato cambió después de registrarla (por ejemplo, el lote
// subió con el avance de la obra). Por defecto la diferencia se reparte en partes iguales entre las cuotas que faltan y no tienen pagos;
// se puede repartir a mano. Una cuota pagada no cambia y ninguna con pagos queda por debajo de lo pagado.
export function TarjetaCambiarValor({ ventaId, valorTotal, cuotas, puedeCambiar, onCambio }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [nuevoValor, setNuevoValor] = useState('')
  const [motivo, setMotivo] = useState('')
  // Valor de cada cuota cuando se reparte a mano (null = reparto en partes iguales, que calcula el servidor).
  const [aMano, setAMano] = useState<Record<number, string> | null>(null)
  const [vista, setVista] = useState<RespuestaCambiarValor | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  if (!puedeCambiar || cuotas.length === 0) return null

  const actual = Number(valorTotal)
  const nuevo = Number(nuevoValor) || 0
  const pagado = cuotas.reduce((suma, c) => suma + Number(c.pagado ?? 0), 0)
  const editables = cuotas.filter((c) => c.estado !== 'PAGADA').sort((a, b) => a.numero - b.numero)
  const valorDe = (c: Cuota) => (aMano && aMano[c.numero] !== undefined && aMano[c.numero] !== '' ? Number(aMano[c.numero]) : Number(c.valor))
  const sumaManual = cuotas.reduce((suma, c) => suma + valorDe(c), 0)
  const faltaRepartir = aMano ? nuevo - sumaManual : 0
  const valido = nuevo > 0 && nuevo !== actual && motivo.trim().length >= 10 && (!aMano || faltaRepartir === 0)

  const datos = (soloVistaPrevia: boolean) => ({
    motivo: motivo.trim(),
    nuevoValorTotal: String(nuevo),
    valoresCuotas: aMano ? editables.filter((c) => valorDe(c) !== Number(c.valor)).map((c) => ({ numero: c.numero, valor: String(valorDe(c)) })) : undefined,
    soloVistaPrevia,
  })

  function cerrar() {
    setAbierto(false)
    setNuevoValor('')
    setMotivo('')
    setAMano(null)
    setVista(null)
    setError(null)
  }

  async function verCambios(evento: FormEvent) {
    evento.preventDefault()
    setTrabajando(true)
    setError(null)
    try {
      setVista(await cambiarValorDeVenta(ventaId, datos(true)))
    } catch (err) {
      setVista(null)
      setError(err instanceof Error ? err.message : 'No se pudo calcular el cambio')
    } finally {
      setTrabajando(false)
    }
  }

  async function guardar() {
    setTrabajando(true)
    setError(null)
    try {
      const respuesta = await cambiarValorDeVenta(ventaId, datos(false))
      cerrar()
      setOk(`El valor de la venta cambió de ${formatearCOP(respuesta.valorAntes)} a ${formatearCOP(respuesta.valorDespues)}.`)
      onCambio()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cambio')
    } finally {
      setTrabajando(false)
    }
  }

  // Pasar a repartir a mano: se parte de lo que calculó el servidor en la vista previa (o de los valores de hoy).
  async function repartirAMano() {
    setTrabajando(true)
    setError(null)
    try {
      const calculo = vista ?? (await cambiarValorDeVenta(ventaId, datos(true)))
      const base: Record<number, string> = Object.fromEntries(editables.map((c) => [c.numero, String(c.valor)]))
      for (const cambio of calculo.cambios) base[cambio.numero] = cambio.valorDespues
      setAMano(base)
      setVista(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo calcular el reparto')
    } finally {
      setTrabajando(false)
    }
  }

  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Cambiar el valor de la venta</h3>
          <p className="text-xs text-slate-500">Si el trato cambió después de registrarla (por ejemplo, el lote subió con el avance de la obra). Valor actual: {formatearCOP(valorTotal)}.</p>
        </div>
        {!abierto && (
          <button type="button" onClick={() => { setOk(null); setAbierto(true) }} className={CLASE_BOTON_SECUNDARIO}>
            Cambiar el valor
          </button>
        )}
      </div>
      {ok && !abierto && <p className="mt-2 text-sm text-green-700">{ok}</p>}

      {abierto && (
        <form onSubmit={verCambios} className="mt-3 space-y-3">
          <Aviso error={error} />
          <Campo id="cvNuevoValor" etiqueta="Nuevo valor total de la venta (pesos)" ayuda={pagado > 0 ? `El cliente ya pagó ${formatearCOP(pagado)}: el nuevo valor debe ser mayor.` : undefined}>
            <input
              id="cvNuevoValor"
              inputMode="numeric"
              value={nuevoValor}
              onChange={(e) => { setVista(null); setNuevoValor(soloDigitos(e.target.value)) }}
              className={CLASE_INPUT}
            />
            {nuevo > 0 && nuevo !== actual && (
              <p className="mt-1 text-xs text-slate-500">
                {formatearCOP(nuevo)} · {nuevo > actual ? 'sube' : 'baja'} {formatearCOP(Math.abs(nuevo - actual))}
              </p>
            )}
          </Campo>
          <Campo id="cvMotivo" etiqueta="Motivo del cambio" ayuda="Mínimo 10 caracteres. Queda en la auditoría.">
            <textarea id="cvMotivo" rows={2} maxLength={500} value={motivo} onChange={(e) => { setVista(null); setMotivo(e.target.value) }} className={CLASE_INPUT} />
          </Campo>

          {aMano && (
            <div className="rounded-md border border-slate-200 bg-white">
              <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
                Reparte a mano: las cuotas deben sumar el nuevo valor. Una cuota con pagos no puede quedar por debajo de lo ya pagado; las pagadas no se tocan.
              </p>
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
                {editables.map((cuota) => (
                  <li key={cuota.numero} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                    <div className="min-w-0">
                      <p className="text-slate-800">{etiquetaCuota(cuota.numero)}</p>
                      {Number(cuota.pagado ?? 0) > 0 && <p className="text-xs text-slate-500">Pagado {formatearCOP(cuota.pagado ?? 0)}</p>}
                    </div>
                    <input
                      inputMode="numeric"
                      aria-label={`Valor de la ${etiquetaCuota(cuota.numero)}`}
                      value={aMano[cuota.numero] ?? ''}
                      onChange={(e) => { setVista(null); setAMano({ ...aMano, [cuota.numero]: soloDigitos(e.target.value) }) }}
                      className="w-36 rounded-md border border-slate-300 px-2 py-1 text-right text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </li>
                ))}
              </ul>
              <p className={`border-t border-slate-100 px-3 py-2 text-sm ${faltaRepartir === 0 ? 'text-green-700' : 'text-amber-700'}`}>
                Las cuotas suman <strong>{formatearCOP(sumaManual)}</strong> y deben sumar <strong>{formatearCOP(nuevo)}</strong>.{' '}
                {faltaRepartir === 0 ? 'Cuadra.' : `${faltaRepartir > 0 ? 'Faltan' : 'Sobran'} ${formatearCOP(Math.abs(faltaRepartir))} por distribuir.`}
              </p>
            </div>
          )}

          {vista && (
            <div className="rounded-md border border-blue-200 bg-white">
              <p className="border-b border-blue-100 px-3 py-2 text-sm font-medium text-slate-700">
                La venta pasaría de {formatearCOP(vista.valorAntes)} a <strong className="text-slate-900">{formatearCOP(vista.valorDespues)}</strong>
              </p>
              <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
                {vista.cambios.map((cambio) => (
                  <li key={cambio.cuotaId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                    <span className="text-slate-800">{etiquetaCuota(cambio.numero)}</span>
                    <span className="text-slate-600">
                      {formatearCOP(cambio.valorAntes)} → <strong className="text-slate-900">{formatearCOP(cambio.valorDespues)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="border-t border-blue-100 px-3 py-2 text-xs text-slate-500">
                {aMano ? 'Repartido a mano.' : 'La diferencia se repartió en partes iguales entre las cuotas que faltan y no tienen pagos.'} Los recibos ya emitidos no cambian, y el precio del lote en su
                ficha tampoco.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={trabajando || !valido} className={vista ? CLASE_BOTON_SECUNDARIO : CLASE_BOTON}>
              {trabajando && !vista ? 'Calculando...' : 'Ver cambios'}
            </button>
            {vista && (
              <button type="button" onClick={() => void guardar()} disabled={trabajando} className={CLASE_BOTON}>
                {trabajando ? 'Guardando...' : 'Guardar el nuevo valor'}
              </button>
            )}
            {!aMano && (
              <button type="button" onClick={() => void repartirAMano()} disabled={trabajando || !valido} className={CLASE_BOTON_SECUNDARIO}>
                Repartir a mano
              </button>
            )}
            <button type="button" onClick={cerrar} disabled={trabajando} className={CLASE_BOTON_SECUNDARIO}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
