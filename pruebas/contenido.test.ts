// Revisa las lecciones, las aperturas y las situaciones: jugadas permitidas y, con el motor, que lo que dicen sea cierto.
import { Chess, type Square } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { armar, deUci, otro } from '../src/ajedrez/reglas.ts'
import { tope } from '../src/analisis/fallas.ts'
import { logro } from '../src/analisis/logro.ts'
import { cambio, enPeligro, pasar } from '../src/analisis/mirar.ts'
import { APERTURAS, ESTILOS } from '../src/contenido/aperturas.ts'
import { LECCIONES } from '../src/contenido/lecciones.ts'
import type { Situacion } from '../src/datos/situaciones.ts'
import datos from '../src/datos/situaciones.json'
import { Uci } from '../src/motor/uci.ts'
import { canalNode } from './canalNode.ts'

const motores = Array.from({ length: 4 }, () => new Uci(canalNode()))
let turno = 0
const mirar = async (fen: string, profundidad = 14, variantes = 1) => motores[turno++ % 4].evaluar({ fen, jugadas: [], profundidad, variantes })
afterAll(() => motores.forEach((m) => m.cerrar()))
/** Cuánto cuesta una jugada frente a la mejor, en centésimos de peón. */
const costo = async (fen: string, uci: string, profundidad = 14) => {
  const j = new Chess(fen); j.move(deUci(uci))
  const [antes] = await mirar(fen, profundidad)
  if (j.isCheckmate()) return 0
  if (j.isGameOver()) return tope(antes.valor)
  const [d] = await mirar(j.fen(), profundidad)
  return tope(antes.valor) + tope(d.valor)
}

/** Al que no le toca no puede estar en jaque: sería una posición imposible, y además cierra el motor. */
const posible = (fen: string) => { const j = new Chess(fen); return !j.isAttacked(j.findPiece({ type: 'k', color: otro(j.turn()) })[0], j.turn()) }

describe('posiciones', () => {
  it('no hay ninguna imposible', () => {
    const fens = [
      ...LECCIONES.flatMap((l) => [...l.pasos.flatMap((p) => p.fen ?? []), ...(l.practica.tipo === 'juego' ? [l.practica.fen] : [])]),
      ...ESTILOS.map((e) => e.ejemplo.fen), ...(datos as unknown as Situacion[]).map((s) => s.fen),
    ]
    expect(fens.filter((f) => !posible(f))).toEqual([])
  })
})

