// Usa la app de verdad, en Chrome, como lo haría una persona: toca casillas, espera la respuesta y termina partidas.
// Primero hay que compilar: npm run build. Después: node pruebas/recorrido.ts
import { type BrowserContext, chromium, type Page } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { armar, finalDe } from '../src/ajedrez/reglas.ts'
import { APERTURAS } from '../src/contenido/aperturas.ts'
import { LECCIONES } from '../src/contenido/lecciones.ts'
import type { Situacion } from '../src/datos/situaciones.ts'
import { Uci } from '../src/motor/uci.ts'
import { canalNode, prepararCopia } from './canalNode.ts'
// @ts-expect-error módulo sin tipos
import { servir } from './servidor.mjs'

prepararCopia()
const nav = await chromium.launch({ channel: 'chrome' })
const CELU = { viewport: { width: 412, height: 840 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const COMPU = { viewport: { width: 1366, height: 768 } }
let fallas = 0
const ver = (bien: boolean, que: string, extra = '') => {
  if (!bien) fallas++
  console.log(`${bien ? 'bien ' : 'FALLA'} ${que}${extra ? ` (${extra})` : ''}`)
}

async function abrir(ctx: BrowserContext, url: string, ruta = '', partida?: object, ajustes?: object): Promise<Page> {
  ctx.setDefaultTimeout(8000)
  const pag = await ctx.newPage()
  pag.on('pageerror', (e) => ver(false, 'error en la página', e.message))
  await pag.goto(url)
  if (partida || ajustes) {
    await pag.evaluate(([p, a]) => {
      if (p) localStorage.setItem('chesse.enCurso', JSON.stringify(p))
      if (a) localStorage.setItem('chesse.ajustes', JSON.stringify(a))
    }, [partida, ajustes])
    await pag.goto(`${url}#/${ruta}`)
    await pag.reload()
  }
  return pag
}
const guardada = (pag: Page) => pag.evaluate(() => JSON.parse(localStorage.getItem('chesse.enCurso') ?? 'null')) as Promise<{ jugadas: string[]; yo: 'w' | 'b'; final: { motivo: string; ganador: string | null } | null } | null>

async function tocar(pag: Page, casilla: string, abajo: 'w' | 'b') {
  await pag.evaluate(() => scrollTo(0, 0))
  const c = (await pag.locator('.juego cg-board').boundingBox())!
  const col = casilla.charCodeAt(0) - 97, fila = Number(casilla[1]) - 1
  const x = c.x + ((abajo === 'w' ? col : 7 - col) + 0.5) * (c.width / 8)
  const y = c.y + ((abajo === 'w' ? 7 - fila : fila) + 0.5) * (c.height / 8)
  if (await pag.evaluate(() => navigator.maxTouchPoints > 0)) await pag.touchscreen.tap(x, y)
  else await pag.mouse.click(x, y)
}
const PIEZA: Record<string, string> = { q: 'Dama', r: 'Torre', b: 'Alfil', n: 'Caballo' }
async function mover(pag: Page, uci: string, abajo: 'w' | 'b') {
  await tocar(pag, uci.slice(0, 2), abajo)
  await tocar(pag, uci.slice(2, 4), abajo)
  if (uci[4]) await pag.getByRole('button', { name: PIEZA[uci[4]], exact: true }).click()
}
async function esperar(pag: Page, cond: (p: NonNullable<Awaited<ReturnType<typeof guardada>>>) => boolean, ms = 12_000) {
  const fin = Date.now() + ms
  for (;;) {
    const p = await guardada(pag)
    if (p && cond(p)) return p
    if (Date.now() > fin) throw new Error(`No llegó la jugada: ${JSON.stringify(p)}`)
    await pag.waitForTimeout(40)
  }
}
const base = (jugadas: string, yo = 'w', nivel = 1) => ({ id: crypto.randomUUID(), version: 1, modo: 'libre', yo, nivel, inicio: new Date().toISOString(), jugadas: jugadas.split(' ').filter(Boolean), final: null, descuidos: [] })

/** Espera que la jugada se haga. Si la app la frena, la juega igual. */
async function avanzar(pag: Page, n: number) {
  const igual = pag.getByRole('button', { name: 'Jugarla igual' })
  const fin = Date.now() + 9000
  while (((await guardada(pag))?.jugadas.length ?? 0) <= n) {
    if (await igual.isVisible()) await igual.click().catch(() => undefined)
    if (Date.now() > fin) throw new Error(`No se hizo la jugada ${n}`)
    await pag.waitForTimeout(40)
  }
}

/** Juega una partida entera tocando la pantalla. El «jugador» decide con el motor, a poca profundidad. */
async function partidaEntera(nombre: string, pantalla: object, puerto: number, color: 'Blancas' | 'Negras', nivel: number, modo: 'Partida libre' | 'Partida con red') {
  const srv = await servir(puerto)
  const ctx = await nav.newContext(pantalla)
  const pag = await abrir(ctx, srv.url)
  const yo = color === 'Blancas' ? 'w' : 'b'
  const cabeza = new Uci(canalNode())
  await pag.getByRole('button', { name: 'Jugar', exact: true }).click()
  await pag.getByRole('radio', { name: modo }).check()
  await pag.getByRole('radio', { name: color }).check()
  await pag.locator('.niveles input').nth(nivel - 1).check()
  await pag.getByRole('button', { name: 'Empezar' }).click()
  let recargue = false
  let fin = null
  while (!fin) {
    const p = await esperar(pag, (x) => !!x.final || armar(x.jugadas).turn() === yo)
    if (p.final) { fin = p; break }
    if (p.jugadas.length > 220) { fin = p; break }
    if (!recargue && p.jugadas.length > 8) {
      // Cierra la app de golpe en la mitad: la partida tiene que seguir donde estaba.
      recargue = true
      await pag.goto(srv.url)
      await pag.getByRole('button', { name: /Seguir la partida/ }).click()
      ver((await guardada(pag))!.jugadas.length === p.jugadas.length, `${nombre}: después de recargar sigue donde estaba`)
    }
    const [mejor] = await cabeza.evaluar({ jugadas: p.jugadas, profundidad: 8, variantes: 1 })
    await mover(pag, mejor.uci, yo)
    await avanzar(pag, p.jugadas.length)
  }
  const real = finalDe(armar(fin.jugadas))
  ver(!!fin.final && real?.motivo === fin.final.motivo, `${nombre}: partida entera`, `${Math.ceil(fin.jugadas.length / 2)} jugadas, ${fin.final?.motivo}, gana ${fin.final?.ganador ?? 'nadie'}`)
  await pag.getByRole('button', { name: 'Volver al inicio' }).click()
  await pag.locator('.partidas button').first().click()
  await pag.getByRole('button', { name: 'Al principio' }).click()
  await pag.getByRole('button', { name: 'Siguiente' }).click()
  ver((await pag.getByRole('status').innerText()).startsWith('1. '), `${nombre}: queda guardada y se puede recorrer`, await pag.getByRole('status').innerText())
  cabeza.cerrar()
  await ctx.close()
  await srv.cerrar()
}

async function jugadasEspeciales() {
  const srv = await servir(4192)
  const casos: [string, string, string, 'w' | 'b', (p: { jugadas: string[]; final: { motivo: string } | null }) => boolean][] = [
    ['enroque corto', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'e1g1', 'w', (p) => armar(p.jugadas.slice(0, 7)).get('f1')?.type === 'r'],
    ['captura al paso', 'e2e4 a7a6 e4e5 d7d5', 'e5d6', 'w', (p) => !armar(p.jugadas.slice(0, 5)).get('d5')],
    ['coronar dama', 'h2h4 g7g5 h4g5 h7h6 g5h6 a7a5 h6h7 a5a4', 'h7g8q', 'w', (p) => armar(p.jugadas.slice(0, 9)).get('g8')?.type === 'q'],
    ['coronar caballo', 'h2h4 g7g5 h4g5 h7h6 g5h6 a7a5 h6h7 a5a4', 'h7g8n', 'w', (p) => armar(p.jugadas.slice(0, 9)).get('g8')?.type === 'n'],
    ['jaque mate', 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6', 'h5f7', 'w', (p) => p.final?.motivo === 'mate'],
    ['ahogado', 'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6', 'c8e6', 'w', (p) => p.final?.motivo === 'ahogado'],
    ['repetición', 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1', 'f6g8', 'b', (p) => p.final?.motivo === 'repeticion'],
  ]
  await Promise.all(casos.map(async ([nombre, previas, jugada, yo, bien]) => {
    const ctx = await nav.newContext(CELU)
    const pag = await abrir(ctx, srv.url, 'partida', base(previas, yo))
    const antes = previas.split(' ').length
    await mover(pag, jugada, yo)
    const p = await esperar(pag, (x) => x.jugadas.length > antes)
    ver(p.jugadas[antes] === jugada && bien(p), `en pantalla: ${nombre}`, await pag.getByRole('status').innerText())
    await ctx.close()
  }))
  await srv.cerrar()
}

async function detalles() {
  const srv = await servir(4193)
  // Abrir la app cuando le toca a la computadora: después de su jugada tengo que poder mover.
  for (const [yo, previas, mia] of [['b', '', 'g8f6'], ['w', 'e2e4', 'g1f3']] as const) {
    const ctx0 = await nav.newContext(CELU)
    const pag0 = await abrir(ctx0, srv.url, 'partida', base(previas, yo))
    const n = previas ? 2 : 1
    await esperar(pag0, (x) => x.jugadas.length === n)
    await pag0.waitForTimeout(150)
    await mover(pag0, mia, yo)
    ver((await esperar(pag0, (x) => x.jugadas.length > n, 3000)).jugadas[n] === mia, `puedo mover aunque la app abra en el turno del rival (${yo === 'w' ? 'blancas' : 'negras'})`)
    await ctx0.close()
  }
  const ctx = await nav.newContext(CELU)
  // Confirmar cada jugada
  const pag = await abrir(ctx, srv.url, 'partida', base(''), { confirmar: true })
  await mover(pag, 'e2e4', 'w')
  ver((await guardada(pag))!.jugadas.length === 0, 'confirmar: no juega hasta que digo que sí', await pag.getByRole('status').innerText())
  await pag.getByRole('button', { name: 'No, la cambio' }).click()
  await mover(pag, 'd2d4', 'w')
  await pag.getByRole('button', { name: 'Sí, jugarla' }).click()
  const p = await esperar(pag, (x) => x.jugadas.length === 2)
  ver(p.jugadas[0] === 'd2d4', 'confirmar: puedo arrepentirme y jugar otra')
  // Una jugada prohibida no se acepta
  await mover(pag, 'a1a5', 'w')
  ver((await guardada(pag))!.jugadas.length === 2 && (await pag.getByText('¿La jugás?').count()) === 0, 'no acepta jugadas prohibidas')
  // Mirar para atrás no deshace
  await pag.getByRole('button', { name: 'Anterior' }).click()
  await pag.getByRole('button', { name: 'Volver a la partida' }).click()
  ver((await guardada(pag))!.jugadas.length === 2, 'mirar jugadas anteriores no deshace nada')
  await pag.getByRole('button', { name: 'Abandonar' }).click()
  await pag.locator('dialog').getByRole('button', { name: 'Abandonar' }).click()
  ver((await guardada(pag))!.final?.motivo === 'abandono', 'abandonar', await pag.getByRole('status').innerText())
  await ctx.close()
  // Botón «atrás» de Android
  const ctx2 = await nav.newContext(CELU)
  const pag2 = await abrir(ctx2, srv.url)
  await pag2.getByRole('button', { name: 'Jugar', exact: true }).click()
  await pag2.getByRole('radio', { name: 'Partida libre' }).check()
  await pag2.getByRole('button', { name: 'Empezar' }).click()
  await pag2.goBack()
  ver(await pag2.getByRole('button', { name: /Seguir la partida/ }).isVisible(), 'el botón atrás vuelve al inicio sin perder la partida')
  await ctx2.close()
  // Si el motor falla, avisa y se puede reintentar
  const ctx3 = await nav.newContext({ ...CELU, serviceWorkers: 'block' })
  await ctx3.route('**/*.wasm', (r) => r.abort())
  const pag3 = await ctx3.newPage()
  await pag3.goto(srv.url)
  await pag3.evaluate((x) => localStorage.setItem('chesse.enCurso', JSON.stringify(x)), base('e2e4'))
  await pag3.goto(`${srv.url}#/partida`)
  await pag3.reload()
  await pag3.getByRole('button', { name: 'Reintentar' }).waitFor({ timeout: 28_000 })
  await ctx3.unroute('**/*.wasm')
  await pag3.getByRole('button', { name: 'Reintentar' }).click()
  await esperar(pag3, (x) => x.jugadas.length === 2)
  ver(true, 'si el motor falla, avisa y al reintentar sigue la partida')
  await ctx3.close()
  await srv.cerrar()
}

async function sinInternet() {
  const srv = await servir(4194)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url)
  await pag.getByText('Lista para usar sin internet').waitFor({ timeout: 15_000 })
  const cdp = await ctx.newCDPSession(pag)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  // En una ventana de incógnito, como la de las pruebas, Chrome siempre pone ese motivo.
  const otros = installabilityErrors.filter((e) => e.errorId !== 'in-incognito')
  ver(otros.length === 0, 'Chrome la acepta como app instalable', otros.map((e) => e.errorId).join())
  await pag.close()
  await srv.cerrar() // el servidor deja de existir
  await ctx.setOffline(true)
  const sola = await ctx.newPage()
  await sola.goto(srv.url)
  await sola.getByRole('button', { name: 'Jugar', exact: true }).click()
  await sola.getByRole('radio', { name: 'Partida libre' }).check()
  await sola.getByRole('button', { name: 'Empezar' }).click()
  await mover(sola, 'e2e4', 'w')
  await esperar(sola, (x) => x.jugadas.length === 2)
  ver(true, 'sin internet: abre desde cero, arranca el motor y contesta')
  await sola.goto(`${srv.url}#/situaciones/rival`)
  await sola.locator('.respuesta').first().click()
  ver(await sola.locator('.veredicto').isVisible(), 'sin internet: las situaciones andan')
  await sola.goto(`${srv.url}#/acerca`)
  ver(await sola.getByText('Licencias y código').isVisible(), 'sin internet: las otras pantallas también abren')
  await ctx.close()
}

async function fluidez() {
  const srv = await servir(4195)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url, 'partida', base('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4', 'w', 6))
  const peor = await pag.evaluate(() => new Promise<number>((ok) => {
    let antes = performance.now(), peor = 0
    const inicio = antes
    const paso = (t: number) => {
      peor = Math.max(peor, t - antes)
      antes = t
      if (t - inicio < 1200) requestAnimationFrame(paso)
      else ok(peor)
    }
    requestAnimationFrame((t) => { antes = t; requestAnimationFrame(paso) })
  }))
  ver(peor < 120, 'la pantalla no se traba mientras piensa', `pausa más larga: ${Math.round(peor)} milésimas`)
  await ctx.close()
  await srv.cerrar()
}

const todas = JSON.parse(readFileSync('src/datos/situaciones.json', 'utf8')) as Situacion[]
const leer = <T>(pag: Page, clave: string) => pag.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), clave) as Promise<T>
interface Prog { pasos: Record<string, { nivel: number; ultimas: unknown[] }>; errores: unknown[]; situaciones: Record<string, { bien: boolean }>; lecciones: Record<string, string>; practicas: Record<string, { logrado: boolean }> }

