import { useState } from 'react'
import type { Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { motorPartidaNueva } from '../motor/motor.ts'
import { ir } from '../rutas.ts'
import { Dialogo } from './Dialogo.tsx'

/** Empieza una partida ya armada. Si hay otra sin terminar, primero pregunta. */
export function Empezar({ crear, texto, clase = 'boton principal grande' }: { crear: () => Partida; texto: string; clase?: string }) {
  const { partida, cambiarPartida } = useDatos()
  const [preguntar, setPreguntar] = useState(false)
  const dale = () => { motorPartidaNueva(); cambiarPartida(crear()); ir('partida') }
  return (
    <>
      <button className={clase} onClick={() => (partida && !partida.final && partida.jugadas.length > 1 ? setPreguntar(true) : dale())}>{texto}</button>
      {preguntar && (
        <Dialogo titulo="Tenés una partida sin terminar" alCerrar={() => setPreguntar(false)}>
          <p>Si empezás otra, esa se borra.</p>
          <div className="dos">
            <button className="boton" onClick={dale}>Empezar otra</button>
            <button className="boton principal" onClick={() => ir('partida')}>Seguir la mía</button>
          </div>
        </Dialogo>
      )}
    </>
  )
}
