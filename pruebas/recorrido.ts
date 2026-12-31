// Usa la app de verdad, en Chrome, como lo haría una persona: toca casillas, espera la respuesta y termina partidas.
// Primero hay que compilar: npm run build. Después: node pruebas/recorrido.ts
import { type BrowserContext, chromium, type Page } from 'playwright-core'
import { armar, finalDe } from '../src/ajedrez/reglas.ts'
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

/** Juega una partida entera tocando la pantalla. El «jugador» decide con el motor, a poca profundidad. */
async function partidaEntera(nombre: string, pantalla: object, puerto: number, color: 'Blancas' | 'Negras', nivel: number) {
  const srv = await servir(puerto)
  const ctx = await nav.newContext(pantalla)
  const pag = await abrir(ctx, srv.url)
  const yo = color === 'Blancas' ? 'w' : 'b'
  const cabeza = new Uci(canalNode())
  await pag.getByRole('button', { name: 'Jugar', exact: true }).click()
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
    await esperar(pag, (x) => x.jugadas.length > p.jugadas.length, 4000)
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
  await sola.getByRole('button', { name: 'Empezar' }).click()
  await mover(sola, 'e2e4', 'w')
  await esperar(sola, (x) => x.jugadas.length === 2)
  ver(true, 'sin internet: abre desde cero, arranca el motor y contesta')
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

const solo = process.argv[2] // node pruebas/recorrido.ts celu: corre solo esa parte
const pruebas = ([
  ['celu', () => partidaEntera('celu, blancas contra nivel 1', CELU, 4190, 'Blancas', 1)],
  ['compu', () => partidaEntera('compu, negras contra nivel 3', COMPU, 4191, 'Negras', 3)],
  ['especiales', jugadasEspeciales], ['detalles', detalles], ['sin internet', sinInternet], ['fluidez', fluidez],
] as [string, () => Promise<void>][]).filter(([n]) => !solo || n === solo)
await Promise.all(pruebas.map(([n, f]) => f().catch((e: Error) => ver(false, n, e.message.split('\n')[0]))))
await nav.close()
console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien')
process.exit(fallas ? 1 : 0)
