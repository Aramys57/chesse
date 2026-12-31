// Arma las tandas de situaciones y escribe sus preguntas y explicaciones. Todo sale del tablero y de lo que revisó el motor.
import { Chess, type Square } from 'chess.js'
import { esFem, lista, lo, mayus, un } from '../ajedrez/frases.ts'
import { deUci, otro, VALOR } from '../ajedrez/reglas.ts'
import { PIEZA } from '../ajedrez/textos.ts'
import type { Paso } from '../analisis/fallas.ts'
import { contar, type Logro, logro, presas } from '../analisis/logro.ts'
import { cambio, clavadaPor, pasar } from '../analisis/mirar.ts'
import type { Progreso } from '../datos/progreso.ts'
import type { SitRival, SitSegura, Situacion, TipoSituacion } from '../datos/situaciones.ts'

export type TipoTanda = Exclude<TipoSituacion, 'ventaja' | 'defensa'>
export const PASO_DE: Record<TipoTanda, Paso> = { rival: 1, jugada: 2, plan: 3, segura: 4 }
export const esDeTanda = (s: Situacion): s is Extract<Situacion, { tipo: TipoTanda }> => s.tipo !== 'ventaja' && s.tipo !== 'defensa'

/** Primero las que no hizo, de fáciles a difíciles; después las que salieron mal; al final, las más viejas. */
export function ordenar(todas: Situacion[], p: Progreso, azar = Math.random): Situacion[] {
  const hechas = todas.filter((s) => p.situaciones[s.id]?.bien).length
  const techo = hechas < 12 ? 1 : hechas < 35 ? 2 : 3
  const nota = (s: Situacion) => {
    const v = p.situaciones[s.id]
    if (!v) return (s.dif <= techo ? 0 : s.dif * 10) + azar()
    const dias = (Date.now() - Date.parse(v.cuando)) / 864e5
    return v.bien ? 100 - Math.min(dias, 60) + azar() : dias >= 1 ? 5 + azar() : 60 + azar()
  }
  return todas.map((s) => ({ s, n: nota(s) })).sort((a, b) => a.n - b.n).map((x) => x.s)
}

export function armarTanda(todas: Situacion[], p: Progreso, de: string, temas: string[], cuantas = 5, azar = Math.random): Situacion[] {
  if (de !== 'mezcla') {
    const deTipo = todas.filter((s) => s.tipo === de && (!temas.length || (s.tipo === 'jugada' && temas.includes(s.tema))))
    // Sin tema elegido, entre las jugadas van también posiciones donde no hay nada para ganar.
    if (de === 'jugada' && !temas.length) {
      const calma = (s: Situacion) => s.tipo === 'jugada' && (s.tema === 'tranquila' || s.tema === 'defender')
      return mezclar([...ordenar(deTipo.filter((s) => !calma(s)), p, azar).slice(0, 3), ...ordenar(deTipo.filter(calma), p, azar).slice(0, 2)], azar)
    }
    return ordenar(deTipo, p, azar).slice(0, cuantas)
  }
  const uno = (f: (s: Situacion) => boolean, n = 1) => ordenar(todas.filter(f), p, azar).slice(0, n)
  return mezclar([
    ...uno((s) => s.tipo === 'jugada' && s.tema !== 'tranquila' && s.tema !== 'defender'),
    ...uno((s) => s.tipo === 'jugada' && (s.tema === 'tranquila' || s.tema === 'defender')),
    ...uno((s) => s.tipo === 'rival'), ...uno((s) => s.tipo === 'segura'), ...uno((s) => s.tipo === 'plan'),
  ], azar)
}
function mezclar<T>(x: T[], azar = Math.random): T[] {
  const r = [...x]
  for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(azar() * (i + 1)); [r[i], r[k]] = [r[k], r[i]] }
  return r
}

