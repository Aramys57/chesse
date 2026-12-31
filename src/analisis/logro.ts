// Qué consigue una jugada, contado solo si la línea del motor lo confirma. Si no se reconoce la idea, devuelve null
// y la app muestra la secuencia en el tablero en vez de inventar una explicación.
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import { type Color, deUci, otro, VALOR } from '../ajedrez/reglas.ts'
import { el, lista, lo, mayus } from '../ajedrez/frases.ts'
import { PIEZA } from '../ajedrez/textos.ts'
import type { Candidata } from '../motor/uci.ts'
import { alcanza, cambio, clavadaPor, type Ficha, fichas, ventaja } from './mirar.ts'

interface Comun { neto: number }
export type Logro = Comun & (
  | { tipo: 'mate'; en: number }
  | { tipo: 'come'; pieza: PieceSymbol; casilla: Square; con: Square; conTipo: PieceSymbol; razon: string }
  | { tipo: 'doble'; con: PieceSymbol; en: Square; objetivos: Ficha[]; cae: Square }
  | { tipo: 'descubierta'; mueve: PieceSymbol; ataca: Ficha; objetivo: Ficha }
  | { tipo: 'clavada'; pieza: Ficha; por: Square; porTipo: PieceSymbol }
  | { tipo: 'corona'; en: Square }
  | { tipo: 'gana'; pieza: Ficha }
)

export function jugar(fen: string, linea: readonly string[], max = 99): { j: Chess; hechas: Move[] } {
  const j = new Chess(fen)
  const hechas: Move[] = []
  for (const u of linea.slice(0, max)) {
    try { hechas.push(j.move(deUci(u))) } catch { break }
  }
  return { j, hechas }
}

/** Puntos que gana el que mueve al terminar la línea, sin cortar en la mitad de un cambio de piezas. */
export function neto(fen: string, linea: readonly string[], max = 8): number {
  const { j, hechas } = jugar(fen, linea, max)
  if (!hechas.length) return 0
  const yo = hechas[0].color
  const antes = ventaja(new Chess(fen), yo)
  const ultima = hechas.at(-1)!
  const vuelta = ultima.captured ? cambio(j, ultima.to).gana : 0
  return ventaja(j, yo) - antes + (j.turn() === yo ? vuelta : -vuelta)
}

/** Por qué se puede comer esa pieza. Solo hechos: cuántas la atacan, cuántas la defienden, cuánto valen. */
export function razonDe(j: Chess, casilla: Square, atacante: Square): string {
  const v = j.get(casilla)!
  const a = j.get(atacante)!
  const ataques = j.attackers(casilla, a.color).length
  const defensas = j.attackers(casilla, v.color).length
  if (defensas === 0) return `Nadie ${lo(v.type)} defiende.`
  if (a.type !== 'k' && VALOR[a.type] < VALOR[v.type]) return `${mayus(el(v.type))} vale más que ${el(a.type)}.`
  if (ataques > defensas) return `${mayus(lo(v.type))} ${ataques === 1 ? 'ataca una pieza' : `atacan ${ataques} piezas`} y ${lo(v.type)} ${defensas === 1 ? 'defiende una' : `defienden ${defensas}`}.`
  const clavado = j.attackers(casilla, v.color).find((d) => clavadaPor(j, d))
  if (clavado) return `${mayus(el(j.get(clavado)!.type))} de ${clavado} no ${lo(v.type)} puede defender: si se mueve, deja al rey en jaque.`
  return ''
}

