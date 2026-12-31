// La devolución: la partida contada en capítulos, hasta 3 momentos clave, algo que salió bien (solo si es cierto)
// y una sola cosa para practicar. Todo se apoya en lo que el motor midió jugada por jugada.
import { Chess } from 'chess.js'
import { minus, plural } from '../ajedrez/frases.ts'
import { armar, type Color, type Final, otro } from '../ajedrez/reglas.ts'
import { enPalabras, PIEZA, textoFinal } from '../ajedrez/textos.ts'
import type { Candidata } from '../motor/uci.ts'
import { nombreApertura } from './aperturas.ts'
import { chance, type Falla, FALLAS, type Paso, porQueFalla, tope } from './fallas.ts'
import { contar, logro } from './logro.ts'
import { enPeligro, etapaDe, sinSalir, ventaja } from './mirar.ts'
import { type Evaluar, leerTurno, probar } from './turno.ts'

export interface Momento {
  /** Posición de la jugada en la lista. */
  i: number
  numero: number
  fen: string
  uci: string
  mejor: string
  lineaMejor: string[]
  /** Qué conseguía la mejor jugada, si se puede decir con seguridad. */
  idea: string | null
  falla: Falla
  costo: number
}
export interface Capitulo { titulo: string; texto: string[]; hasta: number }
export interface Devolucion {
  version: 1
  capitulos: Capitulo[]
  momentos: Momento[]
  bien: { texto: string; i: number | null } | null
  practicar: { paso: Paso | null; titulo: string; texto: string }
}
interface Datos { jugadas: string[]; yo: Color; final: Final | null; fen?: string; nivel: number }

export class Cancelada extends Error {}

const comoEstaba = (v: number) => {
  const a = Math.abs(v)
  if (a < 80) return 'Los dos estaban parejos'
  return `Estabas ${a < 200 ? 'un poco' : a < 500 ? 'bastante' : 'mucho'} ${v > 0 ? 'mejor' : 'peor'}`
}