describe('lecciones', () => {
  for (const l of LECCIONES) it(l.id, () => {
    let j = new Chess()
    for (const p of l.pasos) {
      if (p.fen) j = new Chess(p.fen)
      for (const u of p.jugadas ?? []) j.move(deUci(u))
      for (const m of p.marcas ?? []) expect(m).toMatch(/^[gbr]:([a-h][1-8]){1,2}$/)
      for (const s of p.pregunta?.tocar ?? []) expect(s).toMatch(/^[a-h][1-8]$/)
      if (p.pregunta?.opciones) expect(p.pregunta.opciones.filter((o) => o.bien)).toHaveLength(1)
    }
    if (l.practica.tipo === 'juego') new Chess(l.practica.fen)
    if (l.practica.tipo === 'situaciones') {
      const { de, temas } = l.practica
      expect((datos as unknown as Situacion[]).filter((s) => s.tipo === de && (!temas || (s.tipo === 'jugada' && temas.includes(s.tema)))).length).toBeGreaterThanOrEqual(6)
    }
  })
  const mate = (id: string, fen: string, uci: string) => it(`${id}: ${uci} es mate`, () => expect(armar([uci], fen).isCheckmate()).toBe(true))
  mate('urgente', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4', 'h5f7')
  mate('pasillo', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8')
  mate('escalera', '3k4/1R6/R7/8/8/8/8/6K1 w - - 0 1', 'a6a8')
  mate('dama', '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 'g5g7')
  mate('torre', '4k3/8/4K3/8/8/8/8/R7 w - - 0 1', 'a1a8')
  it('dama: el ejemplo de ahogado es ahogado', () => expect(new Chess('7k/8/6Q1/8/8/8/8/K7 b - - 0 1').isStalemate()).toBe(true))
  it('dama: es el único mate en una', () => expect(new Chess('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1').moves().filter((m) => m.endsWith('#'))).toEqual(['Qg7#']))
  it('rutina: e4 es la única pieza en peligro y d3 lo resuelve bien', async () => {
    const fen = 'r1bqkb1r/pppp1pp1/2n2n1p/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 2 5'
    expect(enPeligro(new Chess(fen), 'w').map((p) => p.casilla)).toEqual(['e4'])
    expect(enPeligro(armar(['d2d3'], fen), 'w')).toEqual([])
    expect(await costo(fen, 'd2d3')).toBeLessThan(60)
  })
  it('valores y contar: las cuentas dan lo que dice el texto', () => {
    expect(cambio(new Chess('6k1/5ppp/3p4/4n3/8/8/5PPP/4R1K1 w - - 0 1'), 'e5').gana).toBe(0)
    expect(cambio(new Chess('3r2k1/5ppp/8/3n4/8/1B6/5PPP/3R2K1 w - - 0 1'), 'd5').gana).toBeGreaterThan(0)
    expect(cambio(new Chess('3r2k1/5ppp/2p5/3n4/8/1B6/5PPP/3R2K1 w - - 0 1'), 'd5').gana).toBe(0)
    expect(cambio(new Chess('r1bqk2r/pppp1ppp/2n5/2b1p3/4n3/3P1N2/PPP1BPPP/RNBQ1RK1 w kq - 0 6'), 'e4').gana).toBeGreaterThanOrEqual(2)
  })
  it.each([
    ['doble', 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w q - 0 1', 'd5c7'],
    ['clavada', '4k3/ppp2ppp/2n5/1B6/3P4/8/PPP2PPP/6K1 w - - 0 1', 'd4d5'],
    ['descubierta', '4k3/pp3ppp/q7/8/4N3/8/PPP2PPP/4R1K1 w - - 0 1', 'e4c5'],
    ['sueltas', 'r1bqk2r/pppp1ppp/2n5/2b1p3/4n3/3P1N2/PPP1BPPP/RNBQ1RK1 w kq - 0 6', 'd3e4'],
    ['cerrar', '3r4/pp2kpp1/7p/8/8/8/PP3PPP/1R1R2K1 w - - 0 1', 'd1d8'],
    ['cuatro ideas: la torre va a la columna', 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1', 'a1d1'],
    ['peor pieza', 'r2q1rk1/ppp2ppp/3p4/4p3/4P3/N2P4/PPP2PPP/R2Q1RK1 w - - 0 1', 'a3c4'],
    ['pastor g6', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g7g6'],
  ])('%s: la jugada del ejemplo es buena', async (_, fen, uci) => expect(await costo(fen, uci)).toBeLessThan(60))
  it('cuatro: material parejo y el blanco está mejor', async () => {
    const [c] = await mirar('r2qk2r/pp3ppp/2n1b3/3p4/8/2PB1N2/PP3PPP/R2QR1K1 w kq - 0 14')
    expect(c.valor).toBeGreaterThan(0)
  })
  it('pasado: con el rey en f5 se gana, con el rey en d5 es empate', async () => {
    expect((await mirar('8/8/8/5k2/P7/8/8/6K1 w - - 0 1', 20))[0].valor).toBeGreaterThan(500)
    expect(Math.abs((await mirar('8/8/8/3k4/P7/8/8/6K1 w - - 0 1', 20))[0].valor)).toBeLessThan(60)
  })
  it.each(LECCIONES.filter((l) => l.practica.tipo === 'juego').map((l) => [l.id, l] as const))('%s: la práctica se puede lograr', async (_, l) => {
    if (l.practica.tipo !== 'juego') return
    const { fen, yo, objetivo } = l.practica
    const j = new Chess(fen)
    const [c] = await mirar(fen, 20)
    const v = j.turn() === yo ? c.valor : -c.valor
    if (objetivo.tipo === 'aguantar') expect(v).toBeGreaterThan(objetivo.minimo! + 60)
    else expect(v).toBeGreaterThan(400)
  }, 30_000)
})

describe('aperturas', () => {
  for (const a of APERTURAS) it(a.id, async () => {
    const lineas = [a.linea.map((x) => x.uci), ...a.desvios.map((d) => d.jugadas)]
    for (const l of lineas) for (let i = 0; i < l.length; i++) {
      const fen = armar(l.slice(0, i)).fen()
      expect(await costo(fen, l[i]), `${a.id} ${l.slice(0, i + 1).join(' ')}`).toBeLessThan(fen.split(' ')[1] === a.lado ? 75 : 130)
    }
    const fin = armar(a.cuidado.jugadas)
    if (!fin.isGameOver()) {
      const [c] = await mirar(fin.fen(), 15)
      // El que cae en la trampa queda bastante peor.
      expect(Math.abs(c.valor)).toBeGreaterThan(150)
    }
  }, 60_000)
  for (const e of ESTILOS) it(`estilo ${e.id}`, async () => {
    const j = armar(e.ejemplo.jugadas, e.ejemplo.fen)
    if (e.id === 'tactico' || e.id === 'agresivo') expect(j.isCheckmate()).toBe(true)
    expect(await costo(e.ejemplo.fen, e.ejemplo.jugadas[0])).toBeLessThan(e.id === 'posicional' ? 40 : 60)
  })
  it('defensivo: la amenaza de mate es real y g3 la frena', async () => {
    const j = new Chess('4r1k1/5ppp/p7/1p6/8/1P6/P1R2PPP/6K1 w - - 0 1')
    expect((await mirar(pasar(j)!.fen()))[0].mate).toBeGreaterThan(0)
    j.move('g3')
    const [c] = await mirar(j.fen())
    expect(c.mate).toBeNull()
  })
})

describe('situaciones', () => {
  const todas = datos as unknown as Situacion[]
  it('no hay repetidas y las jugadas son permitidas', () => {
    expect(new Set(todas.map((s) => s.id)).size).toBe(todas.length)
    for (const s of todas) {
      const j = new Chess(s.fen)
      if (s.tipo === 'jugada') { for (const u of s.buenas) armar([u], s.fen); armar(s.linea, s.fen); expect(s.buenas).toContain(s.linea[0]) }
      if (s.tipo === 'rival' && s.linea.length) armar(s.linea, pasar(j)!.fen())
      if (s.tipo === 'segura') { armar(s.linea, s.fen); expect(j.get(s.casilla as Square)?.color).toBe(otro(j.turn())) }
      if (s.tipo === 'plan') { expect(s.opciones.some((o) => o.bien)).toBe(true); for (const o of s.opciones) armar(o.linea, s.fen) }
    }
  })
  it('una muestra, revisada más a fondo', async () => {
    const muestra = todas.filter((_, i) => i % 5 === 0)
    const mal: string[] = []
    await Promise.all(muestra.map(async (s) => {
      if (s.tipo === 'jugada') { let c = await costo(s.fen, s.linea[0])
        // Con mucha ventaja, el motor duda más de un peón entre jugadas iguales de buenas: antes de quejarse, mira más hondo.
        if (c > 90) c = await costo(s.fen, s.linea[0], 18)
        if (c > 90) mal.push(`${s.id} ${c}`) }
      if (s.tipo === 'rival') {
        const [n] = await mirar(pasar(new Chess(s.fen))!.fen(), 16)
        const [m] = await mirar(s.fen, 16)
        const t = tope(n.valor) + tope(m.valor)
        if (s.linea.length ? t < 100 && !(n.mate! > 0) : t > 170) mal.push(`${s.id} ${t}`)
        if (s.linea.length && !logro(pasar(new Chess(s.fen))!.fen(), { uci: s.linea[0], linea: s.linea, mate: s.mate ?? null, valor: 0 })) mal.push(`${s.id} sin explicación`)
      }
    }))
    expect(mal).toEqual([])
  }, 60_000)
})
