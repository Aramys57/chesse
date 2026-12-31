// Lee una posición con el motor y arma lo que la app sabe de ella: amenazas, oportunidades y planes.
import { Chess } from 'chess.js'
import { armar } from '../ajedrez/reglas.ts'
import type { Candidata, Pedido } from '../motor/uci.ts'
import { type Falla, porQueFalla, tope } from './fallas.ts'
import { type Logro, logro } from './logro.ts'
import { enPeligro, type EnPeligro, type Etapa, etapaDe, pasar } from './mirar.ts'
import { type Opcion, planesPara } from './planes.ts'

export type Evaluar = (p: Pedido) => Promise<Candidata[]>

export interface Turno {
  fen: string
  etapa: Etapa
  mejores: Candidata[]
  nula: Candidata | null
  /** Lo que haría el rival si yo no hiciera nada, solo si es serio y se sabe contar. */
  amenaza: { logro: Logro; linea: string[]; fen: string } | null
  /** Se comprobó que el rival no amenaza nada serio. */
  tranquilo: boolean
  peligro: EnPeligro[]
  /** Lo que puedo ganar yo ahora. */
  oportunidad: Logro | null
  /** Se comprobó que no hay nada urgente: ni mío ni de él. */
  nadaUrgente: boolean
  planes: Opcion[]
}

interface Hondura { profundidad: number; variantes: number; tope: number }
export const RAPIDO: Hondura = { profundidad: 10, variantes: 14, tope: 900 }

export async function leerTurno(evaluar: Evaluar, jugadas: readonly string[], fenInicial?: string, h: Hondura = RAPIDO): Promise<Turno> {
  const j = armar(jugadas, fenInicial)
  const mejores = await evaluar({ fen: fenInicial, jugadas, ...h })
  const pasada = pasar(j)
  const nula = pasada && !pasada.isGameOver() ? ((await evaluar({ fen: pasada.fen(), jugadas: [], profundidad: h.profundidad, variantes: 1, tope: h.tope }))[0] ?? null) : null
  return armarTurno(j, mejores, nula)
}

export function armarTurno(j: Chess, mejores: Candidata[], nula: Candidata | null): Turno {
  const fen = j.fen()
  const pasada = pasar(j)
  const mejor = mejores[0]
  const l = nula && pasada ? logro(pasada.fen(), nula) : null
  // Lo que gana el rival si yo pierdo el turno, comparado con lo mejor que puedo hacer.
  const tamano = nula && mejor ? tope(nula.valor) + tope(mejor.valor) : 0
  const mateRival = nula?.mate != null && nula.mate > 0
  const amenaza = l && pasada && (l.tipo === 'mate' || (l.neto >= 2 && tamano >= 150)) ? { logro: l, linea: nula!.linea, fen: pasada.fen() } : null
  const peligro = enPeligro(j, j.turn())
  const tranquilo = !j.isCheck() && !!nula && !mateRival && tamano < 90 && peligro.length === 0
  const mia = mejor ? logro(fen, mejor) : null
  const segunda = mejores.length > 1 ? tope(mejor.valor) - tope(mejores.at(-1)!.valor) : 0
  // «gana» quiere decir que no se reconoció la idea: no alcanza para preguntar ni para enseñar.
  const oportunidad = mia && (mia.tipo === 'mate' || (mia.tipo !== 'gana' && mia.neto >= 2 && segunda >= 120)) ? mia : null
  return {
    fen, etapa: etapaDe(j), mejores, nula, amenaza, tranquilo, peligro, oportunidad,
    nadaUrgente: tranquilo && !mia && mejor?.mate == null,
    planes: planesPara(j, mejores),
  }
}

export interface Prueba { perdida: number; falla: Falla | null; respuesta: Candidata | undefined; valor: number }

/** Cuánto cuesta una jugada comparada con la mejor, y por qué. */
export async function probar(evaluar: Evaluar, t: Turno, jugadas: readonly string[], uci: string, fenInicial?: string, h = { profundidad: 11, tope: 900 }): Promise<Prueba> {
  const mejor = t.mejores[0]
  const j = armar([...jugadas, uci], fenInicial)
  if (j.isCheckmate()) return { perdida: 0, falla: null, respuesta: undefined, valor: 1000 }
  if (j.isGameOver()) {
    const perdida = Math.max(0, tope(mejor.valor))
    return { perdida, valor: 0, respuesta: undefined, falla: perdida < 200 ? null : { tipo: 'otra', paso: 4, linea: [], puntos: 0, texto: j.isStalemate() ? 'Con esta jugada el rival se queda sin movimientos y sin jaque. Eso es ahogado: la partida termina en empate, y vos venías ganando.' : 'Con esta jugada la partida termina en empate, y vos venías mejor.' } }
  }
  const respuesta = (await evaluar({ fen: fenInicial, jugadas: [...jugadas, uci], variantes: 1, ...h }))[0]
  const valor = -respuesta.valor
  const perdida = Math.max(0, tope(mejor.valor) - tope(valor))
  return { perdida, valor, respuesta, falla: perdida >= 90 ? porQueFalla({ fen: t.fen, uci, mejor, respuesta, nula: t.nula }) : null }
}
/** A partir de acá se frena en la partida con red. */
export const GRAVE = 200
