// Las preguntas de la partida guiada. Solo se pregunta lo que se pudo comprobar: si la posición es dudosa, no se pregunta.
import { Chess, type Square } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { PIEZA } from '../ajedrez/textos.ts'
import { esFem, lo, mayus } from '../ajedrez/frases.ts'
import { otro } from '../ajedrez/reglas.ts'
import type { Paso } from '../analisis/fallas.ts'
import { contar, insinuar, presas } from '../analisis/logro.ts'
import { ETAPA, type Etapa, fichas } from '../analisis/mirar.ts'
import { planDe, type PlanId, sacarFoto } from '../analisis/planes.ts'
import type { Turno } from '../analisis/turno.ts'
import type { NivelAyuda, Progreso } from '../datos/progreso.ts'

export interface Respuesta { id: string; texto: string; detalle?: string; bien: boolean; comentario: string }
export interface Pregunta {
  paso: Paso
  clase: 'amenaza' | 'nadaCambio' | 'urgente' | 'nadaUrgente' | 'plan' | 'sigue'
  texto: string
  /** Si está, se contesta tocando el tablero. */
  tocar?: { buenas: Square[]; comentario: (s: Square) => string }
  opciones: Respuesta[]
  /** Qué se dibuja después de contestar. */
  formas: DrawShape[]
}
export interface PlanElegido { id: PlanId; desde: number; etapa: Etapa }

export const flecha = (uci: string, brush: string): DrawShape => ({ orig: uci.slice(0, 2) as Square, dest: uci.slice(2, 4) as Square, brush })
export const circulo = (s: Square, brush: string): DrawShape => ({ orig: s, brush })

/** Por qué una pieza mía no corre peligro. Son cuentas sobre el tablero, no opiniones. */
export function porQueSegura(j: Chess, s: Square): string {
  const p = j.get(s)
  if (!p) return 'Ahí no hay ninguna pieza.'
  if (p.color !== j.turn()) return 'Esa pieza es del rival. Buscá entre las tuyas.'
  if (p.type === 'k') return 'Tu rey no está en jaque y no hay un jaque mate cerca.'
  const n = j.attackers(s, otro(p.color)).length
  const nombre = `Tu ${PIEZA[p.type]} de ${s}`
  return n === 0 ? `${nombre} está ${esFem(p.type) ? 'tranquila' : 'tranquilo'}: nadie ${lo(p.type)} ataca.` : `A tu ${PIEZA[p.type]} de ${s} ${lo(p.type)} atacan, pero está bien ${esFem(p.type) ? 'defendida' : 'defendido'}: si ${lo(p.type)} comen, no salen ganando.`
}

export function preguntaCambio(t: Turno): Pregunta | null {
  const j = new Chess(t.fen)
  if (t.amenaza) {
    const l = t.amenaza.logro
    const formas = [flecha(t.amenaza.linea[0], 'red'), ...presas(l).map((s) => circulo(s, 'red'))]
    const verdad = contar(l, 'rival')
    if (l.tipo === 'mate' || l.tipo === 'corona') {
      const segura = fichas(j).find((f) => f.color === j.turn() && f.tipo !== 'k' && f.tipo !== 'p' && !t.peligro.some((x) => x.casilla === f.casilla))
      return {
        paso: 1, clase: 'amenaza', texto: '¿Qué cambió? ¿Qué quiere hacer ahora el rival?', formas,
        opciones: [
          ...(segura ? [{ id: 'comer', texto: `Comer tu ${PIEZA[segura.tipo]} de ${segura.casilla}`, bien: false, comentario: `${porQueSegura(j, segura.casilla)} Hay algo más serio. ${verdad}` }] : []),
          { id: 'si', texto: l.tipo === 'mate' ? 'Darte jaque mate' : 'Coronar un peón', bien: true, comentario: verdad },
          { id: 'nada', texto: 'Nada serio', bien: false, comentario: `Hay algo serio. ${verdad}` },
        ],
      }
    }
    const buenas = [...new Set([...presas(l), ...t.peligro.map((p) => p.casilla)])]
    return {
      paso: 1, clase: 'amenaza', texto: '¿Qué cambió? Tocá la pieza tuya que está en peligro.', formas,
      tocar: { buenas, comentario: (s) => (buenas.includes(s) ? verdad : `${porQueSegura(j, s)} La que corre peligro es otra. ${verdad}`) },
      opciones: [{ id: 'nada', texto: 'Ninguna está en peligro', bien: false, comentario: `Hay una en peligro. ${verdad}` }],
    }
  }
  if (t.tranquilo) return {
    paso: 1, clase: 'nadaCambio', texto: '¿Qué cambió? Tocá la pieza tuya que está en peligro.', formas: [],
    tocar: { buenas: [], comentario: (s) => `${porQueSegura(j, s)} Esta vez no hay ninguna en peligro.` },
    opciones: [{ id: 'nada', texto: 'Ninguna está en peligro', bien: true, comentario: 'Bien visto: el rival no amenaza nada serio. Podés pensar en lo tuyo.' }],
  }
  return null
}

