import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { logro } from '../../src/analisis/logro.ts'
import { pasar } from '../../src/analisis/mirar.ts'
import type { Situacion } from '../../src/datos/situaciones.ts'
const partes = readdirSync('.tmp').filter((f) => /^sit-(tactica|calma|rival|segura|plan|juego)\d*\.json$/.test(f)).sort()
const porPlan: Record<string, number> = {}
const entraPlan = (s: Situacion) => { if (s.tipo !== 'plan') return true; const k = s.opciones.find((o) => o.bien)!.id; porPlan[k] = (porPlan[k] ?? 0) + 1; return porPlan[k] <= 9 }
/** Con lo que queda guardado, la app tiene que poder explicarla. Si no puede, la situación no entra. */
const seExplica = (s: Situacion) => {
  if (s.tipo === 'rival' && s.linea.length) { const l = logro(pasar(new Chess(s.fen))!.fen(), { uci: s.linea[0], linea: s.linea, mate: s.mate ?? null, valor: 0 }); return !!l && l.tipo !== 'gana' }
  if (s.tipo === 'jugada' && s.tema !== 'tranquila' && s.tema !== 'defender') { const l = logro(s.fen, { uci: s.linea[0], linea: s.linea, mate: s.mate ?? null, valor: 0 }); return !!l && l.tipo !== 'gana' }
  return true
}
const vistas = new Set<string>()
const todas = partes.flatMap((p) => JSON.parse(readFileSync(`.tmp/${p}`, 'utf8')) as Situacion[]).filter((s) => seExplica(s) && !vistas.has(s.id) && vistas.add(s.id) && entraPlan(s))
writeFileSync('src/datos/situaciones.json', '[\n' + todas.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n')
const cuenta: Record<string, number> = {}
for (const s of todas) { const k = s.tipo === 'jugada' ? `jugada:${s.tema}` : s.tipo; cuenta[k] = (cuenta[k] ?? 0) + 1 }
console.log(todas.length, cuenta)
