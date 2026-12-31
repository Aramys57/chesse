// Elige y revisa las situaciones. Salen de partidas reales (ejercicios abiertos de Lichess, CC0) y cada una pasa por el motor.
// node pruebas/armar/situaciones.ts <tipo> [motores] [salto] [segundos]   deja .tmp/sit-<tipo>.json      node pruebas/armar/juntar.ts   los une
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { deUci, otro } from '../../src/ajedrez/reglas.ts'
import { PIEZA } from '../../src/ajedrez/textos.ts'
import { tope } from '../../src/analisis/fallas.ts'
import { logro, neto } from '../../src/analisis/logro.ts'
import { cambio, enPeligro, fichas, fuerza, pasar, ventaja } from '../../src/analisis/mirar.ts'
import { PLANES, sacarFoto } from '../../src/analisis/planes.ts'
import { armarTurno } from '../../src/analisis/turno.ts'
import type { Situacion, Tema } from '../../src/datos/situaciones.ts'
import { type Candidata, Uci } from '../../src/motor/uci.ts'
import { canalNode } from '../canalNode.ts'

const tipo = process.argv[2]
const OBREROS = Number(process.argv[3] ?? 5)
/** Para seguir buscando en otra parte de la base sin repetir. */
const SALTO = Number(process.argv[4] ?? 0)
const SEGUNDOS = Number(process.argv[5] ?? 200)
const filas = readFileSync('.tmp/lichess.csv', 'utf8').split('\n').filter(Boolean).map((l) => {
  const [id, fen, mov, rat, , pop, , temas] = l.split(',')
  return { id, fen, mov: mov.split(' '), rat: Number(rat), pop: Number(pop), temas: temas.split(' ') }
}).filter((f) => f.pop >= 90)
const dif = (r: number) => (r < 750 ? 1 : r < 1000 ? 2 : 3) as 1 | 2 | 3
type Fila = (typeof filas)[number]
type Ev = (fen: string, prof: number, var_?: number) => Promise<Candidata[]>
const CUANTAS = 256
const tras = (fen: string, uci: string) => { const j = new Chess(fen); j.move(deUci(uci)); return j }

/** Recorre filas mezcladas hasta juntar las que hacen falta de cada clase. */
async function juntar(cupos: Record<string, number>, desde: number, probar: (f: Fila, ev: Ev, falta: (k: string) => boolean) => Promise<{ clase: string; s: Situacion } | null>) {
  const hay: Record<string, Situacion[]> = {}
  const falta = (k: string) => (hay[k]?.length ?? 0) < (cupos[k] ?? 0)
  const listo = () => Object.keys(cupos).every((k) => !falta(k))
  let i = desde + SALTO, vistas = 0
  const fin = Date.now() + SEGUNDOS * 1000
  await Promise.all(Array.from({ length: OBREROS }, async () => {
    const u = new Uci(canalNode())
    const ev: Ev = (fen, profundidad, variantes = 1) => u.evaluar({ fen, jugadas: [], profundidad, variantes })
    while (!listo() && Date.now() < fin) {
      i = (i + 7919) % filas.length; vistas++
      const r = await probar(filas[i], ev, falta)
      if (r && falta(r.clase) && !(hay[r.clase] ?? []).some((x) => x.id === r.s.id)) (hay[r.clase] ??= []).push(r.s)
    }
    u.cerrar()
  }))
  const s = Object.values(hay).flat()
  writeFileSync(`.tmp/sit-${tipo}${SALTO || ''}.json`, JSON.stringify(s))
  console.log(tipo, Object.fromEntries(Object.keys(cupos).map((k) => [k, `${hay[k]?.length ?? 0}/${cupos[k]}`])), 'vistas', vistas)
}

const TEMAS: [string, Tema, string][] = [['backRankMate', 'pasillo', 'mate'], ['mateIn1', 'mate1', 'mate'], ['mateIn2', 'mate2', 'mate'], ['fork', 'doble', 'doble'], ['pin', 'clavada', 'clavada'], ['discoveredAttack', 'descubierta', 'descubierta'], ['hangingPiece', 'suelta', 'come'], ['promotion', 'corona', 'corona']]
const buenasDe = (todas: Candidata[], margen = 60) => todas.filter((c) => tope(todas[0].valor) - tope(c.valor) <= margen).map((c) => c.uci)