const nombrar = (f: { tipo: keyof typeof PIEZA; casilla: string }) => (f.tipo === 'k' ? 'tu rey' : `tu ${PIEZA[f.tipo]} de ${f.casilla}`)
function opcionDe(l: Logro): string {
  switch (l.tipo) {
    case 'mate': return 'Dar jaque mate'
    case 'come': return `Comer tu ${PIEZA[l.pieza]} de ${l.casilla}`
    case 'doble': return `Atacar ${lista(l.objetivos.map(nombrar))} al mismo tiempo`
    case 'clavada': return `Comer ${nombrar(l.pieza)}, que no se puede mover`
    case 'descubierta': return `Atacar ${nombrar(l.objetivo)} corriendo otra pieza`
    case 'corona': return 'Coronar un peón'
    case 'gana': return `Ir por ${nombrar(l.pieza)}`
  }
}
/** Un orden fijo para cada situación: así la buena no está siempre en el mismo lugar. */
const orden = (id: string, texto: string) => [...(id + texto)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export interface OpcionTanda { id: string; texto: string; bien: boolean; comentario: string }
export function preguntaRival(s: SitRival): { opciones: OpcionTanda[]; verdad: string; desde: string; logro: Logro | null } {
  const desde = pasar(new Chess(s.fen))!.fen()
  const l = s.linea.length ? logro(desde, { uci: s.linea[0], linea: s.linea, mate: s.mate ?? null, valor: 0 }) : null
  const verdad = l ? contar(l, 'rival') : 'Esta vez no amenaza nada serio. Es buen momento para pensar en tu plan.'
  // Lo que podría caer un poco después tampoco es una opción falsa.
  const blancos = l ? presas(l) : []
  const falsas = s.falsas.filter((t) => !blancos.some((b) => t.endsWith(` ${b}`))).map((t) => ({ id: t, texto: t, bien: false, comentario: t.startsWith('Comer') ? `Esa pieza no corre peligro. ${verdad}` : `No tiene un jaque mate cerca. ${verdad}` }))
  const buena = l ? [{ id: 'si', texto: opcionDe(l), bien: true, comentario: verdad }] : []
  return {
    desde, verdad, logro: l,
    opciones: [...[...falsas, ...buena].sort((a, b) => orden(s.id, a.texto) - orden(s.id, b.texto)), { id: 'nada', texto: 'Nada serio', bien: !l, comentario: l ? `Hay algo serio. ${verdad}` : verdad }],
  }
}

export function explicarSegura(s: SitSegura): string {
  const j = new Chess(s.fen)
  const rival = j.turn(), en = s.casilla as Square
  const p = j.get(en)!
  const L = lo(p.type), ada = esFem(p.type) ? 'a' : 'o'
  const atacan = j.attackers(en, rival), cuidan = j.attackers(en, otro(rival))
  const quien = (x: Square) => { const t = j.get(x)!.type; return t === 'k' ? 'su rey' : `su ${PIEZA[t]} de ${x}` }
  const ataque = atacan.length === 1 ? `${mayus(L)} ataca ${quien(atacan[0])}` : `${mayus(L)} atacan ${atacan.length} piezas`
  if (!s.segura) {
    if (!cuidan.length) return `${ataque} y nadie ${L} defiende.`
    if (cuidan.every((x) => clavadaPor(j, x))) return `Parece defendid${ada}, pero no lo está: ${lista(cuidan.map((x) => `tu ${PIEZA[j.get(x)!.type]} de ${x}`))} no se puede mover, porque dejaría a tu rey en jaque.`
    const con = s.linea[0] ? j.get(s.linea[0].slice(0, 2) as Square)!.type : null
    if (con && con !== 'k' && VALOR[con] < VALOR[p.type]) return `Está defendid${ada}, pero ${L} puede comer ${un(con)}, que vale menos. Aunque vuelvas a comer, perdés en el cambio.`
    if (atacan.length > cuidan.length) return `${mayus(L)} atacan ${atacan.length} y ${L} ${cuidan.length === 1 ? 'defiende una sola' : `defienden ${cuidan.length}`}. Si contás los cambios, salís perdiendo ${cambio(j, en).gana === 1 ? 'un punto' : `${cambio(j, en).gana} puntos`}.`
    return `Está defendid${ada}, pero si contás los cambios uno por uno salís perdiendo ${cambio(j, en).gana === 1 ? 'un punto' : `${cambio(j, en).gana} puntos`}.`
  }
  if (!s.linea.length) {
    return `Parece atacad${ada}, pero no ${L} pueden comer. ${atacan.map((x) => (j.get(x)!.type === 'k' ? `Su rey no puede, porque ${cuidan.length ? `${L} defendés` : 'quedaría en jaque'}.` : `${mayus(quien(x))} no se puede mover: dejaría a su rey en jaque.`)).join(' ')}`
  }
  const vuelve = s.linea[1]?.slice(2, 4) === en
  return `${ataque}, pero está bien defendid${ada}. ${vuelve ? `Si ${L} comen, vos también comés y el rival no sale ganando.` : `Si ${L} comen, el rival no sale ganando. Miralo en el tablero.`}`
}

/** Jugada que da jaque mate enseguida, para marcarla distinto. */
export const esMate = (fen: string, uci: string) => { const j = new Chess(fen); j.move(deUci(uci)); return j.isCheckmate() }