/** Una partida guiada completa: contesta lo que le preguntan, a veces juega mal a propósito, y al final mira la devolución. */
async function guiada() {
  const srv = await servir(4196)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url)
  const cabeza = new Uci(canalNode())
  await pag.getByRole('button', { name: 'Jugar', exact: true }).click()
  await pag.getByRole('radio', { name: 'Partida guiada' }).check()
  await pag.locator('.niveles input').nth(1).check()
  await pag.getByRole('button', { name: 'Empezar' }).click()
  let preguntas = 0, frenos = 0, pistas = 0, tocadas = 0
  for (let vuelta = 0; ; vuelta++) {
    const p = await esperar(pag, (x) => !!x.final || armar(x.jugadas).turn() === 'w')
    if (p.final || p.jugadas.length > 160) break
    const pregunta = pag.locator('.pregunta')
    await pregunta.waitFor({ timeout: 700 }).catch(() => undefined)
    if (await pregunta.isVisible()) {
      preguntas++
      const toques = pag.locator('.toques button')
      if ((await toques.count()) && preguntas % 2) { tocadas++; await pag.locator('.toques [data-casilla=g1]').click() } else await pag.locator('.respuesta').first().click()
      await pag.locator('.veredicto').waitFor({ timeout: 3000 })
      const otro = pag.getByRole('button', { name: 'Elegir otro plan' })
      if (await otro.isVisible()) { await otro.click(); await pag.locator('dialog').getByRole('button', { name: 'Cerrar' }).click() }
    } else if (pistas < 4 && vuelta > 1) {
      const ayuda = pag.getByRole('button', { name: 'Ayudame a pensar' })
      await ayuda.click()
      for (let k = 0; k < 3; k++) await pag.getByRole('button', { name: 'Otra pista' }).click()
      if ((await pag.locator('.pista').innerText()).includes('Pista 4 de 4')) pistas++
      await pag.getByRole('button', { name: 'Ya está' }).click()
    }
    const t = await cabeza.evaluar({ jugadas: p.jugadas, profundidad: 8, variantes: 200 })
    // Cada tanto juega algo malo, para que la app frene.
    const jugada = vuelta % 5 === 3 ? (t.filter((c) => t[0].valor - c.valor > 250)[0] ?? t[0]) : t[0]
    await mover(pag, jugada.uci, 'w')
    const n = p.jugadas.length
    await pag.waitForFunction((k) => document.querySelector('.pregunta .dos') || JSON.parse(localStorage.getItem('chesse.enCurso')!).jugadas.length > k, n, { timeout: 9000 })
    const cambiar = pag.getByRole('button', { name: 'Cambiar la jugada' })
    if (await cambiar.isVisible()) {
      frenos++
      if (frenos % 2) {
        await cambiar.click()
        await mover(pag, t[0].uci, 'w')
      }
    }
    await avanzar(pag, n)
  }
  const p = (await guardada(pag))!
  ver(preguntas > 3 && frenos > 0 && pistas > 0, 'guiada: pregunta, frena y da pistas', `${preguntas} preguntas (${tocadas} tocando el tablero), ${frenos} frenos, ${pistas} veces las cuatro pistas, ${Math.ceil(p.jugadas.length / 2)} jugadas`)
  if (!p.final) { await pag.getByRole('button', { name: 'Abandonar' }).click(); await pag.locator('dialog').getByRole('button', { name: 'Abandonar' }).click() }
  await pag.getByRole('button', { name: 'Ver la devolución' }).click()
  const t0 = Date.now()
  await pag.getByRole('heading', { name: 'La apertura' }).waitFor({ timeout: 60_000 })
  const demora = Date.now() - t0
  let momentos = 0
  for (let k = 0; k < 9; k++) {
    if (await pag.getByRole('heading', { name: 'Para llevarte' }).isVisible()) break
    const respuesta = pag.getByRole('button', { name: 'Ver la respuesta' })
    if (await respuesta.isVisible()) {
      momentos++
      await respuesta.click()
      await pag.getByRole('button', { name: 'Ver la mejor' }).click()
      await pag.locator('dialog').getByRole('button', { name: 'Jugada siguiente' }).click()
      await pag.locator('dialog').getByRole('button', { name: 'Cerrar' }).click()
    }
    await pag.getByRole('button', { name: 'Seguir', exact: true }).click()
  }
  ver(await pag.getByText('Una sola cosa para la próxima').isVisible() && momentos <= 3, 'devolución: capítulos, momentos y qué practicar', `${momentos} momentos, tardó ${(demora / 1000).toFixed(1)} s`)
  const g = await leer<Prog>(pag, 'chesse.progreso')
  ver(g.errores.length === momentos && Object.values(g.pasos).some((x) => x.ultimas.length > 0), 'quedan anotados los errores y los pasos')
  await pag.goto(`${srv.url}#/progreso`)
  ver(await pag.getByText('Los pasos de la rutina').isVisible() && (await pag.getByText('partida terminada').count()) === 1, 'mi progreso muestra la partida')
  cabeza.cerrar()
  await ctx.close(); await srv.cerrar()
}

