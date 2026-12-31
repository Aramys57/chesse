import { useState } from 'react'
import type { Color } from '../ajedrez/reglas.ts'
import { Barra } from '../componentes/Escena.tsx'
import { Pieza } from '../componentes/Piezas.tsx'
import { partidaNueva } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { motorPartidaNueva } from '../motor/motor.ts'
import { NIVELES } from '../motor/niveles.ts'
import { ir, reemplazar } from '../rutas.ts'

const MODOS = [
  { id: 'guiada', nombre: 'Partida guiada', detalle: 'Te hago las preguntas de la rutina en los momentos que importan.' },
  { id: 'red', nombre: 'Partida con red', detalle: 'Jugás normal. Solo te freno si estás por cometer un error grave.' },
  { id: 'libre', nombre: 'Partida libre', detalle: 'Sin ayuda y sin deshacer, como en una partida de verdad.' },
] as const
const COLORES = [
  { id: 'w', nombre: 'Blancas', detalle: 'Empezás vos' },
  { id: 'b', nombre: 'Negras', detalle: 'Empieza el rival' },
  { id: 'azar', nombre: 'Al azar', detalle: 'Sale sorteado' },
] as const

export function Nueva() {
  const { ajustes, cambiarAjustes, partida, cambiarPartida } = useDatos()
  const [modo, setModo] = useState(ajustes.ultimoModo)
  const [nivel, setNivel] = useState(ajustes.ultimoNivel)
  const [color, setColor] = useState(ajustes.ultimoColor)

  const jugar = () => {
    const yo: Color = color === 'azar' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    cambiarAjustes({ ultimoNivel: nivel, ultimoColor: color, ultimoModo: modo })
    motorPartidaNueva()
    cambiarPartida(partidaNueva({ modo, yo, nivel }))
    reemplazar('partida')
  }

  return (
    <main className="nueva">
      <Barra titulo="Jugar" volver={() => ir('')} />

      <fieldset>
        <legend>¿Cuánta ayuda querés?</legend>
        <div className="modos">
          {MODOS.map((m) => (
            <label key={m.id} className="opcion">
              <input type="radio" name="modo" checked={modo === m.id} onChange={() => setModo(m.id)} />
              <strong>{m.nombre}</strong>
              <span className="tenue">{m.detalle}</span>
            </label>
          ))}
        </div>
        <p className="tenue nota">No hay reloj en ninguna. Al final, todas tienen devolución.</p>
      </fieldset>

      <fieldset>
        <legend>¿Con qué piezas?</legend>
        <div className="colores">
          {COLORES.map((c) => (
            <label key={c.id} className="opcion">
              <input type="radio" name="color" checked={color === c.id} onChange={() => setColor(c.id)} />
              <span className="dibujo">
                {c.id === 'azar' ? <><Pieza tipo="k" color="w" /><Pieza tipo="k" color="b" /></> : <Pieza tipo="k" color={c.id} />}
              </span>
              <strong>{c.nombre}</strong>
              <span className="tenue">{c.detalle}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>¿Contra quién?</legend>
        <div className="niveles">
          {NIVELES.map((n) => (
            <label key={n.id} className="opcion">
              <input type="radio" name="nivel" checked={nivel === n.id} onChange={() => setNivel(n.id)} />
              <span className="numero">{n.id}</span>
              <span>
                <strong>{n.nombre}</strong>
                <span className="tenue">{n.descripcion}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="tenue nota">Un error claro es una jugada que cuesta dos peones o más. Los números salen de hacer jugar a los niveles entre ellos.</p>
      </fieldset>

      <div className="accion-fija">
        {partida && !partida.final && <p className="tenue">Se borra la partida que tenías sin terminar.</p>}
        <button className="boton grande principal" onClick={jugar}>Empezar</button>
      </div>
    </main>
  )
}
