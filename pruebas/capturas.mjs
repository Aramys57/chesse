// Capturas de cada pantalla. node pruebas/capturas.mjs [carpeta] [filtro]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { servir } from './servidor.mjs'

const carpeta = process.argv[2] ?? '.tmp/capturas'
const filtro = process.argv[3]
mkdirSync(carpeta, { recursive: true })
const srv = await servir(4187)
const nav = await chromium.launch({ channel: 'chrome' })
const base = { version: 1, modo: 'libre', yo: 'w', nivel: 1, inicio: '2026-12-30T10:00:00Z', final: null, descuidos: [] }
const media = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4 c5b4 b1c3 f6e4 e1g1 b4c3 b2c3 d7d5'.split(' ')
const mate = 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7'.split(' ')
const errores = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 f3g5 d8g5 d2d3 g5g2 h1f1 c5f2 f1f2 g2g1 f2f1 g1h2 c1e3 g8f6 b1c3 d7d6 d1f3 c8g4 f3g2 h2g2 f1f2 g2g1'.split(' ')
const paso = (nivel, bien, total) => ({ nivel, racha: 0, ultimas: Array.from({ length: total }, (_, i) => ({ bien: i < bien, solo: true, cuando: '2026-12-30T10:00:00Z' })) })
const progreso = { version: 1, pasos: { 1: paso(2, 6, 10), 2: paso(1, 9, 10), 3: paso(3, 1, 2), 4: paso(3, 3, 9) }, errores: ['a', 'b', 'c'].flatMap((p) => [{ tipo: 'dejada', paso: 4, cuando: '2026-12-30T10:00:00Z', partida: p }, ...(p === 'a' ? [] : [{ tipo: 'amenaza', paso: 1, cuando: '2026-12-30T10:00:00Z', partida: p }])]), situaciones: {}, lecciones: { rutina: '2026-12-30T10:00:00Z' }, practicas: {}, vistos: ['etapa-apertura'] }
const casos = [
  { nombre: 'inicio', ruta: '', partida: { ...base, id: 'a', jugadas: media }, progreso }, { nombre: 'inicio-vacio', ruta: '' }, { nombre: 'nueva', ruta: 'nueva' },
  { nombre: 'libre', ruta: 'partida', partida: { ...base, id: 'a', jugadas: media } },
  { nombre: 'guiada', ruta: 'partida', partida: { ...base, modo: 'guiada', id: 'g', jugadas: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1 f6e4 '.trim().split(' ') }, progreso, espera: 1500 },
  { nombre: 'red-pista', ruta: 'partida', partida: { ...base, modo: 'red', id: 'r', jugadas: media, plan: { id: 'enrocar', desde: 4, etapa: 'apertura' } }, progreso, espera: 900, hacer: async (p) => { for (const t of ['Ayudame a pensar', 'Otra pista']) { await p.getByRole('button', { name: t }).click(); await p.waitForTimeout(300) } } },
  { nombre: 'mate', ruta: 'partida', partida: { ...base, id: 'b', jugadas: mate, final: { motivo: 'mate', ganador: 'w' }, fin: '2026-12-31T10:00:00Z' } },
  { nombre: 'situaciones', ruta: 'situaciones' }, { nombre: 'sit-jugada', ruta: 'situaciones/jugada/doble', espera: 900 }, { nombre: 'sit-rival', ruta: 'situaciones/rival', hacer: async (p) => { await p.locator('.respuesta').first().click(); await p.waitForTimeout(300) } },
  { nombre: 'sit-segura', ruta: 'situaciones/segura', hacer: async (p) => { await p.locator('.respuesta').first().click(); await p.waitForTimeout(300) } }, { nombre: 'sit-plan', ruta: 'situaciones/plan', hacer: async (p) => { await p.locator('.respuesta').first().click(); await p.waitForTimeout(300) } }, { nombre: 'sit-ventaja', ruta: 'situaciones/ventaja' },
  { nombre: 'lecciones', ruta: 'lecciones', progreso }, { nombre: 'leccion', ruta: 'leccion/rutina', espera: 700, hacer: async (p) => { await p.getByRole('button', { name: 'Seguir' }).click(); await p.waitForTimeout(300) } },
  { nombre: 'aperturas', ruta: 'aperturas' }, { nombre: 'apertura', ruta: 'apertura/italiana', larga: true }, { nombre: 'estilos', ruta: 'estilos', larga: true },
  { nombre: 'progreso', ruta: 'progreso', progreso, larga: true }, { nombre: 'ajustes', ruta: 'ajustes', larga: true }, { nombre: 'acerca', ruta: 'acerca' },
  { nombre: 'devolucion', ruta: 'devolucion/d', guardada: { ...base, id: 'd', jugadas: errores, final: { motivo: 'abandono', ganador: 'b' }, fin: '2026-12-31T10:00:00Z' }, espera: 9000,
    hacer: async (p, foto) => { for (let i = 1; i < 7; i++) { await foto(i); if (await p.getByRole('button', { name: 'Ver la respuesta' }).isVisible()) { await p.getByRole('button', { name: 'Ver la respuesta' }).click(); await p.waitForTimeout(300); await foto(`${i}b`) } const s = p.getByRole('button', { name: 'Seguir', exact: true }); if (!(await s.isVisible())) break; await s.click(); await p.waitForTimeout(400) } } },
].filter((c) => !filtro || new RegExp(filtro).test(c.nombre))
const pantallas = [['celu', { viewport: { width: 412, height: 840 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }], ['celu-chico', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }], ['celu-acostado', { viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true }], ['compu', { viewport: { width: 1366, height: 700 } }]]
await Promise.all(pantallas.flatMap(([p, op]) => ['light', 'dark'].map(async (colorScheme) => {
  if (colorScheme === 'dark' && (p === 'celu-chico' || p === 'celu-acostado')) return
  const ctx = await nav.newContext({ ...op, colorScheme })
  const pag = await ctx.newPage()
  pag.setDefaultTimeout(6000)
  pag.on('pageerror', (e) => console.log('ERROR', p, e.message))
  pag.on('console', (m) => m.type() === 'error' && console.log('CONSOLA', p, m.text()))
  for (const c of casos) {
    await pag.goto(srv.url)
    await pag.evaluate(async ({ partida, progreso, guardada }) => {
      const poner = (k, x) => (x ? localStorage.setItem(k, JSON.stringify(x)) : localStorage.removeItem(k))
      poner('chesse.enCurso', partida); poner('chesse.progreso', progreso)
      if (guardada) await new Promise((ok) => { const r = indexedDB.open('chesse', 1); r.onsuccess = () => { const t = r.result.transaction('partidas', 'readwrite'); t.objectStore('partidas').put(guardada); t.oncomplete = ok }; r.onupgradeneeded = () => r.result.createObjectStore('partidas', { keyPath: 'id' }).createIndex('fin', 'fin') })
    }, { partida: c.partida, progreso: c.progreso, guardada: c.guardada })
    await pag.goto(`${srv.url}#/${c.ruta}`)
    await pag.reload()
    await pag.waitForTimeout(c.espera ?? 450)
    const foto = async (n = '') => {
      const ancho = await pag.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (ancho > 0) console.log('SE SALE DE ANCHO', p, c.nombre, n, ancho)
      await pag.screenshot({ path: `${carpeta}/${p}-${colorScheme === 'dark' ? 'oscuro' : 'claro'}-${c.nombre}${n}.png`, fullPage: !!c.larga })
    }
    try { await c.hacer?.(pag, foto) } catch (e) { console.log('NO SALIÓ', p, c.nombre, String(e).split('\n')[0]) }
    await foto(c.nombre === 'devolucion' ? '-fin' : '')
  }
  await ctx.close()
})))
await nav.close()
await srv.cerrar()