/** Con red: frena un error grave, deja cambiarlo y deja jugarlo igual. Y no molesta con una jugada buena. */
async function red() {
  const srv = await servir(4197)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url, 'partida', { ...base('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'), modo: 'red' })
  await mover(pag, 'f3g5', 'w')
  await pag.getByRole('button', { name: 'Cambiar la jugada' }).waitFor()
  ver((await guardada(pag))!.jugadas.length === 6, 'con red: frena antes de regalar una pieza', (await pag.locator('.pregunta .estado').innerText()))
  await pag.getByRole('button', { name: 'Mostrame qué pasa' }).click()
  ver((await pag.locator('.pregunta').innerText()).includes('dama de d8'), 'con red: explica quién la come')
  await pag.getByRole('button', { name: 'Cambiar la jugada' }).click()
  await mover(pag, 'e1g1', 'w')
  const p = await esperar(pag, (x) => x.jugadas.length === 8)
  ver(p.jugadas[6] === 'e1g1', 'con red: una jugada buena pasa sin frenar')
  await ctx.close()
  const ctx2 = await nav.newContext(CELU)
  const pag2 = await abrir(ctx2, srv.url, 'partida', { ...base('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'), modo: 'red' })
  await mover(pag2, 'f3g5', 'w')
  await pag2.getByRole('button', { name: 'Jugarla igual' }).click()
  ver((await esperar(pag2, (x) => x.jugadas.length >= 7)).jugadas[6] === 'f3g5', 'con red: si insisto, me deja')
  await ctx2.close(); await srv.cerrar()
}

