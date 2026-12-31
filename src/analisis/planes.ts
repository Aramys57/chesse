// Los planes. Cada uno aparece solo si la posición lo justifica (razon) y si el motor confirma que alguna buena jugada
// lo ayuda (sirve). Así nunca se ofrece un plan que en esa posición no tenga sentido.
import { Chess, type Move, type Square } from 'chess.js'
import { type Color, deUci, otro, VALOR } from '../ajedrez/reglas.ts'
import { el, lista, mayus, plural } from '../ajedrez/frases.ts'
import type { Candidata } from '../motor/uci.ts'
import { alcanza, cambio, col, distancia, type Etapa, etapaDe, type Ficha, fichas, fuerza, rango, sinSalir, ventaja } from './mirar.ts'

export type PlanId =
  | 'darMate' | 'enrocar' | 'desarrollar' | 'centro' | 'atacarRey' | 'simplificar' | 'resistir' | 'peonPasado'
  | 'frenarPasado' | 'columna' | 'peonDebil' | 'reyActivo' | 'mejorarPeor'

export interface Foto {
  j: Chess
  yo: Color
  rival: Color
  todas: Ficha[]
  mias: Ficha[]
  suyas: Ficha[]
  etapa: Etapa
  miRey: Square
  suRey: Square
  ventaja: number
  /** Letras de las columnas sin peones. */
  abiertas: string[]
}

export function sacarFoto(j: Chess, yo: Color): Foto {
  const todas = fichas(j)
  const rival = otro(yo)
  const peones = todas.filter((f) => f.tipo === 'p')
  return {
    j, yo, rival, todas, etapa: etapaDe(j), ventaja: ventaja(j, yo),
    mias: todas.filter((f) => f.color === yo), suyas: todas.filter((f) => f.color === rival),
    miRey: todas.find((f) => f.tipo === 'k' && f.color === yo)!.casilla,
    suRey: todas.find((f) => f.tipo === 'k' && f.color === rival)!.casilla,
    abiertas: [...'abcdefgh'].filter((c) => !peones.some((p) => p.casilla[0] === c)),
  }
}

/** Peones sin peones rivales adelante, ni en su columna ni en las de al lado. */
export function pasados(f: Foto, c: Color): Ficha[] {
  const suyos = f.todas.filter((x) => x.tipo === 'p' && x.color !== c)
  return f.todas.filter((p) => p.tipo === 'p' && p.color === c &&
    !suyos.some((s) => Math.abs(col(s.casilla) - col(p.casilla)) <= 1 && rango(s.casilla, c) > rango(p.casilla, c)))
    .sort((a, b) => rango(b.casilla, c) - rango(a.casilla, c))
}
/** Peones sin ningún peón propio en las columnas de al lado: ninguno lo va a poder defender. */
export function aislados(f: Foto, c: Color): Ficha[] {
  const propios = f.todas.filter((x) => x.tipo === 'p' && x.color === c)
  return propios.filter((p) => !propios.some((o) => Math.abs(col(o.casilla) - col(p.casilla)) === 1))
}

const CENTRO = ['d4', 'e4', 'd5', 'e5']
const enCentro = (f: Foto, c: Color) => f.todas.filter((x) => x.tipo === 'p' && x.color === c && CENTRO.includes(x.casilla))
const enCasa = (f: Foto, c: Color, rey: Square) => rey === (c === 'w' ? 'e1' : 'e8')
const derechos = (f: Foto, c: Color) => { const d = f.j.getCastlingRights(c); return d.k || d.q }
const zona = (rey: Square) => (s: Square) => distancia(s, rey) <= 1
const presion = (f: Foto, c: Color, rey: Square) => {
  let n = 0
  for (const x of f.todas) if (x.color === c && x.tipo !== 'k') n += alcanza(f.j, x.casilla).filter(zona(rey)).length
  return n
}
/** Peones que tapan al rey: los que están adelante, en su columna o en las de al lado. */
const escudo = (f: Foto, c: Color, rey: Square) =>
  f.todas.filter((x) => x.tipo === 'p' && x.color === c && Math.abs(col(x.casilla) - col(rey)) <= 1 && rango(x.casilla, c) > rango(rey, c) && rango(x.casilla, c) <= rango(rey, c) + 2).length

