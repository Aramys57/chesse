import type { Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { queHagoHoy } from '../guia/hoy.ts'
import { ir } from '../rutas.ts'

/** «¿Qué hago hoy?»: una sola sugerencia, con el motivo. */
export function Hoy({ partidas }: { partidas: Partida[] }) {
  const { progreso, cambiarAjustes } = useDatos()
  const s = queHagoHoy(progreso, partidas)
  return (
    <section className="hoy">
      <h2>¿Qué hago hoy?</h2>
      <p className="hoy-titulo">{s.titulo}</p>
      <p>{s.motivo}</p>
      <button className="boton principal" onClick={() => { if (s.ruta === 'nueva') cambiarAjustes({ ultimoModo: 'guiada' }); ir(s.ruta) }}>{s.boton}</button>
    </section>
  )
}
