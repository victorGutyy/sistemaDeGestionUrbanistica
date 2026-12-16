import { lineaOtroPagoNueva, TIPOS_OTRO_PAGO, type LineaOtroPago, type TipoOtroPago } from '../../lib/liquidacion'
import { CLASE_INPUT } from '../formulario'

interface Props {
  // Un texto que no se repite entre tarjetas ni formularios: arma los id de los campos.
  idBase: string
  lineas: LineaOtroPago[]
  onChange: (lineas: LineaOtroPago[]) => void
  // Con cero días el pago es "aparte" (solo la prima o la bonificación): se explica debajo.
  sinDias?: boolean
  // CC-14: para la liquidación por retiro los renglones son conceptos de ese tipo (cesantías, vacaciones, etc.).
  retiro?: boolean
}

const soloDigitos = (texto: string) => texto.replace(/\D/g, '')

// Otros pagos de un trabajador dentro de su pago (CC-10, RF-PER-28): prima de servicios, bonificación u otro, con el valor que se
// digita. El sistema NO calcula la prima: suma lo escrito al costo de la obra y a lo que se paga.
export function OtrosPagosEditor({ idBase, lineas, onChange, sinDias = false, retiro = false }: Props) {
  const cambiar = (clave: number, cambios: Partial<LineaOtroPago>) => onChange(lineas.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))

  return (
    <div className="mt-2">
      {lineas.map((linea) => {
        const id = (campo: string) => `${idBase}-${campo}-${linea.clave}`
        return (
          <div key={linea.clave} className="mt-2 grid grid-cols-1 gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 sm:grid-cols-[10rem_9rem_1fr_auto] sm:items-end">
            <div>
              <label htmlFor={id('tipo')} className="block text-xs text-slate-500">
                Otro pago
              </label>
              {linea.tipo === 'LIQUIDACION_RETIRO' ? (
                <p id={id('tipo')} className="mt-0.5 rounded-md border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700">
                  Liquidación por retiro
                </p>
              ) : (
                <select id={id('tipo')} value={linea.tipo} onChange={(e) => cambiar(linea.clave, { tipo: e.target.value as TipoOtroPago })} className={`${CLASE_INPUT} mt-0.5`}>
                  {TIPOS_OTRO_PAGO.map((opcion) => (
                    <option key={opcion.tipo} value={opcion.tipo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label htmlFor={id('valor')} className="block text-xs text-slate-500">
                Valor
              </label>
              <input id={id('valor')} inputMode="numeric" placeholder="0" value={linea.valor} onChange={(e) => cambiar(linea.clave, { valor: soloDigitos(e.target.value) })} className={`${CLASE_INPUT} mt-0.5`} />
            </div>
            <div>
              <label htmlFor={id('descripcion')} className="block text-xs text-slate-500">
                {linea.tipo === 'OTRO_PAGO' ? 'De qué es (obligatorio)' : linea.tipo === 'LIQUIDACION_RETIRO' ? 'Concepto (obligatorio)' : 'Descripción (opcional)'}
              </label>
              <input
                id={id('descripcion')}
                maxLength={200}
                placeholder={linea.tipo === 'LIQUIDACION_RETIRO' ? 'Ej. Cesantías, vacaciones, prima proporcional' : linea.tipo === 'PRIMA_SERVICIOS' ? 'Ej. Prima de junio' : linea.tipo === 'BONIFICACION' ? 'Ej. Bonificación por cumplimiento' : 'Ej. Auxilio de transporte'}
                value={linea.descripcion}
                onChange={(e) => cambiar(linea.clave, { descripcion: e.target.value })}
                className={`${CLASE_INPUT} mt-0.5`}
              />
            </div>
            <button type="button" onClick={() => onChange(lineas.filter((l) => l.clave !== linea.clave))} className="justify-self-start text-sm text-red-600 hover:underline">
              Quitar
            </button>
          </div>
        )
      })}
      <button type="button" onClick={() => onChange([...lineas, retiro ? lineaOtroPagoNueva('LIQUIDACION_RETIRO') : lineaOtroPagoNueva()])} className="mt-2 text-sm font-medium text-blue-700 hover:underline">
        {retiro ? '+ Agregar otro concepto' : '+ Agregar prima, bonificación u otro pago'}
      </button>
      {sinDias && lineas.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">
          Con cero días este pago es solo la prima o la bonificación. Para que no se mezcle con la quincena, deja un período distinto (por ejemplo, el mes de la prima).
        </p>
      )}
    </div>
  )
}
