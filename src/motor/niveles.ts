// Cómo juega la computadora en cada nivel.
//
// Stockfish le pone un valor a TODAS las jugadas posibles. En vez de hacer siempre la mejor, cada nivel elige como
// elegiría una persona: prefiere jugadas con algún motivo a la vista (comer, sacar una pieza, enrocar) y cada tanto
// comete un descuido. El descuido también es de persona: no ver una pieza atacada, o un ataque que viene de lejos.
import type { Chess, Move, Square } from 'chess.js'
import { aUci, otro, VALOR } from '../ajedrez/reglas.ts'
import type { Candidata } from './uci.ts'

export interface Nivel {
  id: number
  nombre: string
  descripcion: string
  /** Cuántas jugadas para adelante mira. */
  profundidad: number
  /** Cuánto le da lo mismo una jugada que otra parecida, en centésimos de peón. */
  soltura: number
  /** Cuánto pesa que la jugada parezca natural (1 = mucho). */
  instinto: number
  /** Probabilidad de descuido en cada jugada. */
  descuido: number
  /** Jugadas de respiro después de un descuido, y a partir de cuántas ya le toca otro. */
  respiro: number
  leToca: number
  /** Cuánto puede costar un descuido, en centésimos de peón. */
  costo: [number, number]
  /** Probabilidad de no ver un mate en una jugada a su favor. */
  noVeMate: number
  /** Hasta qué distancia ve los mates. */
  veMateEn: number
  /** Cuántas jugadas distintas compara (256 = todas). */
  variantes: number
}

// Las frecuencias de las descripciones están medidas con pruebas/torneo.ts. Si se toca un número, hay que medir de nuevo.
export const NIVELES: Nivel[] = [
  { id: 1, nombre: 'Distraído', descripcion: 'Comete un error claro cada 5 jugadas. A veces no ve ni un mate.', profundidad: 3, soltura: 70, instinto: 1, descuido: 0.24, respiro: 1, leToca: 6, costo: [180, 950], noVeMate: 0.4, veMateEn: 1, variantes: 256 },
  { id: 2, nombre: 'Apurado', descripcion: 'Un error claro cada 9 jugadas.', profundidad: 4, soltura: 50, instinto: 0.8, descuido: 0.15, respiro: 2, leToca: 9, costo: [160, 700], noVeMate: 0.25, veMateEn: 1, variantes: 256 },
  { id: 3, nombre: 'Atento a ratos', descripcion: 'Un error claro cada 12 jugadas.', profundidad: 5, soltura: 42, instinto: 0.6, descuido: 0.115, respiro: 3, leToca: 12, costo: [140, 500], noVeMate: 0.1, veMateEn: 1, variantes: 256 },
  { id: 4, nombre: 'Prolijo', descripcion: 'Un error claro cada 20 jugadas.', profundidad: 5, soltura: 32, instinto: 0.4, descuido: 0.07, respiro: 3, leToca: 99, costo: [120, 350], noVeMate: 0.03, veMateEn: 2, variantes: 256 },
  { id: 5, nombre: 'Firme', descripcion: 'Un error claro cada 35 jugadas.', profundidad: 6, soltura: 26, instinto: 0.2, descuido: 0.045, respiro: 4, leToca: 99, costo: [100, 250], noVeMate: 0, veMateEn: 3, variantes: 24 },
  { id: 6, nombre: 'Difícil', descripcion: 'Casi no comete errores claros.', profundidad: 8, soltura: 14, instinto: 0, descuido: 0.012, respiro: 8, leToca: 99, costo: [100, 220], noVeMate: 0, veMateEn: 99, variantes: 10 },
]

export interface Eleccion {
  uci: string
  descuido: boolean
}

type Azar = () => number

const distancia = (a: string, b: string) =>
  Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)))

/** Cuánto le tienta la jugada a alguien que recién aprende, en centésimos de peón. */
export function naturalidad(juego: Chess, m: Move, historial: Move[]): number {
  const rival = otro(m.color)
  const anterior = historial.at(-1)
  const miAnterior = historial.at(-2)
  const apertura = historial.length < 20
  const fondo = m.color === 'w' ? '1' : '8'
  let n = 0

  if (m.captured) n += 25 + 4 * VALOR[m.captured]
  if (m.captured && anterior?.to === m.to) n += 40 // le comieron ahí: devuelve el golpe
  if (m.san.includes('+')) n += 20
  if (m.promotion) n += m.promotion === 'q' ? 60 : -200
  if (m.isKingsideCastle() || m.isQueensideCastle()) n += 60
  else if (m.piece === 'k' && juego.board().flat().filter(Boolean).length > 14) n -= 60

  if (juego.isAttacked(m.from, rival) && m.piece !== 'p' && !m.captured) n += 25
  if (apertura) {
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === fondo) n += 35
    if (m.piece === 'p' && 'de'.includes(m.to[0])) n += 30
    if (m.piece === 'p' && 'cf'.includes(m.to[0])) n += 5
    if (m.piece === 'r' && !m.captured) n -= 25
    if (m.piece === 'q' && !m.captured) n -= 10
  }
  if (m.piece === 'p' && 'ah'.includes(m.to[0]) && !m.captured) n -= 15
  if (m.piece === 'n' && 'ah'.includes(m.to[0]) && !m.captured) n -= 25
  if (m.piece !== 'p' && m.piece !== 'k' && m.to[1] === fondo && !juego.isAttacked(m.from, rival)) n -= 35
  const retrocede = m.color === 'w' ? m.to[1] < m.from[1] : m.to[1] > m.from[1]
  if (retrocede && !m.captured && !juego.isAttacked(m.from, rival)) n -= 20
  if (miAnterior && miAnterior.to === m.from) {
    n -= 15
    if (miAnterior.from === m.to) n -= 60 // ir y volver no le sirve a nadie
  }
  return n
}

