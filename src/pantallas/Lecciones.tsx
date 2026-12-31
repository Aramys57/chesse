import type { Square } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { deUci } from '../ajedrez/reglas.ts'
import { Barra, Escena } from '../componentes/Escena.tsx'
import { Tilde } from '../componentes/Iconos.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { GRUPOS, type Leccion, leccionDe, LECCIONES } from '../contenido/lecciones.ts'
import { partidaNueva } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { anotarLeccion } from '../datos/progreso.ts'
import { ir, reemplazar } from '../rutas.ts'

export function PantallaLecciones() {
  const { progreso } = useDatos()
  const sigue = LECCIONES.find((l) => !progreso.lecciones[l.id])
  return (
    <main className="lista">
      <Barra titulo="Lecciones" volver={() => ir('')} />
      <p>Una idea, un ejemplo en el tablero, y enseguida la usás. Cada una lleva pocos minutos.</p>
      {sigue && <button className="boton principal grande" onClick={() => ir(`leccion/${sigue.id}`)}>{Object.keys(progreso.lecciones).length ? 'Seguir' : 'Empezar'}: {sigue.titulo.toLowerCase()}</button>}
      {GRUPOS.map((g) => (
        <section key={g.n}>
          <h2>{g.titulo}</h2>
          <p className="tenue">{g.que}</p>
          <ul className="menu">
            {LECCIONES.filter((l) => l.grupo === g.n).map((l) => (
              <li key={l.id}>
                <button onClick={() => ir(`leccion/${l.id}`)}>
                  <strong>{l.titulo}</strong>
                  <span>{l.idea}</span>
                  {progreso.lecciones[l.id] && <span className="cuenta"><Tilde /> Vista</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section>
        <h2>Aperturas y estilos</h2>
        <p className="tenue">Para cuando las anteriores ya te salgan.</p>
        <ul className="menu">
          <li><button onClick={() => ir('aperturas')}><strong>Tres aperturas, por la idea</strong><span>Una para blancas y dos para negras.</span></button></li>
          <li><button onClick={() => ir('estilos')}><strong>Estilos de juego</strong><span>Qué son, con ejemplos.</span></button></li>
        </ul>
      </section>
    </main>
  )
}

const BRUSH: Record<string, string> = { g: 'green', r: 'red', b: 'blue' }
const forma = (m: string): DrawShape => ({ orig: m.slice(2, 4) as Square, dest: (m.slice(4, 6) || undefined) as Square | undefined, brush: BRUSH[m[0]] })
const RITMO = 750

/** Las posiciones de cada paso, ya calculadas: la de arranque y una por cada jugada. */
function posiciones(l: Leccion) {
  let j = new Chess()
  return l.pasos.map((p) => {
    if (p.fen) j = new Chess(p.fen)
    const foto = (ultima?: [string, string]) => ({ fen: j.fen(), turno: j.turn(), jaque: j.isCheck(), ultima })
    const r = [foto()]
    for (const u of p.jugadas ?? []) { const m = j.move(deUci(u)); r.push(foto([m.from, m.to])) }
    return r
  })
}

export function PantallaLeccion({ id }: { id: string }) {
  const l = leccionDe(id)
  if (!l) return <main className="lista"><Barra titulo="Lección" volver={() => ir('lecciones')} /><p>No encontré esta lección.</p></main>
  return <Pasos l={l} />
}

function Pasos({ l }: { l: Leccion }) {
  const { cambiarProgreso, cambiarAjustes, cambiarPractica } = useDatos()
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  const [resp, setResp] = useState<{ bien: boolean; texto: string } | null>(null)
  const pos = useMemo(() => posiciones(l), [l])
  const termino = i >= l.pasos.length
  const k = Math.min(i, l.pasos.length - 1)
  const paso = l.pasos[k]
  const fotos = pos[k]

  // Las jugadas del paso se ven de a una, para poder seguirlas.
  useEffect(() => {
    if (termino || n >= fotos.length - 1) return
    const r = setTimeout(() => setN(n + 1), n === 0 ? RITMO * 0.6 : RITMO)
    return () => clearTimeout(r)
  }, [n, i, termino, fotos.length])
  useEffect(() => { if (termino) cambiarProgreso((p) => anotarLeccion(p, l.id)) }, [termino])

  const irA = (x: number) => {
    setI(x); setResp(null)
    setN(x < i && x < l.pasos.length ? pos[x].length - 1 : 0)
  }
  const q = termino ? undefined : paso.pregunta
  const quieta = n >= fotos.length - 1
  const falta = !!q && !resp
  const foto = fotos[Math.min(n, fotos.length - 1)]
  const formas = useMemo<DrawShape[]>(() => {
    if (!quieta) return []
    const m = (paso.marcas ?? []).map(forma)
    return resp && q?.tocar ? [...m, { orig: q.tocar[0] as Square, brush: 'green' }] : m
  }, [quieta, paso, resp, q])

  const practicar = () => {
    const p = l.practica
    if (p.tipo === 'situaciones') return ir(`situaciones/${p.de}${p.temas ? `/${p.temas.join('+')}` : ''}`)
    if (p.tipo === 'guiada') { cambiarAjustes({ ultimoModo: 'guiada' }); return ir('nueva') }
    cambiarPractica(partidaNueva({ modo: 'practica', yo: p.yo, nivel: p.nivel, fen: p.fen, practica: { id: `l-${l.id}`, titulo: l.titulo, consigna: p.consigna, objetivo: p.objetivo, vuelta: 'lecciones' } }))
    ir('practica')
  }
  const siguiente = LECCIONES[LECCIONES.indexOf(l) + 1]

  return (
    <Escena titulo={l.titulo} volver={() => ir('lecciones')} avance={[i, l.pasos.length + 1]}
      tablero={<Tablero fen={foto.fen} abajo={l.abajo} turno={foto.turno} jaque={foto.jaque} ultima={foto.ultima} formas={formas}
        alTocar={falta && q.tocar && quieta ? (s) => setResp(q.tocar!.includes(s) ? { bien: true, texto: q.bien } : { bien: false, texto: q.mal }) : undefined}
        etiqueta={`Ejemplo de la lección: ${l.titulo}`} />}
      pie={termino
        ? <><button className="boton" onClick={() => irA(0)}>Verla de nuevo</button><button className="boton principal" onClick={practicar}>Practicar</button></>
        : <><button className="boton" disabled={i === 0} onClick={() => irA(i - 1)}>Atrás</button>
          {falta
            ? <button className="boton" disabled={!quieta} onClick={() => setResp({ bien: false, texto: q.mal })}>No sé, mostrame</button>
            : <button className="boton principal" onClick={() => irA(i + 1)}>Seguir</button>}</>}>
      {termino ? (
        <>
          <p className="estado">Ahora usala</p>
          <p>{l.practica.consigna}</p>
          {siguiente && <button className="enlace" onClick={() => reemplazar(`leccion/${siguiente.id}`)}>Pasar a la siguiente: {siguiente.titulo.toLowerCase()}</button>}
        </>
      ) : (
        <>
          {i === 0 && <p className="paso">{l.idea}</p>}
          <p className="texto-leccion">{paso.texto}</p>
          {falta && q.tocar && <p className="tenue">Tocá el tablero para contestar.</p>}
          {falta && q.opciones && <div className="respuestas">{q.opciones.map((o) => <button key={o.texto} className="respuesta" onClick={() => setResp({ bien: o.bien, texto: o.bien ? q.bien : q.mal })}><strong>{o.texto}</strong></button>)}</div>}
          {resp && <div className="pregunta" aria-live="polite"><p className={`veredicto ${resp.bien ? 'bien' : 'casi'}`}>{resp.bien ? 'Bien' : 'Casi'}</p><p>{resp.texto}</p></div>}
        </>
      )}
    </Escena>
  )
}
