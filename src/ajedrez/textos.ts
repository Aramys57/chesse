import type { Move, PieceSymbol } from 'chess.js'
import type { Color, Final } from './reglas.ts'

export const PIEZA: Record<PieceSymbol, string> = {
  p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey',
}
const LETRA: Record<PieceSymbol, string> = { p: '', n: 'C', b: 'A', r: 'T', q: 'D', k: 'R' }

const mayuscula = (s: string) => s[0].toUpperCase() + s.slice(1)
export const bando = (c: Color) => (c === 'w' ? 'blancas' : 'negras')

/** La jugada en palabras: «Caballo a f3», «Alfil come en f7, jaque». */
export function enPalabras(m: Move): string {
  let texto: string
  if (m.isKingsideCastle()) texto = 'Enroque corto'
  else if (m.isQueensideCastle()) texto = 'Enroque largo'
  else {
    // La notación dice «Cbd2» cuando dos caballos llegan a la misma casilla: ahí hace falta aclarar cuál es.
    const dudosa = m.piece !== 'p' && m.san.replace(/[x+#]/g, '').length > 3
    texto = mayuscula(PIEZA[m.piece]) + (dudosa ? ` de ${m.from}` : '')
    if (m.isEnPassant()) texto += ` come al paso en ${m.to}`
    else if (m.captured) texto += ` come ${PIEZA[m.captured]} en ${m.to}`
    else texto += ` a ${m.to}`
    if (m.promotion) texto += ` y se convierte en ${PIEZA[m.promotion]}`
  }
  if (m.san.endsWith('#')) texto += ', jaque mate'
  else if (m.san.endsWith('+')) texto += ', jaque'
  return texto
}

/** La misma jugada en notación corta en español: Cf3, Axf7+. */
export function enCorto(san: string): string {
  return san.replace(/[NBRQK]/g, (l) => LETRA[l.toLowerCase() as PieceSymbol])
}

export interface TextoFinal { titulo: string; porque: string }

/** Cómo terminó la partida y por qué, contado para el que jugó con `yo`. */
export function textoFinal(final: Final, yo: Color): TextoFinal {
  const gane = final.ganador === yo
  switch (final.motivo) {
    case 'mate':
      return gane
        ? { titulo: 'Ganaste: jaque mate', porque: 'El rey rival está atacado y no tiene cómo salvarse: no puede moverse a un lugar seguro, ni tapar el ataque, ni comer la pieza que lo ataca.' }
        : { titulo: 'Perdiste: jaque mate', porque: 'Tu rey está atacado y no tiene cómo salvarse: no puede moverse a un lugar seguro, ni tapar el ataque, ni comer la pieza que lo ataca.' }
    case 'abandono':
      return gane
        ? { titulo: 'Ganaste: el rival abandonó', porque: 'Abandonar es dar la partida por perdida antes del jaque mate.' }
        : { titulo: 'Abandonaste la partida', porque: 'Abandonar es dar la partida por perdida antes del jaque mate. Cuenta como derrota.' }
    case 'ahogado':
      return { titulo: 'Tablas por ahogado', porque: 'Tablas quiere decir empate. Al que le toca jugar no le queda ninguna jugada permitida, pero su rey no está en jaque. Por eso no es mate y nadie gana.' }
    case 'material':
      return { titulo: 'Tablas: no alcanzan las piezas', porque: 'Tablas quiere decir empate. Con las piezas que quedan, ninguno de los dos puede llegar a dar jaque mate.' }
    case 'repeticion':
      return { titulo: 'Tablas por repetición', porque: 'Tablas quiere decir empate. La misma posición apareció tres veces, con el mismo turno. En un torneo hay que pedirlas; acá se dan solas.' }
    case 'cincuenta':
      return { titulo: 'Tablas por 50 jugadas', porque: 'Tablas quiere decir empate. Pasaron 50 jugadas de cada lado sin que nadie comiera una pieza ni moviera un peón. En un torneo hay que pedirlas; acá se dan solas.' }
  }
}
