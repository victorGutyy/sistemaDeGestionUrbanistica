import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CuentaYReferencia } from '../components/CuentaYReferencia'
import { OtrosPagosEditor } from '../components/nomina/OtrosPagosEditor'
import { Aviso, CLASE_BOTON, CLASE_BOTON_SECUNDARIO, CLASE_INPUT, Campo, Seccion } from '../components/formulario'
import {
  imprimirDesprendibles,
  liquidarQuincena,
  listarCuentasActivas,
  listarMediosPago,
  listarProyectos,
  obtenerTrabajador,
  type CuentaBancaria,
  type MedioPago,
  type MedioPagoConfig,
  type Proyecto,
  type ResultadoLiquidacion,
  type TrabajadorConPagos,
} from '../lib/api'
import { fechaParaInput, formatearCOP, formatearFecha, hoyEnBogota } from '../lib/formato'
import { aNumeroLiquidacion, calcularFila, diasDelPeriodo, errorOtrosPagos, lineaOtroPagoNueva, otrosPagosParaEnviar, quincenaDe, sumaOtrosPagos, type LineaOtroPago } from '../lib/liquidacion'

// Liquidar retiro (CC-14, RF-PER-35): el último pago de un trabajador retirado. Es un pago de nómina como los demás (cae en una
// obra, suma a su costo, sale en caja y tiene su desprendible), con los renglones de la liquidación (cesantías, vacaciones, prima,
// indemnización...) escritos con el valor que digita quien liquida: el sistema NO calcula prestaciones.

const soloDigitos = (texto: string) => texto.replace(/\D/g, '')
const soloNumero = (texto: string) => texto.replace(/[^\d.,]/g, '')