if (tipo === 'tactica') await juntar({ mate1: 24, mate2: 14, pasillo: 14, doble: 30, clavada: 14, descubierta: 14, suelta: 28, corona: 10 }, 11, async (f, ev, falta) => {
  const t = TEMAS.find(([l]) => f.temas.includes(l))
  if (!t || !falta(t[1]) || f.rat > (t[1] === 'suelta' ? 1000 : 1200)) return null
  const [, tema, esperado] = t
  const j = tras(f.fen, f.mov[0])
  const fen = j.fen()
  const [c] = await ev(fen, 16)
  const l = logro(fen, c)
  if (!l || l.tipo !== esperado || (l.tipo !== 'mate' && l.neto < 2) || c.uci !== f.mov[1]) return null
  if (l.tipo === 'mate' && ((tema === 'mate1' && l.en !== 1) || (tema === 'mate2' && l.en !== 2) || l.en > 3)) return null
  const todas = await ev(fen, 12, CUANTAS)
  // Una sola idea buena (o casi): si no, no se practica esa idea.
  const buenas = buenasDe(todas)
  const conMate = todas.filter((x) => x.mate !== null && x.mate > 0).length
  if (l.tipo === 'mate' ? conMate > 4 : buenas.length > 2) return null
  if (!buenas.includes(c.uci)) return null
  return { clase: tema, s: { id: `j-${f.id}`, tipo: 'jugada', tema, fen, previa: f.mov[0], dif: dif(f.rat), buenas, linea: c.linea.slice(0, 7), ...(c.mate ? { mate: c.mate } : {}) } }
})

if (tipo === 'calma') await juntar({ defender: 28, tranquila: 28 }, 300, async (f, ev, falta) => {
  const j = new Chess(f.fen)
  if (j.isCheck()) return null
  const pasada = pasar(j)!
  const [n] = await ev(pasada.fen(), 12)
  const [m] = await ev(f.fen, 14)
  if (tope(m.valor) < -150 || tope(m.valor) > 500) return null
  const t = armarTurno(j, [m], n)
  const clase = t.amenaza && t.amenaza.logro.tipo !== 'gana' && !logro(f.fen, m) ? 'defender' : t.nadaUrgente ? 'tranquila' : null
  if (!clase || !falta(clase)) return null
  const todas = await ev(f.fen, 13, CUANTAS)
  const t2 = armarTurno(j, todas, n)
  if (clase === 'defender' ? !t2.amenaza || t2.oportunidad : !t2.nadaUrgente) return null
  const buenas = buenasDe(todas)
  const legales = j.moves().length
  if (clase === 'defender' && (buenas.length > 6 || legales < 12)) return null
  if (clase === 'tranquila') {
    if (buenas.length < 3 || fichas(j).length < 14) return null
    // Tiene que haber una tentación: una captura o un jaque que sale mal.
    const mala = todas.some((c) => { const mv = tras(f.fen, c.uci).history({ verbose: true })[0]; return (mv.captured || mv.san.includes('+')) && tope(todas[0].valor) - tope(c.valor) >= 180 })
    if (!mala) return null
  }
  return { clase, s: { id: `c-${f.id}`, tipo: 'jugada', tema: clase, fen: f.fen, dif: dif(f.rat + 100), buenas, linea: todas[0].linea.slice(0, 5) } }
})

