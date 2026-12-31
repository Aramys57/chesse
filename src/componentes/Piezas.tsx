import type { PieceSymbol } from 'chess.js'
import { createElement } from 'react'
import type { Color } from '../ajedrez/reglas.ts'

const CLASE: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

/** Una pieza suelta, con el mismo dibujo que en el tablero. */
export function Pieza({ tipo, color }: { tipo: PieceSymbol; color: Color }) {
  return (
    <span className="cg-wrap pieza" aria-hidden="true">
      {createElement('piece', { class: `${CLASE[tipo]} ${color === 'w' ? 'white' : 'black'}` })}
    </span>
  )
}
