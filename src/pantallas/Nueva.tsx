import { useState } from 'react'
import type { Color } from '../ajedrez/reglas.ts'
import { Volver } from '../componentes/Iconos.tsx'
import { Pieza } from '../componentes/Piezas.tsx'
import type { Ajustes, Partida } from '../datos/almacen.ts'
import { motorPartidaNueva } from '../motor/motor.ts'
import { NIVELES } from '../motor/niveles.ts'
import { ir, reemplazar } from '../rutas.ts'

interface Props {
  ajustes: Ajustes
  cambiarAjustes: (c: Partial<Ajustes>) => void
  enCurso: Partida | null
  empezar: (p: Partida) => void
}

const COLORES = [
  { id: 'w', nombre: 'Blancas', detalle: 'Empezás vos' },
  { id: 'b', nombre: 'Negras', detalle: 'Empieza el rival' },
  { id: 'azar', nombre: 'Al azar', detalle: 'Sale sorteado' },
] as const

export function Nueva({ ajustes, cambiarAjustes, enCurso, empezar }: Props) {
  const [nivel, setNivel] = useState(ajustes.ultimoNivel)
  const [color, setColor] = useState(ajustes.ultimoColor)

  const jugar = () => {
    const yo: Color = color === 'azar' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    cambiarAjustes({ ultimoNivel: nivel, ultimoColor: color })
    motorPartidaNueva()
    empezar({ id: crypto.randomUUID(), version: 1, modo: 'libre', yo, nivel, inicio: new Date().toISOString(), jugadas: [], final: null, descuidos: [] })
    reemplazar('partida')
  }

  return (
    <main className="nueva">
      <header className="barra">
        <button className="icono" onClick={() => ir('')} aria-label="Volver al inicio"><Volver /></button>
        <h1>Partida libre</h1>
      </header>
      <p className="bajada">Jugás sin ayuda y sin deshacer, como en una partida de verdad. No hay reloj: pensá tranquilo.</p>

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
        {enCurso && !enCurso.final && <p className="tenue">Se borra la partida que tenías sin terminar.</p>}
        <button className="boton grande principal" onClick={jugar}>Empezar</button>
      </div>
    </main>
  )
}