export async function hacerDevolucion(evaluar: Evaluar, d: Datos, avance: (x: number) => void = () => undefined, sigue: () => boolean = () => true): Promise<Devolucion> {
  const { jugadas, yo } = d
  const juego = armar(jugadas, d.fen)
  const historia = juego.history({ verbose: true })
  const total = jugadas.length
  const cortar = () => { if (!sigue()) throw new Cancelada() }

  // 1. Cuánto vale cada posición, siempre visto de mi lado.
  const lineas: (Candidata | undefined)[] = []
  const v: number[] = []
  for (let i = 0; i <= total; i++) {
    cortar()
    const j = armar(jugadas.slice(0, i), d.fen)
    const signo = j.turn() === yo ? 1 : -1
    if (j.isCheckmate()) { v.push(-1000 * signo); lineas.push(undefined) }
    else if (j.isGameOver()) { v.push(0); lineas.push(undefined) }
    else {
      const [c] = await evaluar({ fen: d.fen, jugadas: jugadas.slice(0, i), profundidad: 12, variantes: 1, tope: 500 })
      v.push(signo * tope(c.valor)); lineas.push(c)
    }
    avance((0.75 * (i + 1)) / (total + 1))
  }
  const numero = (i: number) => new Chess(historia[i].before).moveNumber()
  const mias = historia.map((m, i) => ({ m, i, costo: chance(v[i]) - chance(v[i + 1]) })).filter((x) => x.m.color === yo)

  // 2. Los momentos clave: se vuelven a mirar más a fondo antes de decir nada.
  const sospechosas = mias.filter((x) => x.costo >= 0.07).sort((a, b) => b.costo - a.costo).slice(0, 7)
  const revisados: Momento[] = []
  for (const [k, s] of sospechosas.entries()) {
    cortar()
    const previas = jugadas.slice(0, s.i)
    const t = await leerTurno(evaluar, previas, d.fen, { profundidad: 13, variantes: 4, tope: 1500 })
    const p = await probar(evaluar, t, previas, jugadas[s.i], d.fen, { profundidad: 13, tope: 1500 })
    const costo = chance(t.mejores[0].valor) - chance(p.valor)
    avance(0.75 + (0.2 * (k + 1)) / sospechosas.length)
    if (costo < 0.07) continue
    const falla = p.falla ?? porQueFalla({ fen: t.fen, uci: jugadas[s.i], mejor: t.mejores[0], respuesta: p.respuesta, nula: t.nula })
    const l = logro(t.fen, t.mejores[0])
    revisados.push({ i: s.i, numero: numero(s.i), fen: t.fen, uci: jugadas[s.i], mejor: t.mejores[0].uci, lineaMejor: t.mejores[0].linea, idea: l && l.tipo !== 'gana' ? contar(l, 'vos') : null, falla, costo })
  }
  const momentos: Momento[] = []
  for (const m of revisados.sort((a, b) => b.costo + (b.falla.paso ? 0.05 : 0) - a.costo - (a.falla.paso ? 0.05 : 0))) {
    const repetido = momentos.some((o) => Math.abs(o.i - m.i) <= 2 || (o.falla.pierde && o.falla.pierde === m.falla.pierde && Math.abs(o.i - m.i) <= 8))
    if (!repetido && momentos.length < 3) momentos.push(m)
  }
  momentos.sort((a, b) => a.i - b.i)

  // 3. Algo bien hecho, solo si se puede probar.
  let bien: Devolucion['bien'] = null
  for (const x of mias) {
    if (bien || x.i === 0 || x.costo > 0.03) continue
    const regalo = chance(v[x.i]) - chance(v[x.i - 1])
    const c = lineas[x.i]
    if (regalo >= 0.15 && c && c.uci === jugadas[x.i]) {
      const l = logro(x.m.before, c)
      if (l && l.tipo !== 'gana' && l.neto >= 2) bien = { i: x.i, texto: `En la jugada ${numero(x.i)} el rival se equivocó y lo aprovechaste con ${minus(enPalabras(x.m))}. Eso es mirar qué cambió.` }
    }
  }
  if (!bien) for (const x of mias) {
    if (x.i === 0 || x.costo > 0.03 || x.m.captured || x.m.san.endsWith('#')) continue
    const antes = new Chess(x.m.before)
    if (antes.isCheck()) continue
    const riesgo = enPeligro(antes, yo).find((p) => p.gana >= 2)
    if (!riesgo || enPeligro(new Chess(x.m.after), yo).some((p) => p.gana >= 1)) continue
    cortar()
    const t = await leerTurno(evaluar, jugadas.slice(0, x.i), d.fen)
    if (!t.amenaza) continue
    bien = { i: x.i, texto: `En la jugada ${numero(x.i)} tu ${PIEZA[riesgo.tipo]} de ${riesgo.casilla} estaba en peligro. Lo viste y lo resolviste con ${minus(enPalabras(x.m))}.` }
    break
  }
  if (!bien) {
    let racha = 0, mejor = 0
    for (const x of mias) { racha = x.costo < 0.05 ? racha + 1 : 0; mejor = Math.max(mejor, racha) }
    const enroque = mias.find((x) => x.m.isKingsideCastle() || x.m.isQueensideCastle())
    if (mejor >= 10) bien = { i: null, texto: `Hiciste ${mejor} jugadas seguidas sin ningún error claro. Eso es difícil.` }
    else if (enroque && numero(enroque.i) <= 10) bien = { i: enroque.i, texto: `Enrocaste en la jugada ${numero(enroque.i)}: tu rey quedó a salvo temprano.` }
    else if (d.final?.motivo === 'mate' && d.final.ganador === yo) bien = { i: total - 1, texto: 'Encontraste el jaque mate y cerraste la partida.' }
  }

  avance(1)
  return { version: 1, capitulos: capitulos(d, v, lineas, momentos), momentos, bien, practicar: practicar(d, v, momentos) }

  function capitulos(d: Datos, v: number[], lineas: (Candidata | undefined)[], momentos: Momento[]): Capitulo[] {
    const caps: Capitulo[] = []
    const hasta = Math.min(total, 20)
    if (!d.fen && total >= 8) {
      const j = armar(jugadas.slice(0, hasta))
      const nombre = nombreApertura(jugadas)
      const mios = 4 - sinSalir(j, yo).length, suyos = 4 - sinSalir(j, otro(yo)).length
      const enroque = historia.findIndex((m) => m.color === yo && (m.isKingsideCastle() || m.isQueensideCastle()))
      const texto = [
        `Jugaste con ${yo === 'w' ? 'blancas' : 'negras'}.${nombre ? ` La apertura se llama ${nombre}.` : ''}`,
        `En las primeras ${Math.ceil(hasta / 2)} jugadas sacaste ${mios} de tus 4 caballos y alfiles. El rival sacó ${suyos}.`,
        enroque >= 0 ? `Enrocaste en la jugada ${numero(enroque)}.` : 'No llegaste a enrocar.',
        `${comoEstaba(v[hasta])} al terminar esta parte.`,
      ]
      caps.push({ titulo: 'La apertura', texto, hasta })
    }
    // El salto más grande, sea mío o del rival.
    const saltos = v.slice(1).map((x, i) => ({ i, salto: chance(x) - chance(v[i]) })).sort((a, b) => Math.abs(b.salto) - Math.abs(a.salto))
    const mayor = saltos[0]
    if (mayor && Math.abs(mayor.salto) >= 0.12) {
      const m = historia[mayor.i]
      const texto: string[] = []
      if (m.color === yo) {
        texto.push(`Fue en la jugada ${numero(mayor.i)}: ${minus(enPalabras(m))}. Hasta ahí, ${minus(comoEstaba(v[mayor.i]))}.`)
        const k = momentos.find((x) => x.i === mayor.i)
        if (k) texto.push(k.falla.tipo === 'otra' ? 'La vas a ver ahora, con más calma.' : k.falla.texto)
      } else {
        texto.push(`Fue en la jugada ${numero(mayor.i)}: el rival jugó ${minus(enPalabras(m))} y te dejó una oportunidad.`)
        const c = lineas[mayor.i + 1]
        const l = c && logro(m.after, c)
        if (l && l.tipo !== 'gana') texto.push(contar(l, 'vos').replace(/^Podés/, 'Podías').replace(/^Hay/, 'Había'))
        if (jugadas[mayor.i + 1]) {
          const quedo = chance(v[mayor.i + 1]) - chance(v[mayor.i + 2])
          texto.push(quedo < 0.05 ? 'La aprovechaste.' : quedo > Math.abs(mayor.salto) * 0.6 ? 'Esa vez se te pasó.' : 'La aprovechaste a medias.')
        }
      }
      const grandes = saltos.filter((s) => Math.abs(s.salto) >= 0.2).length
      if (grandes >= 3) texto.push(`No fue la única: la partida cambió de rumbo ${grandes} veces. A este nivel es lo normal.`)
      caps.push({ titulo: 'Dónde cambió la partida', texto, hasta: mayor.i + 1 })
    } else if (total >= 8) {
      caps.push({ titulo: 'Dónde cambió la partida', texto: ['No hubo una jugada que la diera vuelta. Las diferencias se fueron juntando de a poco.'], hasta: Math.round(total / 2) })
    }
    if (d.final) {
      const f = textoFinal(d.final, yo)
      const pts = ventaja(juego, yo)
      const texto = [`${f.titulo}.`]
      const etapa = etapaDe(juego)
      texto.push(`Terminó ${etapa === 'final' ? 'en el final, con pocas piezas' : etapa === 'medio' ? 'en el medio juego' : 'todavía en la apertura'}. ${pts === 0 ? 'Los dos tenían los mismos puntos en piezas.' : `Tenías ${plural(Math.abs(pts), 'punto', 'puntos')} ${pts > 0 ? 'más' : 'menos'} en piezas.`}`)
      const ganador = d.final.ganador
      const lado = ganador === null ? 0 : ganador === yo ? 1 : -1
      if (lado !== 0 && d.final.motivo === 'mate') {
        let k = total
        while (k > 0 && lado * (chance(v[k - 1]) - 0.5) >= 0.38) k--
        if (k < total - 3 && k > 0) texto.push(`Desde la jugada ${numero(Math.min(k, total - 1))} ya estaba casi decidida.`)
      }
      const pico = Math.max(...v), donde = v.indexOf(pico)
      if (lado !== 1 && pico >= 400 && historia[Math.min(donde, total - 1)]) texto.push(`Llegaste a estar mucho mejor, cerca de la jugada ${numero(Math.min(donde, total - 1))}, y se te escapó. Se puede practicar.`)
      if (d.final.motivo === 'abandono' && lado === -1 && v[total] >= -200) texto.push('Todavía se podía jugar: la posición no estaba perdida.')
      caps.push({ titulo: 'Cómo terminó', texto, hasta: total })
    }
    return caps
  }

  function practicar(d: Datos, v: number[], momentos: Momento[]): Devolucion['practicar'] {
    const peso = new Map<Paso, number>()
    for (const m of momentos) if (m.falla.paso) peso.set(m.falla.paso, (peso.get(m.falla.paso) ?? 0) + m.costo)
    const [paso] = [...peso].sort((a, b) => b[1] - a[1])[0] ?? []
    if (paso) {
      const m = momentos.filter((x) => x.falla.paso === paso).sort((a, b) => b.costo - a.costo)[0]
      return { paso, titulo: TITULO[paso], texto: FALLAS[m.falla.tipo].consejo }
    }
    const gano = d.final?.ganador === yo
    if (!gano && Math.max(...v) >= 400) return { paso: null, titulo: 'Cerrar las partidas ganadas', texto: 'Cuando tengas más piezas, cambiá las que quedan y cuidá a tu rey. No hace falta apurarse.' }
    if (gano && momentos.length === 0 && d.nivel < 6) return { paso: null, titulo: 'Subir un nivel', texto: `Ganaste sin errores grandes. Probá el nivel ${d.nivel + 1}.` }
    return { paso: 3, titulo: TITULO[3], texto: 'Elegí un plan apenas termine la apertura y fijate si cada jugada lo ayuda.' }
  }
}
const TITULO: Record<Paso, string> = { 1: '¿Qué cambió?', 2: '¿Hay algo urgente?', 3: '¿Cuál es mi plan?', 4: 'Antes de soltar la pieza' }

