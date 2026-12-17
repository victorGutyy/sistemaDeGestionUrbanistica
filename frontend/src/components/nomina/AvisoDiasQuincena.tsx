import type { PagoNomina } from '../../lib/api'

const comoDias = (texto: string) => texto.replace('.', ',')
const plural = (texto: string) => `${comoDias(texto)} ${texto === '1' ? 'día' : 'días'}`

// CC-14 (RF-PER-33): el desprendible muestra el total de días del trabajador en la quincena en TODAS las obras. Este aviso dice, antes
// de imprimir, qué otras obras suman a ese total; y, si el desprendible ya se imprimió, avisa si después se liquidó otra obra y el
// papel quedó con un total distinto al de hoy.
export function AvisoDiasQuincena({ pago }: { pago: PagoNomina }) {
  const quincena = pago.quincena
  if (!quincena) return null
  const impreso = pago.desprendibles?.[0]?.diasImpresos
  const desactualizado = impreso != null && impreso !== quincena.totalDias

  if (desactualizado) {
    return (
      <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        El desprendible impreso dice {plural(impreso)} en la quincena, pero hoy el total en todas las obras es {plural(quincena.totalDias)}: se liquidó otra obra después de imprimirlo. Para
        reemplazarlo hay que corregir este pago (con su motivo) y volver a imprimir; si ya está firmado, anula primero el soporte firmado.
      </p>
    )
  }
  if (quincena.otrasObras.length === 0) return null
  return (
    <p className="mt-2 rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
      También trabajó en esa quincena en {quincena.otrasObras.map((o) => `${o.obra} (${plural(o.dias)})`).join(' y ')}. El desprendible mostrará el total: {plural(quincena.totalDias)}.
    </p>
  )
}
