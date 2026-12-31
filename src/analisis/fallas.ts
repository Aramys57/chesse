// Por qué una jugada salió mal y qué paso de la rutina la habría evitado.
// Si no se puede comprobar el motivo, `tipo` es «otra» y no se culpa a ningún paso.
import { Chess, type Square } from 'chess.js'
import { deUci, VALOR } from '../ajedrez/reglas.ts'
import { el, mayus } from '../ajedrez/frases.ts'
import { PIEZA } from '../ajedrez/textos.ts'
import type { Candidata } from '../motor/uci.ts'
import { enPeligro, pasar } from './mirar.ts'
import { contar, type Logro, logro } from './logro.ts'

export type Paso = 1 | 2 | 3 | 4
export type TipoFalla = 'mate' | 'amenaza' | 'dejada' | 'destapada' | 'respuesta' | 'oportunidad' | 'matePerdido' | 'otra'

export interface Falla {
  tipo: TipoFalla
  paso: Paso | null
  texto: string
  /** Lo que pasa después de la jugada, empezando por la respuesta del rival. */
  linea: string[]
  /** Pieza mía que se pierde, si se sabe. */
  pierde?: Square
  /** Puntos que se pierden o se dejan de ganar. */
  puntos: number
}

/** Más de diez peones de ventaja es lo mismo que diez: la partida ya está definida. */
export const tope = (v: number) => Math.max(-1000, Math.min(1000, v))
/** Chance de ganar, de 0 a 1, según la cuenta que usa Lichess con millones de partidas. */
export const chance = (v: number) => 1 / (1 + Math.exp(-0.00368208 * tope(v)))

export const FALLAS: Record<TipoFalla, { corto: string; consejo: string }> = {
  mate: { corto: 'Permitir un jaque mate', consejo: 'Antes de mover, mirá qué jaques le quedan al rival.' },
  amenaza: { corto: 'No ver qué amenazaba el rival', consejo: 'Después de cada jugada del rival, preguntate qué pieza tuya quedó atacada.' },
  dejada: { corto: 'Dejar una pieza donde te la comen', consejo: 'Antes de soltar la pieza, mirá quién ataca esa casilla.' },
  destapada: { corto: 'Mover una pieza que defendía a otra', consejo: 'Antes de mover, fijate qué estaba cuidando esa pieza.' },
  respuesta: { corto: 'No ver la respuesta del rival', consejo: 'Antes de soltar la pieza, buscá la mejor respuesta del rival: jaques, capturas y amenazas.' },
  oportunidad: { corto: 'Dejar pasar algo que podías ganar', consejo: 'En cada turno, mirá tus jaques y tus capturas antes que nada.' },
  matePerdido: { corto: 'Dejar pasar un jaque mate', consejo: 'Cuando el rey rival tenga pocas salidas, probá todos los jaques.' },
  otra: { corto: 'Otros errores', consejo: 'Jugá más despacio en los momentos raros.' },
}

interface Datos {
  fen: string
  uci: string
  /** Lo mejor que había. */
  mejor: Candidata
  /** La mejor respuesta del rival a la jugada que se hizo. */
  respuesta: Candidata | undefined
  /** Lo que haría el rival si yo no moviera nada. */
  nula: Candidata | null
}