/** Qué tan creíble es el descuido: 0 = nadie lo haría, 3 = le pasa a cualquiera que empieza. */
export function credibilidad(juego: Chess, m: Move, c: Candidata): number {
  const castigo = c.linea[1]
  if (!castigo) return 0.5
  const desde = castigo.slice(0, 2)
  const hasta = castigo.slice(2, 4)
  const victima = hasta === m.to ? m.piece : juego.get(hasta as Square)?.type
  const atacante = juego.get(desde as Square)?.type

  if (hasta === m.to) {
    // Deja la pieza que acaba de mover donde se la comen.
    let peso = atacante === 'p' || atacante === 'k' ? 0.4 : distancia(desde, hasta) >= 3 || atacante === 'n' ? 1.6 : 0.8
    if (m.piece === 'q') peso *= 0.25
    if (m.captured) peso *= 1.8 // comió sin fijarse en que la pieza estaba defendida
    return peso
  }
  if (victima && juego.get(hasta as Square)?.color === m.color) {
    const yaEstabaAtacada = juego.isAttacked(hasta as Square, otro(m.color))
    let peso = yaEstabaAtacada ? 3 : 2 // no vio la amenaza, o dejó de defender algo
    if (victima === 'q') peso *= 0.5
    return peso
  }
  return 1 // el castigo no es una captura directa: una idea que no vio
}

function sortear<T>(opciones: T[], peso: (o: T) => number, azar: Azar): T {
  const pesos = opciones.map(peso)
  let corte = azar() * pesos.reduce((a, b) => a + b, 0)
  for (let i = 0; i < opciones.length; i++) {
    corte -= pesos[i]
    if (corte < 0) return opciones[i]
  }
  return opciones[opciones.length - 1]
}

/**
 * Elige la jugada de la computadora.
 * @param desdeDescuido cuántas jugadas propias pasaron desde su último descuido
 */
export function elegir(juego: Chess, candidatas: Candidata[], nivel: Nivel, desdeDescuido: number, azar: Azar = Math.random): Eleccion {
  const historial = juego.history({ verbose: true })
  const legales = new Map(juego.moves({ verbose: true }).map((m) => [aUci(m), m]))
  let lista = candidatas.filter((c) => legales.has(c.uci))
  if (lista.length === 0) return { uci: [...legales.keys()][0], descuido: false }

  const mateEnUna = lista.filter((c) => c.mate === 1)
  if (mateEnUna.length > 0) {
    if (azar() >= nivel.noVeMate || mateEnUna.length === lista.length) return { uci: mateEnUna[0].uci, descuido: false }
    lista = lista.filter((c) => c.mate !== 1)
  }

  // Un mate que está más lejos de lo que este nivel alcanza a ver cuenta solo como «voy muy bien» o «voy muy mal».
  const valor = (c: Candidata) => {
    if (c.mate !== null && Math.abs(c.mate) <= nivel.veMateEn) return Math.sign(c.mate) * (3000 - Math.abs(c.mate) * 10)
    if (c.mate !== null) return Math.sign(c.valor) * Math.max(1300, 1500 - 8 * Math.abs(c.mate))
    return Math.max(-1300, Math.min(1300, c.valor))
  }
  const mejor = Math.max(...lista.map(valor))
  // Con la partida muy definida, las diferencias se sienten menos.
  const escala = Math.abs(mejor) > 800 ? 0.6 : 1
  const datos = lista.map((c) => {
    const m = legales.get(c.uci)!
    return { c, m, perdida: (mejor - valor(c)) * escala, natural: naturalidad(juego, m, historial) }
  })

  const chance = desdeDescuido < nivel.respiro ? 0 : desdeDescuido >= nivel.leToca ? 0.7 : nivel.descuido
  if (azar() < chance) {
    const descuidos = datos
      .filter((d) => d.perdida >= nivel.costo[0] && d.perdida <= nivel.costo[1] && d.natural > -20)
      .map((d) => ({ ...d, peso: credibilidad(juego, d.m, d.c) * Math.exp(d.natural / 40) }))
      .filter((d) => d.peso >= 0.15)
    if (descuidos.length > 0) return { uci: sortear(descuidos, (d) => d.peso, azar).c.uci, descuido: true }
  }

  const razonables = datos.filter((d) => d.perdida <= Math.max(nivel.soltura * 2.2, 25))
  const elegida = sortear(razonables, (d) => Math.exp((nivel.instinto * d.natural - d.perdida) / nivel.soltura), azar)
  return { uci: elegida.c.uci, descuido: false }
}