async function situaciones() {
  const srv = await servir(4198)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url)
  // Contesta bien una de cada tipo, buscando la posición por las piezas que se ven.
  let bien = 0, hechas = 0
  for (const tipo of ['jugada', 'rival', 'segura', 'plan', 'mezcla']) {
    await pag.goto(`${srv.url}#/situaciones/${tipo}`)
    for (let k = 0; k < 5; k++) {
      await pag.locator('.escena .cg-wrap piece').first().waitFor()
      const antes = Object.keys((await leer<Prog | null>(pag, 'chesse.progreso'))?.situaciones ?? {})
      const negras = await pag.locator('.escena .orientation-black').count()
      const abajo = negras ? 'b' as const : 'w' as const
      const s = await identificar(pag, abajo)
      if (!s) { ver(false, `situaciones: no reconocí la posición (${tipo} ${k})`); break }
      if (s.tipo === 'jugada') {
        await mover(pag, s.buenas[0].slice(0, 4), abajo)
      } else {
        const q = pag.locator('.respuesta')
        await q.first().click()
        await pag.locator('.respuesta.era').first().waitFor()
      }
      await pag.locator('.veredicto').waitFor({ timeout: 9000 })
      if (await pag.locator('.veredicto.bien').count()) bien++
      hechas++
      const ahora = Object.keys((await leer<Prog>(pag, 'chesse.progreso')).situaciones)
      if (!ahora.includes(s.id)) ver(false, `situaciones: no se anotó ${s.id}`, `${antes.length} → ${ahora.length}`)
      await pag.getByRole('button', { name: 'Siguiente' }).click()
    }
    ver(await pag.getByText('Tanda terminada').isVisible(), `situaciones: tanda de «${tipo}» completa`)
  }
  ver(hechas === 25 && bien >= 8, 'situaciones: se contestan y quedan anotadas', `${bien} bien de ${hechas}`)
  // Una jugada mala se explica y se puede volver a probar.
  await pag.goto(`${srv.url}#/situaciones/jugada/suelta`)
  await pag.locator('.escena .cg-wrap piece').first().waitFor()
  const abajo = (await pag.locator('.escena .orientation-black').count()) ? 'b' as const : 'w' as const
  const s = (await identificar(pag, abajo)) as Extract<Situacion, { tipo: 'jugada' }>
  const mala = armar([], s.fen).moves({ verbose: true }).map((m) => m.from + m.to).find((u) => !s.buenas.some((b) => b.startsWith(u)))!
  await mover(pag, mala, abajo)
  await pag.locator('.veredicto').waitFor({ timeout: 9000 })
  if (await pag.getByRole('button', { name: 'Probar otra' }).isVisible()) {
    const texto = await pag.locator('.pregunta').innerText()
    await pag.getByRole('button', { name: 'Probar otra' }).click()
    await mover(pag, s.buenas[0].slice(0, 4), abajo)
    await pag.locator('.veredicto.bien').waitFor({ timeout: 5000 })
    ver(true, 'situaciones: una mala se explica y se prueba de nuevo', texto.replace(/\n+/g, ' ').slice(0, 130))
  }
  await ctx.close(); await srv.cerrar()
}
/** Reconoce la situación por el lugar de las piezas en la pantalla. */
async function identificar(pag: Page, abajo: 'w' | 'b'): Promise<Situacion | undefined> {
  await pag.waitForTimeout(280)
  const vistas = await pag.evaluate(() => {
    const t = document.querySelector('.escena cg-board')!.getBoundingClientRect()
    return [...document.querySelectorAll('.escena cg-board piece:not(.ghost)')].map((p) => {
      const r = p.getBoundingClientRect()
      return `${Math.round((r.left - t.left) / (t.width / 8))}${Math.round((r.top - t.top) / (t.height / 8))}${[...p.classList].filter((c) => ['white', 'black', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'].includes(c)).sort().join('')}`
    }).sort().join()
  })
  const N: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
  return todas.find((s) => armar([], s.fen).board().flat().filter((x) => x !== null).map((x) => {
    const c = x.square.charCodeAt(0) - 97, f = 8 - Number(x.square[1])
    return `${abajo === 'w' ? c : 7 - c}${abajo === 'w' ? f : 7 - f}${[N[x.type], x.color === 'w' ? 'white' : 'black'].sort().join('')}`
  }).sort().join() === vistas)
}

