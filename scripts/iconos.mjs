// Dibuja los íconos PNG a partir del SVG, usando el Chrome instalado. node scripts/iconos.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const svg = readFileSync('public/iconos/icono.svg', 'utf8')
// Android recorta el ícono con distintas formas: la versión «recortable» va sin esquinas y con más margen.
const recortable = svg.replace(' rx="22"', '').replace('scale(.78)', 'scale(.6)')
const nav = await chromium.launch({ channel: 'chrome' })
for (const [nombre, dibujo, lado] of [['icono-192', svg, 192], ['icono-512', svg, 512], ['icono-recortable-512', recortable, 512]]) {
  const pag = await nav.newPage({ viewport: { width: lado, height: lado } })
  await pag.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${dibujo}`)
  await pag.screenshot({ path: `public/iconos/${nombre}.png`, omitBackground: true })
}
await nav.close()
