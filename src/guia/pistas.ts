// «Ayudame a pensar»: de a una pista. Primero una pregunta, después la zona, después la idea y recién al final la jugada.
import { Chess, type Square } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { PIEZA, enPalabras } from '../ajedrez/textos.ts'
import { deUci } from '../ajedrez/reglas.ts'
import { minus } from '../ajedrez/frases.ts'
import { contar, insinuar, logro, presas } from '../analisis/logro.ts'
import { casillaEn, col, fil, rango } from '../analisis/mirar.ts'
import { planDe, sacarFoto } from '../analisis/planes.ts'
import type { Turno } from '../analisis/turno.ts'
import { flecha, type PlanElegido } from './preguntas.ts'

export interface Pista { titulo: string; texto: string; zona: Square[]; formas: DrawShape[] }

const alrededor = (s: Square) => [-1, 0, 1].flatMap((dc) => [-1, 0, 1].flatMap((df) => casillaEn(col(s) + dc, fil(s) + df) ?? []))

export function pistasDe(t: Turno, plan: PlanElegido | null): Pista[] {
  const j = new Chess(t.fen)
  const f = sacarFoto(j, j.turn())
  const enPlan = plan && !t.amenaza && !t.oportunidad ? t.planes.find((p) => p.id === plan.id) : undefined
  const uci = enPlan?.jugadas[0] ?? t.mejores[0].uci
  const c = t.mejores.find((x) => x.uci === uci) ?? t.mejores[0]
  const m = new Chess(t.fen).move(deUci(uci))
  const l = t.oportunidad ?? logro(t.fen, c)
  const conocido = l && l.tipo !== 'gana' ? l : null

  const otroPlan = enPlan ?? t.planes.find((p) => p.jugadas.includes(uci))
  const pregunta = j.isCheck() ? 'Estás en jaque. Hay tres maneras de salir: mover el rey, tapar el ataque o comer la pieza que ataca. ¿Cuáles tenés?'
    : t.oportunidad ? '¿Hay algo urgente a tu favor? Mirá uno por uno tus jaques y tus capturas.'
      : t.amenaza ? '¿Qué cambió con la última jugada del rival? Mirá adónde llega ahora esa pieza.'
        : conocido ? '¿Hay algo para ganar? Mirá tus capturas y qué piezas rivales tienen poca defensa.'
          : enPlan ? `No hay nada urgente. ¿Qué jugada ayuda a tu plan: ${minus(planDe(enPlan.id).titulo(f))}?`
            : 'No hay nada urgente. ¿Cuál es tu pieza que menos hace? ¿Dónde estaría mejor?'

  const blancos = t.oportunidad || conocido ? presas((t.oportunidad ?? conocido)!) : []
  const centro = blancos[0] ?? (t.amenaza ? presas(t.amenaza.logro)[0] ?? m.to : m.to)
  const zona = [...new Set(alrededor(centro))]

  let idea: string
  if (conocido) idea = insinuar(conocido)
  else if (j.isCheck()) idea = m.piece === 'k' ? 'La mejor salida es mover el rey.' : m.captured ? 'Podés comer la pieza que da jaque.' : 'Podés tapar el jaque con una pieza.'
  else if (t.amenaza) idea = `${contar(t.amenaza.logro, 'rival')} Buscá cómo evitarlo.`
  else if (otroPlan) idea = `${otroPlan.titulo}. ${otroPlan.razon}`
  else if (m.isKingsideCastle() || m.isQueensideCastle()) idea = 'Poné tu rey a salvo.'
  else idea = `La jugada es con tu ${PIEZA[m.piece]} de ${m.from}.`

  const cierre = conocido ? contar(conocido, 'vos') : otroPlan && !t.amenaza ? otroPlan.razon : ''
  return [
    { titulo: 'Una pregunta', texto: pregunta, zona: [], formas: [] },
    { titulo: 'La zona', texto: t.amenaza && !t.oportunidad ? 'El problema está en esta parte del tablero.' : 'Mirá esta parte del tablero.', zona, formas: [] },
    { titulo: 'La idea', texto: idea, zona: [], formas: [] },
    { titulo: 'La jugada', texto: `${enPalabras(m)}. ${cierre}`.trim(), zona: [], formas: [flecha(uci, 'green')] },
  ]
}
export { rango }