/** Juega una práctica hasta el final con el motor de «jugador». */
async function jugarPractica(pag: Page, cabeza: Uci, tope = 120): Promise<{ logrado?: boolean; jugadas: string[] }> {
  type P = { jugadas: string[]; fen: string; yo: 'w' | 'b'; logrado?: boolean; final: unknown }
  for (;;) {
    const fin = Date.now() + 12_000
    let p = await leer<P>(pag, 'chesse.practica')
    while (p.logrado === undefined && armar(p.jugadas, p.fen).turn() !== p.yo) {
      if (Date.now() > fin) throw new Error('la práctica se quedó esperando')
      await pag.waitForTimeout(40); p = await leer<P>(pag, 'chesse.practica')
    }
    if (p.logrado !== undefined || p.jugadas.length > tope) return p
    // Al llegar a la cantidad pedida, la app tarda un instante en decidir.
    const [m] = await cabeza.evaluar({ fen: p.fen, jugadas: p.jugadas, profundidad: 11, variantes: 1 })
    p = await leer<P>(pag, 'chesse.practica')
    if (p.logrado !== undefined) return p
    await mover(pag, m.uci, p.yo)
    const n = p.jugadas.length, f2 = Date.now() + 5000
    while ((p = await leer<P>(pag, 'chesse.practica')).jugadas.length <= n && p.logrado === undefined) { if (Date.now() > f2) throw new Error(`la práctica no aceptó ${m.uci}`); await pag.waitForTimeout(30) }
  }
}
async function practicas(tipo: 'ventaja' | 'defensa', puerto: number) {
  const srv = await servir(puerto)
  const cabeza = new Uci(canalNode())
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url)
  await pag.goto(`${srv.url}#/situaciones/${tipo}`)
  await pag.getByRole('button', { name: 'Jugar la que sigue' }).click()
  const p = await jugarPractica(pag, cabeza)
  ver(p.logrado === true, `práctica de ${tipo}: jugando bien se logra`, `${Math.ceil(p.jugadas.length / 2)} jugadas. ${await pag.getByRole('status').innerText()}`)
  await pag.getByRole('button', { name: 'Probar de nuevo' }).click()
  await pag.waitForTimeout(100)
  ver((await leer<{ jugadas: string[] }>(pag, 'chesse.practica')).jugadas.length <= 1, `práctica de ${tipo}: se puede empezar de nuevo`)
  await pag.getByRole('button', { name: 'Salir de la práctica' }).click()
  await pag.locator('.grilla button').first().waitFor()
  ver((await pag.locator('.grilla button > span svg').count()) === 1, `práctica de ${tipo}: vuelve a la lista y queda marcada`)
  cabeza.cerrar(); await ctx.close(); await srv.cerrar()
}