export function logro(fen: string, c: Candidata): Logro | null {
  if (c.mate !== null && c.mate > 0) return c.mate <= 5 ? { tipo: 'mate', en: c.mate, neto: 100 } : null
  if (c.mate !== null) return null
  const n = neto(fen, c.linea)
  if (n < 1) return null
  const antes = new Chess(fen)
  const { hechas } = jugar(fen, c.linea, 8)
  const primera = hechas[0]
  if (!primera) return null
  const yo = primera.color
  const rival = otro(yo)
  const tercera = hechas[2]

  let come: Logro | null = null
  if (primera.captured && !primera.isEnPassant()) {
    const g = cambio(antes, primera.to)
    if (g.gana >= 1 && n >= Math.min(g.gana, 2)) {
      come = { tipo: 'come', pieza: primera.captured, casilla: primera.to, con: primera.from, conTipo: primera.piece, razon: razonDe(antes, primera.to, primera.from), neto: n }
      // Si lo que se gana es bastante más que esa pieza, la idea es otra: se sigue mirando.
      if (n < g.gana + 2) return come
    }
  }
  if (hechas.some((m, i) => i % 2 === 0 && m.promotion && i <= 4)) {
    return { tipo: 'corona', en: hechas.find((m) => m.color === yo && m.promotion)!.to, neto: n }
  }

  const despues = new Chess(primera.after)
  if (tercera?.captured) {
    const valeLaPena = (s: Square, mio: PieceSymbol) => {
      const p = despues.get(s)
      return p && p.color === rival && (p.type === 'k' || VALOR[p.type] > VALOR[mio] || (p.type !== 'p' && despues.attackers(s, rival).length === 0))
    }
    const tipoMio = despues.get(primera.to)!.type
    if (tercera.from === primera.to) {
      const objetivos = alcanza(despues, primera.to).filter((s) => valeLaPena(s, tipoMio)).map((s) => ({ casilla: s, tipo: despues.get(s)!.type, color: rival }))
      if (objetivos.length >= 2 && objetivos.some((o) => o.casilla === tercera.to)) {
        return { tipo: 'doble', con: tipoMio, en: primera.to, objetivos, cae: tercera.to, neto: n }
      }
      const presa = despues.get(tercera.to)
      if (presa?.color === rival && presa.type !== 'p' && clavadaPor(despues, tercera.to) === primera.to) {
        return { tipo: 'clavada', pieza: { casilla: tercera.to, tipo: presa.type, color: rival }, por: primera.to, porTipo: tipoMio, neto: n }
      }
    } else {
      // Otra pieza mía empezó a atacar porque la primera se corrió del medio.
      const presa = despues.get(tercera.to)
      const atacaba = antes.attackers(tercera.to, yo).includes(tercera.from)
      if (presa?.color === rival && presa.type !== 'p' && !atacaba && despues.attackers(tercera.to, yo).includes(tercera.from)) {
        return { tipo: 'descubierta', mueve: primera.piece, ataca: { casilla: tercera.from, tipo: tercera.piece, color: yo }, objetivo: { casilla: tercera.to, tipo: presa.type, color: rival }, neto: n }
      }
    }
  }
  if (come) return come
  // Se sabe qué gana, pero no con qué idea.
  const comidas = hechas.filter((m) => m.color === yo && m.captured).sort((a, b) => VALOR[b.captured!] - VALOR[a.captured!])
  const mayor = comidas[0]
  if (!mayor || n < 2) return null
  const estaba = antes.get(mayor.to)
  if (!estaba || estaba.color !== rival || estaba.type !== mayor.captured) return null
  return { tipo: 'gana', pieza: { casilla: mayor.to, tipo: mayor.captured!, color: rival }, neto: n }
}

const nombrar = (f: Ficha, de: 'tu' | 'su') => (f.tipo === 'k' ? `${de} rey` : `${de} ${el(f.tipo).split(' ')[1]} de ${f.casilla}`)