export function LiquidarRetiroPage() {
  const { id } = useParams<{ id: string }>()
  const [trabajador, setTrabajador] = useState<TrabajadorConPagos | null>(null)
  const [obras, setObras] = useState<Proyecto[]>([])
  const [mediosPago, setMediosPago] = useState<MedioPagoConfig[]>([])
  const [cuentas, setCuentas] = useState<CuentaBancaria[]>([])
  const [cargando, setCargando] = useState(true)

  const [proyectoId, setProyectoId] = useState('')
  const [periodoInicio, setPeriodoInicio] = useState('')
  const [periodoFin, setPeriodoFin] = useState('')
  const [fechaPago, setFechaPago] = useState(() => hoyEnBogota())
  const [medioPago, setMedioPago] = useState<MedioPago | ''>('')
  const [cuentaId, setCuentaId] = useState('')
  const [dias, setDias] = useState('')
  const [valorDia, setValorDia] = useState('')
  const [anticipo, setAnticipo] = useState('')
  const [descuento, setDescuento] = useState('')
  const [conceptos, setConceptos] = useState<LineaOtroPago[]>(() => [lineaOtroPagoNueva('LIQUIDACION_RETIRO')])
  const [observaciones, setObservaciones] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoLiquidacion | null>(null)
  const [imprimiendo, setImprimiendo] = useState(false)

  useEffect(() => {
    if (!id) return
    Promise.all([obtenerTrabajador(id), listarProyectos(), listarMediosPago(), listarCuentasActivas().catch(() => [] as CuentaBancaria[])])
      .then(([persona, proyectos, medios, cuentasActivas]) => {
        setTrabajador(persona)
        setObras(proyectos.filter((p) => p.estado === 'ACTIVO'))
        const activos = medios.filter((m) => m.activo)
        setMediosPago(activos)
        setMedioPago(activos[0]?.medio ?? '')
        setCuentas(cuentasActivas)
        setValorDia(persona.valorDia ? String(Number(persona.valorDia)) : '')
        // El período que se liquida: la quincena en que se retiró, hasta el día del retiro.
        const retiro = persona.fechaRetiro ? fechaParaInput(persona.fechaRetiro) : hoyEnBogota()
        setPeriodoInicio(quincenaDe(retiro).inicio)
        setPeriodoFin(retiro)
        // La fecha de pago no puede ser anterior al período: hoy, o el día del retiro si hoy es antes.
        setFechaPago((hoy) => (hoy < retiro ? retiro : hoy))
        // La obra donde tuvo su último pago, como sugerencia.
        const ultimaObra = persona.pagos.find((p) => p.proyectoId)?.proyectoId
        if (ultimaObra && proyectos.some((p) => p.id === ultimaObra && p.estado === 'ACTIVO')) setProyectoId(ultimaObra)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setCargando(false))
  }, [id])

  if (cargando) return <p className="text-sm text-slate-500">Cargando...</p>
  if (!trabajador) return <p className="text-sm text-red-600">{error ?? 'No se encontró al trabajador'}</p>

  const volver = (
    <Link to={`/trabajadores/${trabajador.id}`} className={CLASE_BOTON_SECUNDARIO}>
      Volver a la ficha
    </Link>
  )

  const pagoConRetiro = trabajador.pagos.find((pago) => pago.novedades.some((n) => n.tipo === 'LIQUIDACION_RETIRO'))
  if (trabajador.estado === 'ACTIVO') {
    return (
      <div className="max-w-3xl space-y-4">
        <Seccion titulo={`Liquidar retiro de ${trabajador.nombre}`}>
          <p className="text-sm text-slate-600">La liquidación por retiro solo se le paga a un trabajador retirado. Registra primero su retiro, con la fecha y el motivo, en su ficha.</p>
          <div className="mt-4">{volver}</div>
        </Seccion>
      </div>
    )
  }
  if (pagoConRetiro && !resultado) {
    return (
      <div className="max-w-3xl space-y-4">
        <Seccion titulo={`Liquidar retiro de ${trabajador.nombre}`}>
          <p className="text-sm text-slate-600">
            Su liquidación por retiro ya se registró (pago del {formatearFecha(pagoConRetiro.fechaPago)}) y solo se paga una vez. Si hubo un error, corrige ese pago.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {pagoConRetiro.proyectoId && (
              <Link
                to={`/nomina/liquidaciones/${pagoConRetiro.proyectoId}/${fechaParaInput(pagoConRetiro.periodoInicio)}/${fechaParaInput(pagoConRetiro.periodoFin)}`}
                className={CLASE_BOTON}
              >
                Ver o corregir esa liquidación
              </Link>
            )}
            {volver}
          </div>
        </Seccion>
      </div>
    )
  }

  const entrada = {
    dias: aNumeroLiquidacion(dias),
    valorDia: aNumeroLiquidacion(valorDia),
    horasExtra: 0,
    valorHoraExtra: 0,
    anticipo: aNumeroLiquidacion(anticipo),
    descuento: aNumeroLiquidacion(descuento),
    otrosPagos: sumaOtrosPagos(conceptos),
  }
  const calculo = calcularFila(entrada)

  async function guardar(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!proyectoId) return setError('Elige la obra a la que se carga esta liquidación')
    if (!medioPago) return setError('No hay medios de pago habilitados')
    if (entrada.otrosPagos === 0) return setError('Escribe al menos un renglón de la liquidación con su valor')
    if (entrada.dias > 0 && entrada.valorDia === 0) return setError('Falta el valor día')
    const errorConceptos = errorOtrosPagos(conceptos)
    if (errorConceptos) return setError(errorConceptos[0].toUpperCase() + errorConceptos.slice(1))
    if (calculo.neto < 0) return setError('Los descuentos y anticipos pasan de lo que se le paga')

    setEnviando(true)
    try {
      const guardado = await liquidarQuincena({
        proyectoId,
        periodoInicio,
        periodoFin,
        fechaPago,
        medioPago,
        cuentaId: medioPago !== 'EFECTIVO' && cuentaId ? cuentaId : undefined,
        pagos: [
          {
            trabajadorId: trabajador!.id,
            dias: String(entrada.dias),
            valorDia: entrada.dias > 0 ? String(entrada.valorDia) : undefined,
            novedades: [
              ...(entrada.anticipo > 0 ? [{ tipo: 'ANTICIPO' as const, valor: String(entrada.anticipo) }] : []),
              ...(entrada.descuento > 0 ? [{ tipo: 'DESCUENTO' as const, valor: String(entrada.descuento) }] : []),
            ],
            otrosPagos: otrosPagosParaEnviar(conceptos),
            observaciones: observaciones.trim() || undefined,
          },
        ],
      })
      setResultado(guardado)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la liquidación por retiro')
    } finally {
      setEnviando(false)
    }
  }

  if (resultado) {
    const pago = resultado.pagos[0]
    return (
      <div className="max-w-3xl space-y-4">
        <Seccion titulo="Liquidación por retiro guardada" descripcion={`Se registró el pago de ${trabajador.nombre}.`}>
          <Aviso error={error} ok={null} />
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Devengado (costo de la obra)</dt>
              <dd className="text-sm font-medium text-slate-900">{formatearCOP(pago.valorDevengado)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Pagado</dt>
              <dd className="text-sm font-semibold text-slate-900">{formatearCOP(pago.valorPagado)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={CLASE_BOTON}
              disabled={imprimiendo}
              onClick={() => {
                setImprimiendo(true)
                setError(null)
                imprimirDesprendibles([pago.id])
                  .catch((err: Error) => setError(err.message))
                  .finally(() => setImprimiendo(false))
              }}
            >
              {imprimiendo ? 'Preparando...' : 'Imprimir desprendible'}
            </button>
            <Link to={`/nomina/liquidaciones/${proyectoId}/${periodoInicio}/${periodoFin}`} className={CLASE_BOTON_SECUNDARIO}>
              Ver o corregir esta liquidación
            </Link>
            {volver}
          </div>
        </Seccion>
      </div>
    )
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Liquidar retiro</h1>
        <p className="text-sm text-slate-500">
          {trabajador.nombre} — {trabajador.documento}. Retirado el {formatearFecha(trabajador.fechaRetiro)}
          {trabajador.motivoRetiro ? ` (${trabajador.motivoRetiro})` : ''}.
        </p>
      </div>

      <form onSubmit={(e) => void guardar(e)} className="space-y-4">
        <Aviso error={error} ok={null} />

        <Seccion titulo="Obra y fechas" descripcion="El pago se carga al costo de una obra y sale en caja el día de pago.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo id="obra" etiqueta="Obra">
              <select id="obra" required value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} className={CLASE_INPUT}>
                <option value="">Elige la obra...</option>
                {obras.map((obra) => (
                  <option key={obra.id} value={obra.id}>
                    {obra.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="fechaPago" etiqueta="Fecha de pago">
              <input id="fechaPago" required type="date" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} className={CLASE_INPUT} />
            </Campo>
            <Campo id="inicio" etiqueta="Período desde">
              <input id="inicio" required type="date" value={periodoInicio} onChange={(e) => setPeriodoInicio(e.target.value)} className={CLASE_INPUT} />
            </Campo>
            <Campo id="fin" etiqueta="Período hasta" ayuda={`El período tiene ${diasDelPeriodo(periodoInicio, periodoFin)} días. Si ya le pagaste esa quincena en esta obra, deja los días en 0 y escoge un período distinto (por ejemplo, solo el día del retiro).`}>
              <input id="fin" required type="date" value={periodoFin} onChange={(e) => setPeriodoFin(e.target.value)} className={CLASE_INPUT} />
            </Campo>
            <Campo id="medioPago" etiqueta="Medio de pago">
              <select id="medioPago" value={medioPago} onChange={(e) => setMedioPago(e.target.value as MedioPago)} className={CLASE_INPUT}>
                {mediosPago.map((medio) => (
                  <option key={medio.medio} value={medio.medio}>
                    {medio.etiqueta}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <div className="mt-3">
            <CuentaYReferencia
              medioPago={medioPago}
              cuentas={cuentas}
              cuentaId={cuentaId}
              onCuentaChange={setCuentaId}
              referencia=""
              onReferenciaChange={() => undefined}
              etiquetaCuenta="Cuenta de donde salió el dinero"
              mostrarReferencia={false}
            />
          </div>
        </Seccion>

        <Seccion titulo="Último período trabajado" descripcion="Los días que trabajó y no se le han pagado (opcional: déjalos en 0 si ya se le pagaron).">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Campo id="dias" etiqueta="Días">
              <input id="dias" inputMode="decimal" placeholder="0" value={dias} onChange={(e) => setDias(soloNumero(e.target.value))} className={CLASE_INPUT} />
            </Campo>
            <Campo id="valorDia" etiqueta="Valor día">
              <input id="valorDia" inputMode="numeric" placeholder="0" value={valorDia} onChange={(e) => setValorDia(soloDigitos(e.target.value))} className={CLASE_INPUT} />
            </Campo>
            <Campo id="anticipo" etiqueta="Anticipo a descontar">
              <input id="anticipo" inputMode="numeric" placeholder="0" value={anticipo} onChange={(e) => setAnticipo(soloDigitos(e.target.value))} className={CLASE_INPUT} />
            </Campo>
            <Campo id="descuento" etiqueta="Otros descuentos">
              <input id="descuento" inputMode="numeric" placeholder="0" value={descuento} onChange={(e) => setDescuento(soloDigitos(e.target.value))} className={CLASE_INPUT} />
            </Campo>
          </div>
        </Seccion>

        <Seccion
          titulo="Liquidación por retiro"
          descripcion="Un renglón por concepto (cesantías, intereses de cesantías, prima, vacaciones, indemnización...) con el valor que tú escribes: el sistema no calcula prestaciones."
        >
          <OtrosPagosEditor idBase="retiro" lineas={conceptos} onChange={setConceptos} retiro />
          <div className="mt-3">
            <Campo id="observaciones" etiqueta="Observaciones (opcional)">
              <input id="observaciones" maxLength={500} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={CLASE_INPUT} />
            </Campo>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Liquidación por retiro</dt>
              <dd className="text-sm font-medium text-slate-900">{formatearCOP(entrada.otrosPagos)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Devengado (costo de la obra)</dt>
              <dd className="text-sm font-medium text-slate-900">{formatearCOP(calculo.devengado)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">A pagar</dt>
              <dd className="text-base font-semibold text-slate-900">{formatearCOP(calculo.neto)}</dd>
            </div>
          </dl>
        </Seccion>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={enviando} className={CLASE_BOTON}>
            {enviando ? 'Guardando...' : 'Guardar liquidación por retiro'}
          </button>
          {volver}
        </div>
      </form>
    </div>
  )
}
