// Hace jugar a los niveles entre ellos y mide cuántos errores claros comete cada uno.
// node pruebas/torneo.ts [partidas por cruce] [referencia] [ejemplos]
// «referencia» suma partidas contra Stockfish con sus propios ajustes de fuerza al mínimo.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { armar, aUci, finalDe } from '../src/ajedrez/reglas.ts'
import { enPalabras } from '../src/ajedrez/textos.ts'
import { elegir, NIVELES } from '../src/motor/niveles.ts'
import { Uci } from '../src/motor/uci.ts'
import { canalNode, prepararCopia } from './canalNode.ts'

type Jugador = number | 'sf0' | 'sf1320'
interface Cruce { a: Jugador; b: Jugador; semilla: number }
interface Resultado {
  a: Jugador; b: Jugador; puntosA: number; motivo: string; largo: number
  /** Por jugador: jugadas hechas en posiciones todavía parejas y errores claros (2 puntos o más). */
  cuenta: Record<string, { jugadas: number; errores: number; perdida: number }>
  ejemplos: string[]
}

const REF: Record<string, string[]> = {
  sf0: ['MultiPV value 1', 'Skill Level value 0'],
  sf1320: ['MultiPV value 1', 'UCI_LimitStrength value true', 'UCI_Elo value 1320'],
}

function azarCon(semilla: number) {
  let s = semilla * 2654435761 >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

async function jugar(motor: Uci, juez: Uci, ref: Uci, c: Cruce): Promise<Resultado> {
  const azar = azarCon(c.semilla)
  const blancasA = c.semilla % 2 === 0
  const quien = (turno: string): Jugador => ((turno === 'w') === blancasA ? c.a : c.b)
  const jugadas: string[] = []
  const desde: Record<string, number> = { w: 0, b: 0 }
  const r: Resultado = { a: c.a, b: c.b, puntosA: 0.5, motivo: 'larga', largo: 0, cuenta: {}, ejemplos: [] }
  let antes = 0
  while (jugadas.length < 240) {
    const juego = armar(jugadas)
    const fin = finalDe(juego)
    if (fin) {
      r.motivo = fin.motivo
      if (fin.ganador) r.puntosA = (fin.ganador === 'w') === blancasA ? 1 : 0
      break
    }
    const turno = juego.turn()
    const yo = quien(turno)
    let uci: string
    let descuido = false
    if (typeof yo === 'number') {
      const nivel = NIVELES[yo - 1]
      const lista = await motor.evaluar({ jugadas, profundidad: nivel.profundidad, variantes: nivel.variantes })
      const e = elegir(juego, lista, nivel, desde[turno], azar)
      desde[turno] = e.descuido ? 0 : desde[turno] + 1
      uci = e.uci
      descuido = e.descuido
    } else uci = await ref.jugadaPropia(jugadas, REF[yo], 'movetime 40')
    const hecha = juego.moves({ verbose: true }).find((m) => aUci(m) === uci)
    if (!hecha) throw new Error(`Jugada ilegal ${uci} en ${juego.fen()}`)
    jugadas.push(uci)
    const siguiente = armar(jugadas)
    const lim = (v: number) => Math.max(-1500, Math.min(1500, v))
    const despues = finalDe(siguiente) ? (finalDe(siguiente)!.motivo === 'mate' ? 1500 : 0)
      : -lim((await juez.evaluar({ jugadas, profundidad: 9, variantes: 1 }))[0].valor)
    const perdida = Math.max(0, antes - despues)
    if (Math.abs(antes) < 700) {
      const q = (r.cuenta[yo] ??= { jugadas: 0, errores: 0, perdida: 0 })
      q.jugadas++
      q.perdida += Math.min(perdida, 1000)
      if (perdida >= 200) q.errores++
      if (descuido && r.ejemplos.length < 3)
        r.ejemplos.push(`nivel ${yo} | ${juego.fen()} | ${enPalabras(hecha)} | cuesta ${(perdida / 100).toFixed(1)}`)
    }
    antes = -despues
  }
  r.largo = jugadas.length
  return r
}

if (process.argv[2] === 'obrero') {
  const motor = new Uci(canalNode()), juez = new Uci(canalNode()), ref = new Uci(canalNode())
  await Promise.all([motor.listo, juez.listo, ref.listo])
  process.on('message', async (c: Cruce | 'fin') => {
    if (c === 'fin') { motor.cerrar(); juez.cerrar(); ref.cerrar(); process.exit(0) }
    process.send!(await jugar(motor, juez, ref, c))
  })
  process.send!('listo')
} else {
  const n = Number(process.argv[2] ?? 40)
  const pares: [Jugador, Jugador][] = [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5]]
  if (process.argv.includes('referencia')) pares.push([1, 'sf0'], [2, 'sf0'], [3, 'sf0'], [4, 'sf1320'])
  const cola: Cruce[] = []
  for (let i = 0; i < n; i++) for (const [a, b] of pares) cola.push({ a, b, semilla: i * 100 + pares.findIndex((p) => p[0] === a && p[1] === b) * 2 + (i % 2) })
  const total = cola.length
  const hechos: Resultado[] = []
  const inicio = performance.now()
  prepararCopia() // una sola vez, antes de abrir los procesos
  // Deja libre parte de la compu mientras corre.
  const obreros = Math.max(1, Math.floor(availableParallelism() * 0.6))
  await Promise.all(Array.from({ length: Math.min(obreros, total) }, () => new Promise<void>((ok, mal) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), 'obrero'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
    p.on('message', (m: Resultado | 'listo') => {
      if (m !== 'listo') hechos.push(m)
      const c = cola.shift()
      p.send(c ?? 'fin')
    })
    p.on('exit', (codigo) => (codigo ? mal(new Error(`Un proceso terminó con código ${codigo}`)) : ok()))
  })))
  console.log(`${hechos.length} de ${total} partidas en ${Math.round((performance.now() - inicio) / 1000)} s\n`)
  for (const [a, b] of pares) {
    const g = hechos.filter((h) => h.a === a && h.b === b)
    const motivos = g.reduce<Record<string, number>>((s, h) => ({ ...s, [h.motivo]: (s[h.motivo] ?? 0) + 1 }), {})
    console.log(`${a} contra ${b}: ${Math.round((100 * g.reduce((s, h) => s + h.puntosA, 0)) / g.length)} % para ${a}, ${Math.round(g.reduce((s, h) => s + h.largo, 0) / g.length / 2)} jugadas de largo`, JSON.stringify(motivos))
  }
  console.log('\nErrores claros (cuestan 2 puntos o más) en posiciones no decididas:')
  for (const j of [1, 2, 3, 4, 5, 6, 'sf0', 'sf1320']) {
    const t = hechos.flatMap((h) => (h.cuenta[j] ? [h.cuenta[j]] : [])).reduce((s, x) => ({ j: s.j + x.jugadas, e: s.e + x.errores, p: s.p + x.perdida }), { j: 0, e: 0, p: 0 })
    if (t.j) console.log(`${j}: uno cada ${(t.j / Math.max(1, t.e)).toFixed(1)} jugadas; pierde ${(t.p / t.j / 100).toFixed(2)} puntos por jugada (${t.j} jugadas)`)
  }
  if (process.argv.includes('ejemplos')) {
    console.log('\nEjemplos de descuidos:')
    for (const id of [1, 2, 3]) for (const e of hechos.flatMap((h) => h.ejemplos).filter((x) => x.startsWith(`nivel ${id}`)).slice(0, 8)) console.log(e)
  }
}
