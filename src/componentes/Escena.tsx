import type { ReactNode } from 'react'
import { Volver } from './Iconos.tsx'

interface Props {
  titulo: string
  volver: () => void
  tablero: ReactNode
  /** Por dónde va: [hechas, total]. */
  avance?: [number, number]
  children: ReactNode
  /** Botones siempre a mano, abajo. */
  pie?: ReactNode
}

/** Un tablero con texto: arriba en el celu, al costado en la compu. La usan las lecciones, las situaciones y la devolución. */
export function Escena({ titulo, volver, tablero, avance, children, pie }: Props) {
  return (
    <main className="juego escena">
      <header className="barra">
        <button className="icono" onClick={volver} aria-label="Volver"><Volver /></button>
        <h1>{titulo}</h1>
        {avance && <Avance hechas={avance[0]} total={avance[1]} />}
      </header>
      <div className="mesa">{tablero}</div>
      <div className="panel">
        {children}
        {pie && <div className="escena-pie">{pie}</div>}
      </div>
    </main>
  )
}

export const Avance = ({ hechas, total }: { hechas: number; total: number }) => (
  <span className="avance" role="img" aria-label={`${Math.min(hechas + 1, total)} de ${total}`}>
    {Array.from({ length: total }, (_, i) => <i key={i} className={i < hechas ? 'hecha' : i === hechas ? 'esta' : ''} />)}
  </span>
)

/** Barra de arriba de las pantallas de una columna. */
export const Barra = ({ titulo, volver }: { titulo: string; volver: () => void }) => (
  <header className="barra">
    <button className="icono" onClick={volver} aria-label="Volver"><Volver /></button>
    <h1>{titulo}</h1>
  </header>
)