if (tipo === 'rival') await juntar({ come: 30, doble: 12, otra: 8, mate: 14, nada: 24 }, 900, async (f, ev, falta) => {
  const j = new Chess(f.fen)
  if (j.isCheck()) return null
  const pasada = pasar(j)!
  const [n] = await ev(pasada.fen(), 15)
  const [m] = await ev(f.fen, 14)
  const t = armarTurno(j, [m], n)
  const yo = j.turn()
  const l = t.amenaza?.logro
  if (l?.tipo === 'gana' || (l?.tipo === 'mate' && l.en > 2)) return null
  const clase = l ? (l.tipo === 'come' || l.tipo === 'doble' || l.tipo === 'mate' ? l.tipo : 'otra') : t.tranquilo && tope(n.valor) + tope(m.valor) < 80 ? 'nada' : null
  if (!clase || !falta(clase) || (l && tope(m.valor) < -350)) return null
  if (l && l.tipo !== 'mate' && l.neto < 2) return null
  // Respuestas falsas que sean falsas de verdad: piezas que no corren peligro, y mate solo si no hay mate.
  const peligro = new Set(enPeligro(j, yo).map((p) => p.casilla))
  const caen = new Set(n.linea.filter((_, i) => i % 2 === 0).map((u) => u.slice(2, 4)))
  const sanas = fichas(j).filter((x) => x.color === yo && !'kp'.includes(x.tipo) && !peligro.has(x.casilla) && !caen.has(x.casilla))
    .sort((a, b) => j.attackers(b.casilla, otro(yo)).length - j.attackers(a.casilla, otro(yo)).length)
  const falsas = sanas.slice(0, l ? 1 : 2).map((x) => `Comer tu ${PIEZA[x.tipo]} de ${x.casilla}`)
  if (clase !== 'mate' && (n.mate === null || n.mate < 0)) falsas.push('Dar jaque mate')
  if (falsas.length < (clase === 'mate' ? 1 : 2)) return null
  return { clase, s: { id: `r-${f.id}`, tipo: 'rival', fen: f.fen, dif: dif(f.rat), linea: l ? n.linea.slice(0, 6) : [], ...(n.mate && n.mate > 0 ? { mate: n.mate } : {}), falsas } }
})

if (tipo === 'segura') await juntar({ no: 34, noDefendida: 12, si: 34, siClavada: 6 }, 1500, async (f, ev, falta) => {
  const j = tras(f.fen, f.mov[0])
  if (j.isCheck() || j.isGameOver()) return null
  const rival = j.turn(), yo = otro(rival), fen = j.fen()
  const mias = fichas(j).filter((x) => x.color === yo && !'kp'.includes(x.tipo) && j.attackers(x.casilla, rival).length > 0)
  for (const x of mias.sort(() => Math.random() - 0.5)) {
    const g = cambio(j, x.casilla).gana
    const defensas = j.attackers(x.casilla, yo).length, ataques = j.attackers(x.casilla, rival).length
    const segura = g === 0
    const clase = segura ? (defensas === 0 ? 'siClavada' : 'si') : defensas > 0 ? 'noDefendida' : 'no'
    if (!falta(clase) || (!segura && g < 2)) continue
    // Alcanza con la mejor jugada y con cada captura de esa pieza: mirar todas tardaría muchísimo más.
    const todas = await ev(fen, 14)
    const comen: Candidata[] = []
    for (const m of j.moves({ verbose: true }).filter((m) => m.to === x.casilla)) {
      const d = new Chess(m.after), uci = m.from + m.to + (m.promotion ?? '')
      if (d.isGameOver()) { comen.push({ uci, valor: d.isCheckmate() ? 10_000 : 0, mate: d.isCheckmate() ? 1 : null, linea: [uci] }); continue }
      const [r] = await ev(m.after, 13)
      comen.push({ uci, valor: -r.valor, mate: null, linea: [uci, ...r.linea] })
    }
    comen.sort((a, b) => b.valor - a.valor)
    if (!comen.length && clase !== 'siClavada') continue
    if (!comen.length) {
      // Parece atacada, pero la pieza que la ataca está clavada y no puede comer.
      if (ataques > 0) return { clase, s: { id: `s-${f.id}`, tipo: 'segura', fen, previa: f.mov[0], casilla: x.casilla, segura: true, linea: [], dif: 3 } }
      continue
    }
    const mejor = comen[0], n = neto(fen, mejor.linea)
    const costo = tope(todas[0].valor) - tope(mejor.valor)
    if (segura ? n <= 0 && costo >= 120 : n >= 2 && costo <= 40) return { clase, s: { id: `s-${f.id}`, tipo: 'segura', fen, previa: f.mov[0], casilla: x.casilla, segura, linea: mejor.linea.slice(0, 5), dif: clase === 'no' ? 1 : 2 } }
  }
  return null
})

