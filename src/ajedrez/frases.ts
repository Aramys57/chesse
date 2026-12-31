// Pedacitos de frases en español, para no repetir en cada texto si va «el» o «la».
import type { PieceSymbol } from 'chess.js'
import { PIEZA } from './textos.ts'

export const esFem = (t: PieceSymbol) => t === 'r' || t === 'q'
export const el = (t: PieceSymbol) => `${esFem(t) ? 'la' : 'el'} ${PIEZA[t]}`
export const un = (t: PieceSymbol) => `${esFem(t) ? 'una' : 'un'} ${PIEZA[t]}`
export const lo = (t: PieceSymbol) => (esFem(t) ? 'la' : 'lo')
export const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)
export const minus = (s: string) => s[0].toLowerCase() + s.slice(1)
export const lista = (x: string[]) => (x.length < 2 ? (x[0] ?? '') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`)
export const plural = (n: number, uno: string, muchos: string) => `${n} ${n === 1 ? uno : muchos}`
/** «a el» no existe en español. */
export const contraer = (s: string) => s.replace(/\ba el\b/g, 'al').replace(/\bde el\b/g, 'del')