/** Recorre todas las lecciones y contesta bien cada pregunta. */
async function lecciones(desde: number, hasta: number, puerto: number) {
  const srv = await servir(puerto)
  const ctx = await nav.newContext({ ...CELU, reducedMotion: 'reduce' })
  const pag = await abrir(ctx, srv.url)
  const cabeza = new Uci(canalNode())
  for (const l of LECCIONES.slice(desde, hasta)) {
    await pag.goto(`${srv.url}#/leccion/${l.id}`)
    for (const [k, paso] of l.pasos.entries()) {
      await pag.getByText(paso.texto.slice(0, 40)).waitFor()
      if (paso.pregunta?.tocar) await pag.locator(`.toques [data-casilla=${paso.pregunta.tocar[0]}]`).click()
      else if (paso.pregunta) await pag.getByRole('button', { name: paso.pregunta.opciones!.find((o) => o.bien)!.texto, exact: true }).click()
      if (paso.pregunta && !(await pag.locator('.veredicto.bien').isVisible())) ver(false, `lección ${l.id}, paso ${k + 1}: no aceptó la respuesta buena`)
      await pag.getByRole('button', { name: 'Seguir', exact: true }).click()
    }
    await pag.getByRole('button', { name: 'Practicar' }).click()
    if (l.practica.tipo === 'juego') {
      const p = await jugarPractica(pag, cabeza, 100)
      ver(p.logrado === true, `lección ${l.id}: la práctica se puede ganar`, `${Math.ceil(p.jugadas.length / 2)} jugadas`)
    } else ver(await (l.practica.tipo === 'guiada' ? pag.getByRole('radio', { name: 'Partida guiada' }) : pag.locator('.escena')).first().isVisible({ timeout: 100 }).catch(() => false) || (await pag.locator('.escena, .nueva').first().waitFor().then(() => true)), `lección ${l.id}: abre la práctica`)
  }
  ver(Object.keys((await leer<Prog>(pag, 'chesse.progreso')).lecciones).length === LECCIONES.slice(desde, hasta).length, `lecciones ${desde + 1} a ${Math.min(hasta, LECCIONES.length)}: quedan marcadas`)
  cabeza.cerrar(); await ctx.close(); await srv.cerrar()
}

