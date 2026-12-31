import type { ReactNode } from 'react'
import { RUTINA } from '../guia/rutina.ts'
import type { Pregunta, Respuesta } from '../guia/preguntas.ts'

export interface Contestada { bien: boolean; comentario: string; id?: string }

interface Props {
  pregunta: Pregunta
  contestada: Contestada | null
  elegir: (r: Respuesta) => void
  saltar?: () => void
  /** Botones de abajo, cuando ya contestó. */
  children?: ReactNode
}

/** Una pregunta de la rutina: arriba qué paso es, después las opciones, y al contestar, el porqué. */
export function Preguntar({ pregunta, contestada, elegir, saltar, children }: Props) {
  return (
    <section className="pregunta" aria-live="polite">
      <p className="paso">Paso {pregunta.paso} de la rutina: {RUTINA[pregunta.paso].corto.toLowerCase()}</p>
      {!contestada && (
        <>
          <p className="estado">{pregunta.texto}</p>
          <div className="respuestas">
            {pregunta.opciones.map((o) => (
              <button key={o.id} className="respuesta" onClick={() => elegir(o)}>
                <strong>{o.texto}</strong>
                {o.detalle && <span>{o.detalle}</span>}
              </button>
            ))}
          </div>
          {saltar && <button className="enlace chico" onClick={saltar}>Saltar esta pregunta</button>}
        </>
      )}
      {contestada && (
        <>
          <p className={`veredicto ${contestada.bien ? 'bien' : 'casi'}`}>{contestada.bien ? (pregunta.clase === 'plan' ? 'Ese es tu plan' : 'Bien') : 'Miralo de nuevo'}</p>
          <p>{contestada.comentario}</p>
          {children}
        </>
      )}
    </section>
  )
}
