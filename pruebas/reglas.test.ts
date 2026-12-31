import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { armar, aUci, destinos, esCoronacion, finalDe, material } from '../src/ajedrez/reglas.ts'
import { enCorto, enPalabras, textoFinal } from '../src/ajedrez/textos.ts'

const ultima = (fen: string, uci: string) => {
  const j = armar([uci], fen)
  return j.history({ verbose: true }).at(-1)!
}

// Cantidad de posiciones posibles a cierta profundidad. Son valores publicados y comprobados por muchos programas
// (chessprogramming.org, «Perft Results»). Si una regla estuviera mal, no darían igual.
describe('cantidad de jugadas conocidas', () => {
  const casos: [string, string, number[]][] = [
    ['inicial', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902]],
    ['enroques y capturas (Kiwipete)', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['captura al paso y clavadas', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['coronaciones', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['coronación con jaque', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ]
  for (const [nombre, fen, totales] of casos)
    it(nombre, () => {
      totales.forEach((n, i) => expect(new Chess(fen).perft(i + 1)).toBe(n))
    }, 60_000)
})

describe('enroque', () => {
  const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
  it('permite los dos', () => {
    expect(destinos(new Chess(fen)).get('e1')).toEqual(expect.arrayContaining(['g1', 'c1']))
    expect(armar(['e1g1'], fen).get('f1')).toEqual({ type: 'r', color: 'w' })
    expect(armar(['e1c1'], fen).get('d1')).toEqual({ type: 'r', color: 'w' })
  })
  it('no deja pasar por una casilla atacada, ni salir de un jaque', () => {
    expect(destinos(new Chess('4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1')).get('e1')).not.toContain('g1')
    const enJaque = destinos(new Chess('4k3/8/8/8/8/4r3/8/R3K2R w KQ - 0 1')).get('e1')!
    expect(enJaque).not.toContain('g1')
    expect(enJaque).not.toContain('c1')
  })
  it('se pierde si el rey se movió, aunque vuelva', () => {
    const j = armar(['e1e2', 'a8b8', 'e2e1', 'b8a8'], fen)
    expect(destinos(j).get('e1')).not.toContain('g1')
  })
})

describe('captura al paso', () => {
  it('vale solo en la jugada siguiente', () => {
    const enseguida = armar(['e2e4', 'a7a6', 'e4e5', 'd7d5'])
    expect(destinos(enseguida).get('e5')).toContain('d6')
    enseguida.move({ from: 'e5', to: 'd6' })
    expect(enseguida.get('d5')).toBeUndefined()
    const tarde = armar(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'h2h3', 'h7h6'])
    expect(destinos(tarde).get('e5')).not.toContain('d6')
  })
})

describe('coronación', () => {
  const fen = '3r3k/2P5/8/8/8/8/8/K7 w - - 0 1'
  it('ofrece las cuatro piezas y las detecta', () => {
    const j = new Chess(fen)
    expect(esCoronacion(j, 'c7', 'c8')).toBe(true)
    expect(esCoronacion(j, 'c7', 'd8')).toBe(true)
    expect(esCoronacion(j, 'a1', 'a2')).toBe(false)
    for (const p of ['q', 'r', 'b', 'n']) expect(armar(['c7c8' + p], fen).get('c8')?.type).toBe(p)
  })
  it('no repite la casilla de destino en el tablero', () => {
    expect(destinos(new Chess(fen)).get('c7')).toEqual(['c8', 'd8'])
  })
})

describe('finales', () => {
  it('jaque mate', () => {
    expect(finalDe(armar(['f2f3', 'e7e5', 'g2g4', 'd8h4']))).toEqual({ motivo: 'mate', ganador: 'b' })
  })
  it('ahogado', () => {
    expect(finalDe(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ motivo: 'ahogado', ganador: null })
  })
  it('no alcanzan las piezas', () => {
    for (const fen of ['8/8/4k3/8/8/3K4/8/8 w - - 0 1', '8/8/4k3/8/8/3KB3/8/8 w - - 0 1', '8/8/4k3/8/8/3KN3/8/8 w - - 0 1', '5b2/8/4k3/8/8/3K4/8/2B5 w - - 0 1'])
      expect(finalDe(new Chess(fen))?.motivo).toBe('material')
  })
  it('con una torre, un peón o dos alfiles todavía se puede ganar', () => {
    for (const fen of ['8/8/4k3/8/8/3KR3/8/8 w - - 0 1', '8/8/4k3/8/8/3KP3/8/8 w - - 0 1', '8/8/4k3/8/8/3KBB2/8/8 w - - 0 1'])
      expect(finalDe(new Chess(fen))).toBeNull()
  })
  it('repetición: a la tercera, no antes', () => {
    const vuelta = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    expect(finalDe(armar(vuelta))).toBeNull()
    expect(finalDe(armar([...vuelta, ...vuelta]))?.motivo).toBe('repeticion')
  })
  it('50 jugadas de cada lado', () => {
    const fen = '8/8/4k3/8/8/3K3R/8/8 w - - 98 80'
    expect(finalDe(armar(['h3h4'], fen))).toBeNull()
    expect(finalDe(armar(['h3h4', 'e6d6'], fen))?.motivo).toBe('cincuenta')
  })
  it('si la jugada 50 es mate, vale el mate', () => {
    expect(finalDe(armar(['d1d8'], '6k1/5ppp/8/8/8/8/8/K2R4 w - - 99 80'))?.motivo).toBe('mate')
  })
  it('una partida en curso no terminó', () => expect(finalDe(armar(['e2e4']))).toBeNull())
})

describe('jugadas en palabras', () => {
  it.each([
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3', 'Caballo a f3', 'Cf3'],
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4', 'Peón a e4', 'e4'],
    ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1', 'Enroque corto', 'O-O'],
    ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1c1', 'Enroque largo', 'O-O-O'],
    ['4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1', 'b1d2', 'Caballo de b1 a d2', 'Cbd2'],
    ['rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 1', 'c4f7', 'Alfil come peón en f7, jaque', 'Axf7+'],
    ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6', 'Peón come al paso en d6', 'exd6'],
    ['3r3k/2P5/8/8/8/8/8/K7 w - - 0 1', 'c7d8q', 'Peón come torre en d8 y se convierte en dama, jaque', 'cxd8=D+'],
    ['6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1', 'd1d8', 'Torre a d8, jaque mate', 'Td8#'],
  ])('%s %s', (fen, uci, palabras, corto) => {
    const m = ultima(fen, uci)
    expect(enPalabras(m)).toBe(palabras)
    expect(enCorto(m.san)).toBe(corto)
    expect(aUci(m)).toBe(uci)
  })
})

describe('textos del final', () => {
  it('dice quién ganó según el color', () => {
    expect(textoFinal({ motivo: 'mate', ganador: 'w' }, 'w').titulo).toMatch(/^Ganaste/)
    expect(textoFinal({ motivo: 'mate', ganador: 'w' }, 'b').titulo).toMatch(/^Perdiste/)
  })
})

describe('material', () => {
  it('cuenta lo que falta y la diferencia', () => {
    const m = material(armar(['e2e4', 'd7d5', 'e4d5']))
    expect(m).toEqual({ perdidas: { w: [], b: ['p'] }, diferencia: 1 })
  })
  it('un peón que corona no figura como comido', () => {
    const m = material(armar(['c7d8q'], '3r3k/2P5/8/8/8/8/8/K7 w - - 0 1'))
    expect(m).toEqual({ perdidas: { w: [], b: ['r'] }, diferencia: 9 })
  })
})