async function aperturas() {
  const srv = await servir(4203)
  const ctx = await nav.newContext(CELU)
  const pag = await abrir(ctx, srv.url)
  for (const a of APERTURAS) {
    await pag.goto(`${srv.url}#/apertura/${a.id}`)
    const flecha = pag.locator('.secuencia.grande').getByRole('button', { name: 'Jugada siguiente' })
    for (const x of a.linea) { await flecha.click(); await pag.getByText(x.texto).first().waitFor({ timeout: 1500 }) }
    for (const d of a.desvios) await pag.getByText(d.titulo).click()
    await pag.getByRole('button', { name: 'Practicala en una partida guiada' }).click()
    const otra = pag.getByRole('button', { name: 'Empezar otra' })
    if (await otra.isVisible()) await otra.click()
    const p = (await guardada(pag))! as { jugadas: string[]; yo: string; modo?: string }
    ver(p.yo === a.lado && armar(p.jugadas).turn() === a.lado, `apertura ${a.id}: se recorre y se practica`, `${p.jugadas.length} jugadas ya hechas`)
  }
  await ctx.close(); await srv.cerrar()
}

/** Guarda el archivo en un equipo y lo trae en otro. */
async function pasar() {
  const srv = await servir(4204)
  const a = await nav.newContext(CELU), b = await nav.newContext(COMPU)
  const mate = { ...base('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'), id: 'pasada' }
  const pa = await abrir(a, srv.url, 'partida', mate)
  await mover(pa, 'h5f7', 'w')
  await pa.getByText('Ganaste: jaque mate').waitFor()
  await pa.goto(`${srv.url}#/leccion/pasillo`)
  for (let k = 0; k < 3; k++) { const no = pa.getByRole('button', { name: 'No sé, mostrame' }); if (await no.isVisible()) await no.click(); await pa.getByRole('button', { name: 'Seguir', exact: true }).click() }
  await pa.goto(`${srv.url}#/progreso`)
  const [bajada] = await Promise.all([pa.waitForEvent('download'), pa.getByRole('button', { name: 'Guardar datos' }).click()])
  const ruta = '.tmp/pasar.json'
  await bajada.saveAs(ruta)
  const pb = await abrir(b, srv.url)
  await pb.goto(`${srv.url}#/progreso`)
  await pb.locator('input[type=file]').setInputFiles(ruta)
  await pb.getByText('Listo. Sumé 1 partida').waitFor()
  ver(await pb.getByText('partida terminada').isVisible() && !!(await leer<Prog>(pb, 'chesse.progreso')).lecciones.pasillo, 'pasar datos: lo de un equipo aparece en el otro', bajada.suggestedFilename())
  await pb.locator('input[type=file]').setInputFiles(ruta)
  await pb.getByText('No había partidas nuevas').waitFor()
  await pb.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') })
  ver(await pb.getByText('Ese archivo no es de Chesse.').isVisible().then(async (v) => v || (await pb.getByText('Ese archivo no es de Chesse.').waitFor().then(() => true))), 'pasar datos: no repite partidas y rechaza otros archivos')
  await a.close(); await b.close(); await srv.cerrar()
}

const solo = process.argv[2] // node pruebas/recorrido.ts celu: corre solo esa parte
const pruebas = ([
  ['celu', () => partidaEntera('celu, blancas contra nivel 1', CELU, 4190, 'Blancas', 1, 'Partida libre')],
  ['compu', () => partidaEntera('compu, negras contra nivel 3', COMPU, 4191, 'Negras', 3, 'Partida con red')],
  ['guiada', guiada], ['red', red], ['situaciones', situaciones],
  ['ventaja', () => practicas('ventaja', 4199)], ['defensa', () => practicas('defensa', 4200)],
  ['lecciones1', () => lecciones(0, 12, 4201)], ['lecciones2', () => lecciones(12, 99, 4202)],
  ['aperturas', aperturas], ['pasar', pasar],
  ['especiales', jugadasEspeciales], ['detalles', detalles], ['sin internet', sinInternet], ['fluidez', fluidez],
] as [string, () => Promise<void>][]).filter(([n]) => !solo || solo.split(',').includes(n))
await Promise.all(pruebas.map(([n, f]) => f().catch((e: Error) => ver(false, n, e.message.split('\n')[0]))))
await nav.close()
console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien')
process.exit(fallas ? 1 : 0)
