// Lo que se puede saber de una posición solo con las reglas, sin opinar: quién ataca qué, qué cambio de piezas
// conviene, en qué etapa está la partida. Todo lo que la app explica sale de acá y después se revisa con el motor.
import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { type Color, otro, VALOR } from '../ajedrez/reglas.ts'

export interface Ficha { casilla: Square; tipo: PieceSymbol; color: Color }

export const fichas = (j: Chess): Ficha[] =>
  j.board().flatMap((fila) => fila.flatMap((p) => (p ? [{ casilla: p.square, tipo: p.type, color: p.color }] : [])))

/** Puntos de ventaja de `color`. */
export const ventaja = (j: Chess, color: Color) =>
  fichas(j).reduce((n, f) => n + (f.color === color ? VALOR[f.tipo] : -VALOR[f.tipo]), 0)

/** La misma posición, pero le toca al otro. Sirve para ver qué haría el rival si yo no hiciera nada. */
export function pasar(j: Chess): Chess | null {
  if (j.isCheck()) return null
  const p = j.fen().split(' ')
  p[1] = otro(j.turn())
  p[3] = '-'
  return new Chess(p.join(' '))
}

const COL = 'abcdefgh'
export const casillaEn = (c: number, f: number): Square | null => (c >= 0 && c < 8 && f >= 0 && f < 8 ? ((COL[c] + (f + 1)) as Square) : null)
export const col = (s: string) => s.charCodeAt(0) - 97
export const fil = (s: string) => Number(s[1]) - 1
/** Fila contada desde el lado de cada uno: 1 es donde nacen sus piezas, 8 es donde corona. */
export const rango = (s: string, c: Color) => (c === 'w' ? Number(s[1]) : 9 - Number(s[1]))
export const distancia = (a: string, b: string) => Math.max(Math.abs(col(a) - col(b)), Math.abs(fil(a) - fil(b)))

const RECTAS = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DIAGONALES = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const SALTOS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]

/** Casillas que ataca la pieza que está ahí, sin importar de quién es el turno. */
export function alcanza(j: Chess, desde: Square): Square[] {
  const p = j.get(desde)
  if (!p) return []
  const c = col(desde), f = fil(desde)
  const pasos = p.type === 'n' ? SALTOS : p.type === 'p' ? [[1, p.color === 'w' ? 1 : -1], [-1, p.color === 'w' ? 1 : -1]]
    : p.type === 'b' ? DIAGONALES : p.type === 'r' ? RECTAS : [...RECTAS, ...DIAGONALES]
  const lejos = p.type === 'b' || p.type === 'r' || p.type === 'q'
  const res: Square[] = []
  for (const [dc, df] of pasos)
    for (let k = 1; k < 9; k++) {
      const s = casillaEn(c + dc * k, f + df * k)
      if (!s) break
      res.push(s)
      if (!lejos || j.get(s)) break
    }
  return res
}

export interface Cambio { gana: number; con: Square | null }
const NADA: Cambio = { gana: 0, con: null }

/**
 * Cuántos puntos gana el que mueve si empieza a comer en esa casilla y los dos siguen comiendo mientras les convenga.
 * Hace las jugadas de verdad, así que cuenta las piezas clavadas y las que apoyan desde atrás.
 */
export function cambio(j: Chess, en: Square): Cambio {
  const victima = j.get(en)
  if (!victima || victima.color === j.turn() || victima.type === 'k') return NADA
  const quienes = j.attackers(en, j.turn())
    .map((c) => ({ c, t: j.get(c)!.type }))
    .sort((a, b) => (VALOR[a.t] || 99) - (VALOR[b.t] || 99))
  for (const { c, t } of quienes) {
    const corona = t === 'p' && (en[1] === '8' || en[1] === '1')
    try {
      j.move({ from: c, to: en, promotion: corona ? 'q' : undefined })
    } catch {
      continue // no puede: está clavada, o el rey no puede comer ahí
    }
    const gana = VALOR[victima.type] + (corona ? 8 : 0) - cambio(j, en).gana
    j.undo()
    return gana > 0 ? { gana, con: c } : NADA
  }
  return NADA
}

export interface EnPeligro extends Ficha { con: Square; gana: number }

/** Piezas de `color` que el otro bando podría comer ganando algo, si le tocara jugar. */
export function enPeligro(j: Chess, color: Color): EnPeligro[] {
  const t = j.turn() === color ? pasar(j) : j
  if (!t) return []
  return fichas(t).filter((f) => f.color === color && f.tipo !== 'k').flatMap((f) => {
    const c = cambio(t, f.casilla)
    return c.con ? [{ ...f, con: c.con, gana: c.gana }] : []
  }).sort((a, b) => b.gana - a.gana)
}

/** Si al sacar la pieza de esa casilla el rey de su bando queda atacado, la pieza está clavada. Devuelve quién la clava. */
export function clavadaPor(j: Chess, casilla: Square): Square | null {
  const p = j.get(casilla)
  if (!p || p.type === 'k') return null
  const rey = j.findPiece({ type: 'k', color: p.color })[0]
  if (!rey) return null
  const antes = new Set(j.attackers(rey, otro(p.color)))
  const copia = new Chess(j.fen(), { skipValidation: true })
  copia.remove(casilla)
  return copia.attackers(rey, otro(p.color)).find((a) => !antes.has(a)) ?? null
}

export type Etapa = 'apertura' | 'medio' | 'final'
export const ETAPA: Record<Etapa, { nombre: string; que: string }> = {
  apertura: { nombre: 'Apertura', que: 'Es el comienzo. Los dos sacan sus piezas, pelean por el centro y ponen al rey a salvo.' },
  medio: { nombre: 'Medio juego', que: 'Las piezas ya salieron. Es la parte de los planes, los ataques y los cambios.' },
  final: { nombre: 'Final', que: 'Quedan pocas piezas. Los peones valen más, porque pueden coronar, y el rey sale a ayudar.' },
}

const CASAS: Record<Color, [Square, PieceSymbol][]> = {
  w: [['b1', 'n'], ['g1', 'n'], ['c1', 'b'], ['f1', 'b']],
  b: [['b8', 'n'], ['g8', 'n'], ['c8', 'b'], ['f8', 'b']],
}
/** Caballos y alfiles que siguen donde empezaron. */
export const sinSalir = (j: Chess, c: Color): Ficha[] =>
  CASAS[c].filter(([s, t]) => j.get(s)?.type === t && j.get(s)?.color === c).map(([casilla, tipo]) => ({ casilla, tipo, color: c }))

export function fuerza(j: Chess, c: Color) {
  return fichas(j).reduce((n, f) => n + (f.color === c && f.tipo !== 'p' ? VALOR[f.tipo] : 0), 0)
}

export function etapaDe(j: Chess): Etapa {
  if (Math.max(fuerza(j, 'w'), fuerza(j, 'b')) <= 13) return 'final'
  if (j.moveNumber() <= 15 && sinSalir(j, 'w').length + sinSalir(j, 'b').length >= 3) return 'apertura'
  return 'medio'
}
