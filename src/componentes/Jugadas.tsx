import type { Move } from 'chess.js'
import { useEffect, useRef } from 'react'
import { enCorto, enPalabras } from '../ajedrez/textos.ts'

interface Props {
  historial: Move[]
  /** Cuántas jugadas se ven hechas en el tablero. */
  vista: number
  ver: (n: number) => void
}

export function Jugadas({ historial, vista, ver }: Props) {
  const actual = useRef<HTMLButtonElement>(null)
  useEffect(() => { actual.current?.scrollIntoView({ block: 'nearest' }) }, [vista])
  if (historial.length === 0) return <p className="tenue">Todavía no hay jugadas.</p>
  const boton = (m: Move | undefined, n: number) =>
    m && (
      <button ref={vista === n ? actual : undefined} aria-current={vista === n || undefined} onClick={() => ver(n)}>
        <span>{enPalabras(m)}</span>
        <span className="corto">{enCorto(m.san)}</span>
      </button>
    )
  // Si la posición arranca con las negras, la primera fila queda con el lugar de las blancas vacío.
  const corre = historial[0].color === 'b' ? 1 : 0
  return (
    <ol className="jugadas">
      {Array.from({ length: Math.ceil((historial.length + corre) / 2) }, (_, i) => (
        <li key={i}>
          <span className="n">{i + 1}</span>
          {corre === 1 && i === 0 ? <span /> : boton(historial[2 * i - corre], 2 * i + 1 - corre)}
          {boton(historial[2 * i + 1 - corre], 2 * i + 2 - corre)}
        </li>
      ))}
    </ol>
  )
}