if (tipo === 'plan') {
  const usados: Record<string, number> = {}
  await juntar({ plan: 44 }, 2500, async (f, ev) => {
    const j = new Chess(f.fen)
    if (j.isCheck() || fichas(j).length < 8) return null
    const [n] = await ev(pasar(j)!.fen(), 12)
    const [m] = await ev(f.fen, 13)
    if (Math.abs(tope(m.valor)) > 600 || !armarTurno(j, [m], n).nadaUrgente) return null
    const todas = await ev(f.fen, 13, CUANTAS)
    const foto = sacarFoto(j, j.turn())
    const op = PLANES.flatMap((p) => {
      if (!p.razon(foto) || p.id === 'darMate') return []
      const sirven = todas.filter((c) => { const d = new Chess(f.fen); const mv = d.move(deUci(c.uci)); return p.sirve(foto, mv, sacarFoto(d, foto.yo)) })
      const costo = sirven.length ? tope(todas[0].valor) - tope(sirven[0].valor) : 999
      return costo <= 30 ? [{ id: p.id, bien: true, linea: sirven[0].linea.slice(0, 5) }] : costo >= 110 && sirven.length ? [{ id: p.id, bien: false, linea: sirven[0].linea.slice(0, 5) }] : []
    })
    const si = op.filter((o) => o.bien).sort((a, b) => (usados[a.id] ?? 0) - (usados[b.id] ?? 0)), no = op.filter((o) => !o.bien)
    if (!si.length || !no.length || op.length < 3) return null
    if ((usados[si[0].id] ?? 0) >= 7) return null
    usados[si[0].id] = (usados[si[0].id] ?? 0) + 1
    const opciones = [...si.slice(0, no.length >= 2 ? 1 : 2), ...no.slice(0, 2)].sort((a, b) => a.id.localeCompare(b.id))
    return { clase: 'plan', s: { id: `p-${f.id}`, tipo: 'plan', fen: f.fen, dif: dif(f.rat), opciones } }
  })
  console.log(usados)
}

if (tipo === 'juego') await juntar({ ventaja: 14, defensa: 16 }, 4000, async (f, ev, falta) => {
  const partidaDePrueba = async (fen: string, yo: string, max: number) => {
    // Juega la computadora contra sí misma: si ni así se consigue, la situación no sirve.
    const j = new Chess(fen)
    for (let k = 0; k < max && !j.isGameOver(); k++) j.move(deUci((await ev(j.fen(), j.turn() === yo ? 11 : 8))[0].uci))
    return j
  }
  if (falta('ventaja') && f.temas.includes('crushing')) {
    const j = new Chess(f.fen)
    for (const u of f.mov) j.move(deUci(u))
    if (j.isGameOver()) return null
    const yo = otro(j.turn())
    const pts = ventaja(j, yo)
    if (fichas(j).length <= 16 && pts >= 5 && pts <= 12 && fuerza(j, yo) >= 5 && !j.isCheck()) {
      // Que arranque jugando el rival es raro para empezar: se usa la posición después de su mejor respuesta.
      const [r] = await ev(j.fen(), 12)
      j.move(deUci(r.uci))
      if (j.isGameOver() || j.isCheck()) return null
      const [c] = await ev(j.fen(), 14)
      if (tope(c.valor) < 600 || (c.mate !== null && c.mate < 6)) return null
      const fin = await partidaDePrueba(j.fen(), yo, 110)
      if (!fin.isCheckmate() || fin.turn() === yo) return null
      return { clase: 'ventaja', s: { id: `v-${f.id}`, tipo: 'ventaja', fen: j.fen(), previa: r.uci, yo, dif: pts >= 8 ? 1 : 2, nivel: 5, titulo: `Tenés ${ventaja(j, yo)} puntos más`, objetivo: { tipo: 'ganar' } } }
    }
  }
  if (falta('defensa')) {
    const j = new Chess(f.fen)
    if (j.isCheck()) return null
    const yo = j.turn(), pts = ventaja(j, yo)
    const [m] = await ev(f.fen, 13)
    if (m.valor > -130 || m.valor < -420 || pts > 0) return null
    const [n] = await ev(pasar(j)!.fen(), 12)
    if (!armarTurno(j, [m], n).amenaza) return null
    const fin = await partidaDePrueba(f.fen, yo, 12)
    if (fin.isGameOver() && !fin.isDraw()) return null
    const [c] = await ev(fin.fen(), 12)
    if ((fin.turn() === yo ? c.valor : -c.valor) < m.valor - 60) return null
    return { clase: 'defensa', s: { id: `d-${f.id}`, tipo: 'defensa', fen: f.fen, yo, dif: dif(f.rat), nivel: 4, titulo: 'Estás peor: defendete', objetivo: { tipo: 'aguantar', jugadas: 6, minimo: Math.round(m.valor - 170) } } }
  }
  return null
})