export function porQueFalla({ fen, uci, mejor, respuesta, nula }: Datos): Falla {
  const antes = new Chess(fen)
  const yo = antes.turn()
  const j = new Chess(fen)
  const m = j.move(deUci(uci))
  const linea = respuesta?.linea ?? []
  const contra: Logro | null = respuesta ? logro(m.after, respuesta) : null
  const perdido: Logro | null = mejor.uci === uci ? null : logro(fen, mejor)
  const sigueBien = respuesta ? tope(-respuesta.valor) : 0

  // ¿Dejé que me hicieran algo, o dejé pasar algo mío? Pesa más lo que más vale.
  const pesoContra = contra ? contra.neto - (m.captured ? VALOR[m.captured] : 0) : 0
  if (perdido?.tipo === 'come' && perdido.casilla === m.to && pesoContra >= 1) {
    return { tipo: 'respuesta', paso: 4, texto: `Comer en ${m.to} estaba bien, pero convenía hacerlo con ${el(perdido.conTipo)}${perdido.conTipo === 'k' ? '' : ` de ${perdido.con}`}. Mirá en el tablero lo que pasa si no.`, linea, puntos: pesoContra }
  }
  if (perdido && (perdido.neto > pesoContra || pesoContra < 1) && (perdido.tipo === 'mate' || sigueBien > -150 || pesoContra < 1)) {
    if (perdido.tipo === 'mate') return { tipo: 'matePerdido', paso: 2, texto: `Dejaste pasar algo grande. ${contar(perdido, 'vos').replace('Podés', 'Podías').replace('Hay', 'Había')}`, linea, puntos: 100 }
    if (perdido.neto >= 1 && perdido.tipo !== 'gana') return { tipo: 'oportunidad', paso: 2, texto: `Dejaste pasar una oportunidad. ${contar(perdido, 'vos').replace('Podés', 'Podías')}`, linea, puntos: perdido.neto }
  }
  if (!contra || pesoContra < 1) return { tipo: 'otra', paso: null, texto: 'Esta jugada empeora tu posición, pero no la puedo explicar en una frase sin arriesgarme a decirte algo falso. Mirá en el tablero lo que viene después.', linea, puntos: 0 }

  if (contra.tipo === 'mate') {
    const ya = nula?.mate != null && nula.mate > 0
    return { tipo: 'mate', paso: ya ? 1 : 4, texto: ya ? `El rival ya amenazaba jaque mate y esta jugada no lo frena. ${contar(contra, 'rival')}` : `Después de esta jugada, el rival ${contra.en === 1 ? 'te da jaque mate' : `tiene un jaque mate en ${contra.en} jugadas`}.`, linea, puntos: 100 }
  }
  if (contra.tipo === 'come') {
    const base = { linea, pierde: contra.casilla, puntos: contra.neto }
    if (contra.casilla === m.to) {
      return { ...base, tipo: 'dejada', paso: 4, texto: `En ${m.to}, tu ${PIEZA[j.get(m.to)!.type]} queda donde ${contra.pieza === 'r' || contra.pieza === 'q' ? 'la' : 'lo'} pueden comer: ${el(contra.conTipo)}${contra.conTipo === 'k' ? '' : ` de ${contra.con}`} llega ahí. ${contra.razon}`.trim() }
    }
    const previa = enPeligro(antes, yo).find((p) => p.casilla === contra.casilla)
    if (previa) {
      return { ...base, tipo: 'amenaza', paso: 1, texto: `Tu ${PIEZA[contra.pieza]} de ${contra.casilla} ya estaba en peligro antes de tu jugada: ${contra.conTipo === 'k' ? 'el rey' : el(contra.conTipo)}${contra.conTipo === 'k' ? '' : ` de ${contra.con}`} ${contra.pieza === 'r' || contra.pieza === 'q' ? 'la' : 'lo'} atacaba. Y sigue ahí. ${contra.razon}`.trim() }
    }
    if (antes.attackers(contra.casilla, yo).includes(m.from)) {
      return { ...base, tipo: 'destapada', paso: 4, texto: `${mayus(el(m.piece))} que moviste defendía a tu ${PIEZA[contra.pieza]} de ${contra.casilla}. ${contar({ ...contra, razon: '' }, 'rival').replace('Puede comer', 'Ahora el rival puede comer')} ${contra.razon}`.trim() }
    }
    return { ...base, tipo: 'respuesta', paso: 4, texto: `Después de esta jugada, el rival tiene una buena respuesta. ${contar(contra, 'rival')}` }
  }
  const yaEstaba = nula && nula.uci === respuesta!.uci && logro(pasar(antes)?.fen() ?? fen, nula)?.tipo === contra.tipo
  if (contra.tipo === 'gana' && contra.neto < 2) return { tipo: 'otra', paso: null, texto: 'Esta jugada empeora tu posición. Mirá en el tablero lo que viene después.', linea, puntos: 0 }
  return { tipo: yaEstaba ? 'amenaza' : 'respuesta', paso: yaEstaba ? 1 : 4, texto: `${yaEstaba ? 'El rival ya preparaba esto y la jugada no lo frena.' : 'Después de esta jugada, el rival tiene una buena respuesta.'} ${contar(contra, 'rival')}`, linea, puntos: contra.neto }
}

/** La pregunta que ayuda a ver el problema, sin decir cuál es. */
export function pistaDe(f: Falla): string {
  switch (f.tipo) {
    case 'mate': return 'Fijate en tu rey. ¿Qué jaques le quedan al rival después de esto?'
    case 'amenaza': return 'Mirá de nuevo la última jugada del rival. ¿Qué pieza tuya está atacando?'
    case 'dejada': return 'Mirá la casilla adonde va tu pieza. ¿Quién la puede comer ahí?'
    case 'destapada': return 'Mirá la pieza que estás moviendo. ¿Qué estaba cuidando?'
    case 'respuesta': return 'Ponete en el lugar del rival. ¿Qué jaque, captura o amenaza tiene después de esto?'
    case 'oportunidad': return 'Antes de esta jugada, mirá tus jaques y tus capturas. ¿Hay algo para ganar?'
    case 'matePerdido': return 'Mirá al rey rival. ¿Probaste todos los jaques?'
    case 'otra': return 'Esta jugada te complica. ¿Qué te puede responder el rival?'
  }
}