/** El logro en palabras. `quien` es el que lo consigue: vos o el rival. */
export function contar(l: Logro, quien: 'vos' | 'rival'): string {
  const mio = quien === 'vos'
  const de = mio ? 'su' : 'tu'
  switch (l.tipo) {
    case 'mate':
      return l.en === 1 ? (mio ? 'Podés dar jaque mate ahora.' : 'Puede dar jaque mate en la próxima jugada.') : mio ? `Hay un jaque mate en ${l.en} jugadas.` : `Tiene un jaque mate en ${l.en} jugadas.`
    case 'come':
      return `${mio ? 'Podés comer' : 'Puede comer'} ${mio ? el(l.pieza) : `tu ${PIEZA[l.pieza]}`} de ${l.casilla} con ${mio ? 'tu' : 'su'} ${PIEZA[l.conTipo]}${l.conTipo === 'k' ? '' : ` de ${l.con}`}.${l.razon ? ` ${l.razon}` : ''}`
    case 'doble':
      return `${mio ? 'Tu' : 'Su'} ${PIEZA[l.con]} en ${l.en} ataca a la vez ${lista(l.objetivos.map((o) => nombrar(o, de)))}. ${mio ? 'El rival no puede' : 'No podés'} salvar todo.`
    case 'descubierta':
      return `Al correrse ${mio ? 'tu' : 'su'} ${PIEZA[l.mueve]}, ${mio ? 'tu' : 'su'} ${PIEZA[l.ataca.tipo]} de ${l.ataca.casilla} pasa a atacar ${nombrar(l.objetivo, de)}. Eso se llama ataque a la descubierta.`
    case 'clavada':
      return `${mio ? 'Tu' : 'Su'} ${PIEZA[l.porTipo]} en ${l.por} clava ${nombrar(l.pieza, de)}: si se mueve, el rey queda en jaque. Por eso ${mio ? 'lo podés comer' : 'te lo puede comer'}.`.replace(/\blo podés|te lo puede/, (s) => (l.pieza.tipo === 'r' || l.pieza.tipo === 'q' ? s.replace('lo', 'la') : s))
    case 'corona':
      return `${mio ? 'Tu' : 'Su'} peón llega a ${l.en} y se convierte en dama.`
    case 'gana':
      return `${mio ? 'En pocas jugadas ganás' : 'En pocas jugadas se queda con'} ${mio ? el(l.pieza.tipo) : `tu ${PIEZA[l.pieza.tipo]}`} de ${l.pieza.casilla}.`
  }
}

/** Nada más que la idea, sin decir la jugada. Para las pistas. */
export function insinuar(l: Logro): string {
  switch (l.tipo) {
    case 'mate': return l.en === 1 ? 'Hay un jaque mate en una jugada.' : 'El rey rival está en problemas. Empezá mirando los jaques.'
    case 'come': return l.razon.startsWith('Nadie') ? 'Hay una pieza rival que nadie defiende.' : 'Hay una captura que te conviene. Contá cuánto comés y cuánto te comen.'
    case 'doble': return 'Buscá una casilla desde donde ataques dos cosas a la vez.'
    case 'descubierta': return 'Tenés una pieza que tapa a otra tuya. Si se corre, la de atrás ataca.'
    case 'clavada': return 'Hay una pieza rival delante de su rey, en la misma línea. Si se mueve, queda en jaque.'
    case 'corona': return 'Mirá tus peones: hay uno cerca de coronar.'
    case 'gana': return `El blanco es ${el(l.pieza.tipo)} de ${l.pieza.casilla}. Pensá cómo atacarla sin que se escape.`.replace('atacarla', l.pieza.tipo === 'r' || l.pieza.tipo === 'q' ? 'atacarla' : 'atacarlo')
  }
}
export const presas = (l: Logro): Square[] =>
  l.tipo === 'come' ? [l.casilla] : l.tipo === 'doble' ? l.objetivos.map((o) => o.casilla) : l.tipo === 'descubierta' ? [l.objetivo.casilla] : l.tipo === 'clavada' || l.tipo === 'gana' ? [l.pieza.casilla] : []

export const hayPieza = (j: Chess, c: Color, t: PieceSymbol) => fichas(j).some((f) => f.color === c && f.tipo === t)
