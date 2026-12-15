import { NavLink } from 'react-router-dom'

const SUBPESTANAS = [
  { to: '/sst/capacitaciones', etiqueta: 'Plan de capacitación', fin: true },
  { to: '/sst/capacitaciones/externas', etiqueta: 'Capacitaciones externas (ARL y otras)', fin: false },
]

// Las dos listas de la pestaña Capacitaciones: el plan de la empresa y lo que dictan entidades externas (RF-SST-24).
export function SubpestanasCapacitaciones() {
  return (
    <nav aria-label="Tipo de capacitación" className="flex flex-wrap gap-2">
      {SUBPESTANAS.map((s) => (
        <NavLink
          key={s.to}
          to={s.to}
          end={s.fin}
          className={({ isActive }) =>
            `rounded-full border px-3 py-1.5 text-sm font-medium ${isActive ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`
          }
        >
          {s.etiqueta}
        </NavLink>
      ))}
    </nav>
  )
}
