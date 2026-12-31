// Capturas de cada pantalla. node pruebas/capturas.mjs [carpeta]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { servir } from './servidor.mjs'

const carpeta = process.argv[2] ?? '.tmp/capturas'
mkdirSync(carpeta, { recursive: true })
const srv = await servir(4187)
const nav = await chromium.launch({ channel: 'chrome' })
const base = { version: 1, modo: 'libre', yo: 'w', nivel: 1, inicio: '2026-12-30T10:00:00Z', final: null, descuidos: [] }
const media = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4 c5b4 b1c3 f6e4 e1g1 b4c3 b2c3 d7d5'.split(' ')
const mate = 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7'.split(' ')
const casos = [
  ['inicio', '', { ...base, id: 'a', jugadas: media }], ['nueva', 'nueva', null],
  ['partida', 'partida', { ...base, id: 'a', jugadas: media }],
  ['mate', 'partida', { ...base, id: 'b', jugadas: mate, final: { motivo: 'mate', ganador: 'w' }, fin: '2026-12-31T10:00:00Z' }],
  ['ajustes', 'ajustes', null], ['acerca', 'acerca', null],
]
const pantallas = [['celu', { viewport: { width: 412, height: 840 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }], ['celu-chico', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }], ['celu-acostado', { viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true }], ['compu', { viewport: { width: 1366, height: 700 } }]]
await Promise.all(pantallas.flatMap(([p, op]) => ['light', 'dark'].map(async (colorScheme) => {
  if (colorScheme === 'dark' && (p === 'celu-chico' || p === 'celu-acostado')) return
  const ctx = await nav.newContext({ ...op, colorScheme })
  const pag = await ctx.newPage()
  pag.on('pageerror', (e) => console.log('ERROR', p, e.message))
  pag.on('console', (m) => m.type() === 'error' && console.log('CONSOLA', p, m.text()))
  for (const [nombre, ruta, partida] of casos) {
    await pag.goto(srv.url)
    await pag.evaluate((x) => (x ? localStorage.setItem('chesse.enCurso', JSON.stringify(x)) : localStorage.removeItem('chesse.enCurso')), partida)
    await pag.goto(`${srv.url}#/${ruta}`)
    await pag.reload()
    await pag.waitForTimeout(450)
    const ancho = await pag.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (ancho > 0) console.log('SE SALE DE ANCHO', p, nombre, ancho)
    await pag.screenshot({ path: `${carpeta}/${p}-${colorScheme === 'dark' ? 'oscuro' : 'claro'}-${nombre}.png` })
  }
  await ctx.close()
})))
await nav.close()
await srv.cerrar()