const LLEGA_COMO_MUCHO = { n: 8, b: 13, r: 14, q: 27, p: 1, k: 8 }
export function llegada(f: Foto, s: Square): number {
  const p = f.j.get(s)
  if (!p) return 0
  return alcanza(f.j, s).filter((x) => f.j.get(x)?.color !== p.color && !f.j.attackers(x, otro(p.color)).some((a) => f.j.get(a)!.type === 'p')).length
}
export function peorPieza(f: Foto): { ficha: Ficha; llega: number } | null {
  const l = f.mias.filter((x) => 'nbr'.includes(x.tipo)).map((ficha) => ({ ficha, llega: llegada(f, ficha.casilla) }))
    .map((x) => ({ ...x, nota: x.llega / LLEGA_COMO_MUCHO[x.ficha.tipo] })).sort((a, b) => a.nota - b.nota)
  return l[0] && l[0].nota < 0.34 ? l[0] : null
}

export interface Plan {
  id: PlanId
  titulo: (f: Foto) => string
  /** Por qué tiene sentido, en base a lo que hay en el tablero. null si no corresponde. */
  razon: (f: Foto) => string | null
  /** Qué decir cuando dejó de tener sentido. */
  fin: (f: Foto) => string
  sirve: (f: Foto, m: Move, d: Foto) => boolean
  /** Qué mirar en el tablero. */
  marcas?: (f: Foto) => Square[]
}

const atacaAlgo = (d: Foto, m: Move) => d.j.isCheck() || alcanza(d.j, m.to).some((s) => { const p = d.j.get(s); return p?.color === d.rival && p.type !== 'p' })

