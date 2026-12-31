// ¿Es cierto lo que dice la app? Toma posiciones de partidas reales (ejercicios de Lichess), arma las explicaciones como
// en el celu y las revisa con el motor pensando mucho más. node pruebas/comprobar.ts [cuántas] [semilla] [ver]
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { deUci } from '../src/ajedrez/reglas.ts'
import { enPalabras } from '../src/ajedrez/textos.ts'
import { chance, tope } from '../src/analisis/fallas.ts'
import { contar, logro } from '../src/analisis/logro.ts'
import { pasar } from '../src/analisis/mirar.ts'
import { leerTurno, probar } from '../src/analisis/turno.ts'
import { Uci } from '../src/motor/uci.ts'
import { canalNode } from './canalNode.ts'

const N = Number(process.argv[2] ?? 300), semilla = Number(process.argv[3] ?? 0), VER = process.argv[4] === 'ver'
const filas = readFileSync('.tmp/lichess.csv', 'utf8').split('\n').filter(Boolean)
const paso = Math.floor(filas.length / N)
const elegidas = Array.from({ length: N }, (_, i) => filas[(i * paso + semilla) % filas.length].split(','))
const cuenta: Record<string, [number, number]> = {}
const malas: string[] = []
const sumar = (k: string, bien: boolean, que: () => string) => {
  const c = (cuenta[k] ??= [0, 0])
  c[bien ? 0 : 1]++
  if (!bien) malas.push(`${k}: ${que()}`)
}
const ejemplos: Record<string, string[]> = {}
const ejemplo = (k: string, t: string) => { (ejemplos[k] ??= []).push(t) }

async function obrero(k: number) {
  const u = new Uci(canalNode())
  const rapido = (p: Parameters<Uci['evaluar']>[0]) => u.evaluar(p)
  for (let i = k; i < elegidas.length; i += 10) {
    const [, fen, mov] = elegidas[i]
    const uci = mov.split(' ')[0]
    const j = new Chess(fen)
    const t = await leerTurno(rapido, [], fen)
    const hondo = async (f: string, prof = 16) => (await u.evaluar({ fen: f, jugadas: [], profundidad: prof, variantes: 1, tope: 1500 }))[0]
    const mejorHondo = await hondo(fen)
    if (t.amenaza || t.tranquilo) {
      const pasada = pasar(j)!
      const n = await hondo(pasada.fen())
      const tam = tope(n.valor) + tope(mejorHondo.valor)
      if (t.amenaza) {
        sumar(`amenaza ${t.amenaza.logro.tipo}`, tam >= 100 || (n.mate ?? 0) > 0, () => `${fen} | ${contar(t.amenaza!.logro, 'rival')} | tam ${tam}`)
        ejemplo(`amenaza ${t.amenaza.logro.tipo}`, `${fen}\n     ${contar(t.amenaza.logro, 'rival')}`)
      } else sumar('tranquilo', tam < 170, () => `${fen} | hondo ${n.uci} tam ${tam} (${n.valor}/${mejorHondo.valor})`)
    }
    if (t.oportunidad) {
      sumar(`oportunidad ${t.oportunidad.tipo}`, (logro(fen, mejorHondo)?.neto ?? 0) >= 1 || mejorHondo.valor > 300, () => `${fen} | ${contar(t.oportunidad!, 'vos')} | hondo ${mejorHondo.uci} ${mejorHondo.valor}`)
      ejemplo(`oportunidad ${t.oportunidad.tipo}`, `${fen}\n     ${contar(t.oportunidad, 'vos')}`)
    }
    if (!t.amenaza && !t.oportunidad && !j.isCheck()) for (const p of t.planes.slice(0, 3)) {
      const m = new Chess(fen); m.move(deUci(p.jugadas[0]))
      if (m.isGameOver()) continue
      const v = await hondo(m.fen(), 14)
      const perdida = chance(mejorHondo.valor) - chance(-v.valor)
      sumar(`plan ${p.id}`, perdida < 0.12, () => `${fen} | ${p.titulo} con ${p.jugadas[0]}: pierde ${perdida.toFixed(2)}`)
      ejemplo(`plan ${p.id}`, `${fen}\n     ${p.titulo}. ${p.razon} (${p.jugadas.join(' ')})`)
    }
    const pr = await probar(rapido, t, [], uci, fen)
    if (pr.falla) {
      const f = pr.falla
      const m = new Chess(fen); const mv = m.move(deUci(uci))
      ejemplo(`falla ${f.tipo}`, `${fen}\n     ${enPalabras(mv)} → [paso ${f.paso}] ${f.texto}`)
      if (f.tipo === 'otra') sumar('falla otra', true, () => '')
      else if (f.paso === 2) sumar(`falla ${f.tipo}`, tope(mejorHondo.valor) - tope(pr.valor) >= 90, () => `${fen} ${uci} | ${f.texto}`)
      else {
        // Se hace lo que se anunció y se mira si de verdad le hace daño.
        m.move(deUci(f.linea[0]))
        const dano = m.isCheckmate() ? 1000 : tope(mejorHondo.valor) - tope(m.isGameOver() ? 0 : (await hondo(m.fen())).valor)
        sumar(`falla ${f.tipo}`, dano >= 90 || (f.tipo === 'mate' && dano >= 0), () => `${fen} ${uci} | ${f.texto} | daño ${dano}`)
      }
    } else sumar('sin falla', true, () => '')
  }
  u.cerrar()
}
const ini = performance.now()
await Promise.all(Array.from({ length: 10 }, (_, k) => obrero(k)))
for (const [k, [b, m]] of Object.entries(cuenta).sort()) console.log(k.padEnd(24), String(b).padStart(4), 'bien', String(m).padStart(3), 'mal')
console.log('segundos', Math.round((performance.now() - ini) / 1000))
if (malas.length) console.log('\nMALAS\n' + malas.slice(0, 25).join('\n'))
if (VER) for (const [k, l] of Object.entries(ejemplos).sort()) console.log(`\n== ${k}\n` + l.slice(0, 4).map((x) => '  ' + x).join('\n'))