export function preguntaUrgente(t: Turno): Pregunta | null {
  if (!t.oportunidad && !t.nadaUrgente) return null
  const o = t.oportunidad, a = t.amenaza
  const nota = o ? `${insinuar(o)} Buscalo en el tablero.` : 'No hay jaques ni capturas que te sirvan, y el rival no amenaza nada serio. Es momento de pensar en tu plan.'
  return {
    paso: 2, clase: o ? 'urgente' : 'nadaUrgente', texto: '¿Hay algo urgente? Mirá jaques, capturas y amenazas, tuyos y de él.', formas: [],
    opciones: [
      { id: 'ganar', texto: 'Sí, puedo ganar algo', bien: !!o, comentario: o ? `Sí. ${nota}` : `Esta vez no. ${nota}` },
      { id: 'defender', texto: 'Sí, tengo que defenderme', bien: !!a, comentario: a ? `Sí. ${contar(a.logro, 'rival')}${o ? ' Pero vos también tenés algo.' : ''}` : `El rival no amenaza nada serio. ${nota}` },
      { id: 'nada', texto: 'No, nada urgente', bien: !o && !a, comentario: o ? `Hay algo a tu favor. ${nota}` : nota },
    ],
  }
}

export function preguntaPlan(t: Turno, texto = '¿Cuál es tu plan? Elegí uno. Todos sirven en esta posición.'): Pregunta | null {
  if (t.planes.length < 2) return null
  return {
    paso: 3, clase: 'plan', texto, formas: [],
    opciones: t.planes.slice(0, 3).map((p) => ({ id: p.id, texto: p.titulo, detalle: p.razon, bien: true, comentario: p.razon })),
  }
}

export function preguntaSigue(t: Turno, plan: PlanElegido): Pregunta | null {
  const def = planDe(plan.id)
  const j = new Chess(t.fen)
  const f = sacarFoto(j, j.turn())
  const razon = def.razon(f)
  if (razon && plan.etapa === t.etapa) return null
  const porque = razon ?? def.fin(f)
  const nueva = plan.etapa !== t.etapa ? `Ahora están en ${t.etapa === 'medio' ? 'el medio juego' : t.etapa === 'final' ? 'el final' : 'la apertura'}. ` : ''
  return {
    paso: 3, clase: 'sigue', texto: `La posición cambió. Tu plan era: ${def.titulo(f).toLowerCase()}. ¿Sigue sirviendo?`, formas: [],
    opciones: [
      { id: 'si', texto: 'Sí, lo sigo', bien: !!razon, comentario: `${nueva}${porque}` },
      { id: 'no', texto: 'No, necesito otro', bien: !razon, comentario: razon ? `${nueva}Todavía tiene sentido, aunque lo podés cambiar. ${razon}` : `${nueva}${porque}` },
    ],
  }
}

/** Si ya hizo la tarea de un paso, cada tanto igual se pregunta. Con ayuda en 0 no se pregunta nunca. */
const SE_PREGUNTA: Record<NivelAyuda, number> = { 3: 1, 2: 0.65, 1: 0.3, 0: 0 }

export interface Momento { t: Turno; progreso: Progreso; plan: PlanElegido | null; jugadas: number; ultimaPregunta: number; azar?: () => number }

/** Elige si vale la pena preguntar algo en este turno, y qué. Como mucho una pregunta por turno. */
export function queSePregunta({ t, progreso, plan, jugadas, ultimaPregunta, azar = Math.random }: Momento): Pregunta | null {
  if (new Chess(t.fen).isCheck()) return null
  const toca = (n: Paso, x = 1) => azar() < SE_PREGUNTA[progreso.pasos[n].nivel] * x
  const descanso = ultimaPregunta < 0 ? 99 : (jugadas - ultimaPregunta) / 2
  if (t.amenaza && toca(1)) return preguntaCambio(t)
  if (t.oportunidad && toca(2)) return preguntaUrgente(t)
  if (t.amenaza || t.oportunidad) return null
  if (plan && descanso >= 2 && progreso.pasos[3].nivel > 0) {
    const s = preguntaSigue(t, plan)
    if (s) return s
  }
  if (!plan && jugadas >= 4 && toca(3)) return preguntaPlan(t)
  // Cada tanto se pregunta también cuando no pasa nada. Si no, la pregunta misma sería la pista.
  if (descanso >= 3 && jugadas >= 6) {
    if (t.tranquilo && toca(1, 0.3)) return preguntaCambio(t)
    if (t.nadaUrgente && toca(2, 0.25)) return preguntaUrgente(t)
  }
  return null
}

export const nombreEtapa = (e: Etapa) => ETAPA[e].nombre
export { mayus }
