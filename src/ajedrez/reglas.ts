// Las reglas las resuelve chess.js. Acá solo se traducen a lo que usa la app.
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'

export type Color = 'w' | 'b'

export type MotivoFinal =
  | 'mate'
  | 'ahogado'
  | 'material'
  | 'repeticion'
  | 'cincuenta'
  | 'abandono'

export interface Final {
  motivo: MotivoFinal
  /** null si son tablas */
  ganador: Color | null
}

export const otro = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** Arma la partida a partir de la lista de jugadas en formato e2e4 o e7e8q. */
export function armar(jugadas: readonly string[], fenInicial?: string): Chess {
  const juego = fenInicial ? new Chess(fenInicial) : new Chess()
  for (const j of jugadas) juego.move(deUci(j))
  return juego
}

export function deUci(uci: string): { from: string; to: string; promotion?: string } {
  const jugada = { from: uci.slice(0, 2), to: uci.slice(2, 4) }
  return uci.length > 4 ? { ...jugada, promotion: uci[4] } : jugada
}

export const aUci = (m: Pick<Move, 'from' | 'to' | 'promotion'>): string =>
  m.from + m.to + (m.promotion ?? '')

/** Casillas a las que puede ir cada pieza, para que el tablero solo acepte jugadas legales. */
export function destinos(juego: Chess): Map<Square, Square[]> {
  const mapa = new Map<Square, Square[]>()
  for (const m of juego.moves({ verbose: true })) {
    const lista = mapa.get(m.from)
    if (!lista) mapa.set(m.from, [m.to])
    else if (!lista.includes(m.to)) lista.push(m.to)
  }
  return mapa
}

export function esCoronacion(juego: Chess, desde: string, hasta: string): boolean {
  return juego
    .moves({ square: desde as Square, verbose: true })
    .some((m) => m.to === hasta && m.promotion !== undefined)
}

export function finalDe(juego: Chess): Final | null {
  if (juego.isCheckmate()) return { motivo: 'mate', ganador: otro(juego.turn()) }
  if (juego.isStalemate()) return { motivo: 'ahogado', ganador: null }
  if (juego.isInsufficientMaterial()) return { motivo: 'material', ganador: null }
  if (juego.isThreefoldRepetition()) return { motivo: 'repeticion', ganador: null }
  if (juego.isDrawByFiftyMoves()) return { motivo: 'cincuenta', ganador: null }
  return null
}

export const VALOR: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

export interface Material {
  /** Piezas que le comieron a cada bando, de mayor a menor valor. */
  perdidas: Record<Color, PieceSymbol[]>
  /** Puntos de ventaja de las blancas (negativo si la ventaja es de las negras). */
  diferencia: number
}

export function material(juego: Chess): Material {
  let diferencia = 0
  for (const fila of juego.board())
    for (const p of fila) if (p) diferencia += p.color === 'w' ? VALOR[p.type] : -VALOR[p.type]
  // Se miran las capturas y no las piezas que faltan: un peón que coronó falta, pero nadie se lo comió.
  const perdidas: Material['perdidas'] = { w: [], b: [] }
  for (const m of juego.history({ verbose: true })) if (m.captured) perdidas[otro(m.color)].push(m.captured)
  for (const lista of Object.values(perdidas)) lista.sort((a, b) => VALOR[b] - VALOR[a])
  return { perdidas, diferencia }
}