export const PLANES: Plan[] = [
  {
    id: 'darMate',
    titulo: () => 'Acorralar al rey y dar mate',
    razon: (f) => (f.suyas.every((x) => x.tipo === 'k' || x.tipo === 'p') && fuerza(f.j, f.yo) >= 5 && f.ventaja >= 4
      ? f.suyas.length === 1 ? 'Al rival le queda solo el rey. Falta quitarle casillas hasta que no tenga adónde ir.' : 'Al rival no le quedan piezas para defender al rey.' : null),
    fin: () => 'El rival volvió a tener piezas, o a vos ya no te alcanzan para dar mate.',
    sirve: () => true, marcas: (f) => [f.suRey],
  },
  {
    id: 'atacarRey',
    titulo: (f) => (/[de]/.test(f.suRey[0]) && rango(f.suRey, f.rival) <= 2 ? 'Atacar al rey, que quedó en el centro' : 'Atacar al rey, que tiene poca defensa'),
    razon: (f) => {
      if (f.etapa === 'final' || !f.mias.some((x) => x.tipo === 'q') || f.mias.filter((x) => 'nbr'.includes(x.tipo)).length < 2 || f.j.moveNumber() < 6) return null
      const centro = /[de]/.test(f.suRey[0]) && rango(f.suRey, f.rival) <= 2
      if (centro && !derechos(f, f.rival)) return `El rey rival quedó en ${f.suRey} y ya no puede enrocar.`
      const libre = f.abiertas.find((c) => 'de'.includes(c))
      if (centro && libre) return `El rey rival todavía no enrocó y la columna ${libre} está abierta: no tiene peones que lo tapen.`
      const n = escudo(f, f.rival, f.suRey)
      if (!centro && n <= 1) return `El rey rival tiene ${n === 0 ? 'ningún peón' : 'un solo peón'} adelante para protegerlo.`.replace('tiene ningún', 'no tiene ningún')
      return null
    },
    fin: () => 'El rey rival ya está mejor protegido, o te quedan pocas piezas para atacarlo.',
    sirve: (f, m, d) => m.san.includes('+') || presion(d, f.yo, f.suRey) > presion(f, f.yo, f.suRey),
    marcas: (f) => [f.suRey],
  },
  {
    id: 'enrocar',
    titulo: () => 'Poner mi rey a salvo con el enroque',
    razon: (f) => (f.etapa !== 'final' && derechos(f, f.yo) && enCasa(f, f.yo, f.miRey) ? `Tu rey sigue en ${f.miRey}, en el medio del tablero, y todavía podés enrocar.` : null),
    fin: (f) => (/[gc]/.test(f.miRey[0]) && rango(f.miRey, f.yo) === 1 ? 'Ya enrocaste. Plan cumplido.' : f.etapa === 'final' ? 'Quedan pocas piezas: ahora el rey corre menos peligro.' : 'Tu rey ya se movió, así que no puede enrocar.'),
    sirve: (_, m) => m.isKingsideCastle() || m.isQueensideCastle() || ('nbq'.includes(m.piece) && (m.color === 'w' ? ['f1', 'g1', 'b1', 'c1', 'd1'] : ['f8', 'g8', 'b8', 'c8', 'd8']).includes(m.from) && rango(m.to, m.color) > 1),
    marcas: (f) => [f.miRey],
  },
  {
    id: 'desarrollar',
    titulo: () => 'Sacar las piezas que faltan',
    razon: (f) => {
      const n = f.etapa === 'apertura' ? sinSalir(f.j, f.yo) : []
      return n.length ? `${n.length === 1 ? 'Todavía no salió' : 'Todavía no salieron'} ${lista(n.map((x) => `${el(x.tipo)} de ${x.casilla}`))}.` : null
    },
    fin: (f) => (sinSalir(f.j, f.yo).length === 0 ? 'Ya salieron todos tus caballos y alfiles. Plan cumplido.' : 'La apertura ya pasó.'),
    sirve: (f, m, d) => sinSalir(d.j, f.yo).length < sinSalir(f.j, f.yo).length ||
      (m.piece === 'p' && sinSalir(f.j, f.yo).some((x) => x.tipo === 'b' && alcanza(d.j, x.casilla).filter((s) => !d.j.get(s)).length > alcanza(f.j, x.casilla).filter((s) => !f.j.get(s)).length)),
    marcas: (f) => sinSalir(f.j, f.yo).map((x) => x.casilla),
  },
  {
    id: 'simplificar',
    titulo: () => 'Cambiar piezas, porque tengo ventaja',
    razon: (f) => (f.ventaja >= 3 && fuerza(f.j, f.rival) >= 5 ? `Tenés ${plural(f.ventaja, 'punto', 'puntos')} más en piezas. Con menos piezas en el tablero, esa ventaja pesa más.` : null),
    fin: (f) => (f.ventaja < 3 ? 'Ya no tenés tanta ventaja de piezas.' : 'Al rival casi no le quedan piezas para cambiar. Plan cumplido.'),
    sirve: (f, m, d) => (m.captured !== undefined && VALOR[m.captured] >= VALOR[m.piece] && m.captured !== 'p') ||
      (m.piece !== 'k' && m.piece !== 'p' && alcanza(d.j, m.to).some((s) => { const p = d.j.get(s); return p?.color === f.rival && p.type === m.piece }) && cambio(d.j, m.to).gana === 0),
  },
  {
    id: 'resistir',
    titulo: () => 'Crear problemas y evitar cambios',
    razon: (f) => (f.ventaja <= -3 && fuerza(f.j, f.yo) >= 5 ? `Tenés ${plural(-f.ventaja, 'punto', 'puntos')} menos en piezas. Si cambiás todo, le facilitás el trabajo al rival. Con más piezas en el tablero tenés más chances de complicarlo.` : null),
    fin: (f) => (f.ventaja > -3 ? 'Recuperaste terreno: ya no estás tan abajo.' : 'Casi no te quedan piezas para crear problemas.'),
    sirve: (_, m, d) => (!m.captured || VALOR[m.captured] !== VALOR[m.piece]) && atacaAlgo(d, m),
  },
  {
    id: 'peonPasado',
    titulo: (f) => `Avanzar mi peón de ${pasados(f, f.yo)[0]?.casilla ?? 'paso libre'}`,
    razon: (f) => {
      const p = f.etapa === 'apertura' ? undefined : pasados(f, f.yo)[0]
      return p && (f.etapa === 'final' || rango(p.casilla, f.yo) >= 4) ? `Tu peón de ${p.casilla} no tiene peones rivales que lo frenen. Si llega al final, se convierte en dama.` : null
    },
    fin: () => 'Ya no te queda un peón con el camino libre de peones.',
    sirve: (f, m, d) => {
      const p = pasados(f, f.yo)[0]
      if (!p) return false
      return m.from === p.casilla || (m.piece === 'r' && m.to[0] === p.casilla[0] && rango(m.to, f.yo) < rango(p.casilla, f.yo)) ||
        (m.piece === 'k' && distancia(m.to, p.casilla) < distancia(m.from, p.casilla)) ||
        (d.j.get(p.casilla)?.type === 'p' && d.j.attackers(p.casilla, f.yo).length > f.j.attackers(p.casilla, f.yo).length)
    },
    marcas: (f) => pasados(f, f.yo).slice(0, 1).map((x) => x.casilla),
  },
  {
    id: 'frenarPasado',
    titulo: (f) => `Frenar el peón de ${pasados(f, f.rival)[0]?.casilla ?? 'paso libre'}`,
    razon: (f) => {
      const p = pasados(f, f.rival)[0]
      return p && rango(p.casilla, f.rival) >= 5 ? `El peón rival de ${p.casilla} no tiene peones tuyos adelante y le ${8 - rango(p.casilla, f.rival) === 1 ? 'falta 1 paso' : `faltan ${8 - rango(p.casilla, f.rival)} pasos`} para coronar.` : null
    },
    fin: () => 'Ese peón ya no está por coronar.',
    sirve: (f, m, d) => {
      const p = pasados(f, f.rival)[0]
      if (!p) return false
      return m.to === p.casilla || (m.to[0] === p.casilla[0] && rango(m.to, f.rival) > rango(p.casilla, f.rival)) ||
        d.j.attackers(p.casilla, f.yo).length > f.j.attackers(p.casilla, f.yo).length || (m.piece === 'k' && distancia(m.to, p.casilla) < distancia(m.from, p.casilla))
    },
    marcas: (f) => pasados(f, f.rival).slice(0, 1).map((x) => x.casilla),
  },
  {
    id: 'reyActivo',
    titulo: () => 'Sacar mi rey a ayudar',
    razon: (f) => (f.etapa === 'final' && !f.suyas.some((x) => x.tipo === 'q') && rango(f.miRey, f.yo) <= 2 ? 'Quedan pocas piezas y el rival no tiene dama. Ahora tu rey puede salir: ayuda a los peones y ataca los del rival.' : null),
    fin: (f) => (rango(f.miRey, f.yo) > 2 ? 'Tu rey ya salió. Plan cumplido.' : 'Ahora hay piezas peligrosas para tu rey.'),
    sirve: (f, m) => m.piece === 'k' && rango(m.to, f.yo) > rango(m.from, f.yo),
    marcas: (f) => [f.miRey],
  },
  {
    id: 'centro',
    titulo: () => 'Pelear por el centro con un peón',
    razon: (f) => {
      const n = enCentro(f, f.yo).length
      return f.etapa === 'apertura' && n < 2 ? `${n === 0 ? 'Ningún peón tuyo está' : 'Tenés un solo peón'} en el centro (las casillas d4, e4, d5 y e5). Desde ahí las piezas llegan a todos lados.` : null
    },
    fin: (f) => (enCentro(f, f.yo).length >= 2 ? 'Ya tenés dos peones en el centro. Plan cumplido.' : 'La apertura ya pasó.'),
    sirve: (_, m) => m.piece === 'p' && (CENTRO.includes(m.to) || ['c4', 'c5'].includes(m.to) && rango(m.to, m.color) === 4),
    marcas: () => CENTRO as Square[],
  },
  {
    id: 'columna',
    titulo: (f) => `Llevar una torre a la columna ${f.abiertas.find((c) => !f.mias.some((x) => x.tipo === 'r' && x.casilla[0] === c)) ?? 'abierta'}`,
    razon: (f) => {
      if (f.etapa === 'apertura' || !f.mias.some((x) => x.tipo === 'r')) return null
      if (f.mias.some((x) => x.tipo === 'r' && f.abiertas.includes(x.casilla[0]))) return null
      return f.abiertas.length ? `La columna ${f.abiertas[0]} está abierta: no tiene ningún peón. Desde ahí una torre llega hasta el otro lado.` : null
    },
    fin: (f) => (f.mias.some((x) => x.tipo === 'r' && f.abiertas.includes(x.casilla[0])) ? 'Tu torre ya está en una columna abierta. Plan cumplido.' : 'Ya no hay una columna abierta para tus torres.'),
    sirve: (f, m) => (m.piece === 'r' && f.abiertas.includes(m.to[0])) || (m.isQueensideCastle() && f.abiertas.includes('d')) || (m.isKingsideCastle() && f.abiertas.includes('f')),
  },
  {
    id: 'peonDebil',
    titulo: (f) => `Atacar el peón débil de ${blancoDebil(f)?.casilla ?? 'al lado'}`,
    razon: (f) => {
      const p = f.etapa === 'apertura' ? undefined : blancoDebil(f)
      return p ? `El peón de ${p.casilla} está solo: no tiene peones al lado que lo defiendan. Si lo atacás, el rival tiene que cuidarlo con piezas.` : null
    },
    fin: () => 'Ese peón ya no está, o dejó de estar solo.',
    sirve: (f, m, d) => {
      const p = blancoDebil(f)
      return !!p && (m.to === p.casilla || d.j.attackers(p.casilla, f.yo).length > f.j.attackers(p.casilla, f.yo).length)
    },
    marcas: (f) => { const p = blancoDebil(f); return p ? [p.casilla] : [] },
  },
  {
    id: 'mejorarPeor',
    titulo: (f) => { const p = peorPieza(f); return p ? `Mejorar mi peor pieza: ${el(p.ficha.tipo)} de ${p.ficha.casilla}` : 'Mejorar mi peor pieza' },
    razon: (f) => {
      const p = peorPieza(f)
      return p ? `${mayus(el(p.ficha.tipo))} de ${p.ficha.casilla} casi no trabaja: ${p.llega === 0 ? 'no tiene ninguna casilla cómoda adonde ir' : `llega a ${plural(p.llega, 'casilla cómoda', 'casillas cómodas')}`}.` : null
    },
    fin: () => 'Tus piezas ya están mejor ubicadas.',
    sirve: (f, m, d) => {
      const p = peorPieza(f)
      if (!p) return false
      const donde = m.from === p.ficha.casilla ? m.to : p.ficha.casilla
      return d.j.get(donde)?.color === f.yo && llegada(d, donde) >= p.llega + 2
    },
    marcas: (f) => { const p = peorPieza(f); return p ? [p.ficha.casilla] : [] },
  },
]
/** El peón rival solo al que ya llega, o puede llegar, alguna pieza mía. */
function blancoDebil(f: Foto): Ficha | undefined {
  return aislados(f, f.rival).filter((p) => rango(p.casilla, f.rival) <= 5 && !f.mias.some((x) => x.tipo === 'p' && x.casilla[0] === p.casilla[0]))
    .sort((a, b) => f.j.attackers(a.casilla, f.rival).length - f.j.attackers(b.casilla, f.rival).length)[0]
}

export const planDe = (id: PlanId) => PLANES.find((p) => p.id === id)!

export interface Opcion { id: PlanId; titulo: string; razon: string; marcas: Square[]; jugadas: string[] }

/** Cuánto puede costar una jugada, en centésimos de peón, para seguir contando como buena. */
export const MARGEN = 45

/** Planes que tienen motivo en el tablero y al menos una buena jugada que los ayuda. */
export function planesPara(j: Chess, candidatas: Candidata[]): Opcion[] {
  const f = sacarFoto(j, j.turn())
  const mejor = candidatas[0]?.valor ?? 0
  const buenas = candidatas.filter((c) => mejor - c.valor <= MARGEN).map((c) => {
    const d = new Chess(j.fen())
    const m = d.move(deUci(c.uci))
    return { uci: c.uci, m, d: sacarFoto(d, f.yo) }
  })
  return PLANES.flatMap((p) => {
    const razon = p.razon(f)
    if (!razon) return []
    const jugadas = buenas.filter((b) => p.sirve(f, b.m, b.d)).map((b) => b.uci)
    return jugadas.length ? [{ id: p.id, titulo: p.titulo(f), razon, marcas: p.marcas?.(f) ?? [], jugadas }] : []
  })
}
