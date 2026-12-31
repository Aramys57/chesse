import { Chess } from 'chess.js'
import { ETAPA, type Etapa } from '../analisis/mirar.ts'
import { type Opcion, planDe, sacarFoto } from '../analisis/planes.ts'
import type { Color } from '../ajedrez/reglas.ts'
import type { PlanElegido } from '../guia/preguntas.ts'
import { Dialogo } from './Dialogo.tsx'

export const tituloPlan = (p: PlanElegido, fen: string, yo: Color) => planDe(p.id).titulo(sacarFoto(new Chess(fen), yo))

/** El cartelito que se ve siempre: en qué etapa están y cuál es el plan. */
export function Hilo({ etapa, plan, fen, yo, abrir }: { etapa: Etapa; plan: PlanElegido | null; fen: string; yo: Color; abrir: () => void }) {
  return (
    <button className="hilo" onClick={abrir} aria-label={`${ETAPA[etapa].nombre}. Plan: ${plan ? tituloPlan(plan, fen, yo) : 'sin elegir'}. Cambiar el plan`}>
      <span className="hilo-etapa">{ETAPA[etapa].nombre}</span>
      <span className="hilo-plan">{plan ? tituloPlan(plan, fen, yo) : 'Sin plan. Tocá para elegir'}</span>
    </button>
  )
}

export function ElegirPlan({ etapa, plan, planes, cargando, elegir, cerrar }: { etapa: Etapa; plan: PlanElegido | null; planes: Opcion[]; cargando: boolean; elegir: (o: Opcion | null) => void; cerrar: () => void }) {
  return (
    <Dialogo titulo="El hilo de la partida" alCerrar={cerrar}>
      <p><strong>{ETAPA[etapa].nombre}.</strong> {ETAPA[etapa].que}</p>
      {planes.length > 0 ? (
        <>
          <p>Estos planes tienen sentido en esta posición. Elegí el que quieras seguir.</p>
          <div className="respuestas">
            {planes.slice(0, 4).map((p) => (
              <button key={p.id} className="respuesta" aria-pressed={plan?.id === p.id} onClick={() => elegir(p)}>
                <strong>{p.titulo}</strong><span>{p.razon}</span>
              </button>
            ))}
          </div>
          {plan && <button className="boton" onClick={() => elegir(null)}>Seguir sin plan</button>}
        </>
      ) : <p>{cargando ? 'Podés elegir el plan cuando te toque jugar.' : 'Ahora no hay un plan claro. Primero mirá jaques, capturas y amenazas.'}</p>}
    </Dialogo>
  )
}
