import type { ReactNode } from 'react'
import { Volver } from '../componentes/Iconos.tsx'
import type { Ajustes } from '../datos/almacen.ts'
import { ir } from '../rutas.ts'

interface Props { ajustes: Ajustes; cambiar: (c: Partial<Ajustes>) => void }

function Grupo<T extends string>({ titulo, nombre, valor, opciones, elegir }: {
  titulo: string; nombre: string; valor: T; opciones: { id: T; texto: string; muestra?: ReactNode }[]; elegir: (v: T) => void
}) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="tira">
        {opciones.map((o) => (
          <label key={o.id} className="opcion">
            <input type="radio" name={nombre} checked={valor === o.id} onChange={() => elegir(o.id)} />
            {o.muestra}
            <span>{o.texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Llave({ texto, detalle, valor, cambiar }: { texto: string; detalle: string; valor: boolean; cambiar: (v: boolean) => void }) {
  return (
    <label className="llave">
      <span><strong>{texto}</strong><span className="tenue">{detalle}</span></span>
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => cambiar(e.target.checked)} />
    </label>
  )
}

/** Los mismos controles sirven en la pantalla de ajustes y dentro de la partida. */
export function Controles({ ajustes, cambiar }: Props) {
  return (
    <>
      <Llave texto="Confirmar cada jugada" detalle="Antes de jugar te pregunta si estás seguro. Sirve si tocás sin querer." valor={ajustes.confirmar} cambiar={(confirmar) => cambiar({ confirmar })} />
      <Llave texto="Marcar adónde puede ir cada pieza" detalle="Muestra un punto en cada casilla permitida." valor={ajustes.verDestinos} cambiar={(verDestinos) => cambiar({ verDestinos })} />
      <Grupo titulo="Color del tablero" nombre="tablero" valor={ajustes.tablero} elegir={(tablero) => cambiar({ tablero })}
        opciones={(['pano', 'madera', 'azul'] as const).map((id) => ({ id, texto: { pano: 'Paño', madera: 'Madera', azul: 'Azul' }[id], muestra: <span className="muestra" data-tablero={id} /> }))} />
      <Grupo titulo="Aspecto" nombre="tema" valor={ajustes.tema} elegir={(tema) => cambiar({ tema })}
        opciones={[{ id: 'auto', texto: 'Como el equipo' }, { id: 'claro', texto: 'Claro' }, { id: 'oscuro', texto: 'Oscuro' }]} />
    </>
  )
}

export function PantallaAjustes(p: Props) {
  return (
    <main className="ajustes">
      <header className="barra">
        <button className="icono" onClick={() => ir('')} aria-label="Volver al inicio"><Volver /></button>
        <h1>Ajustes</h1>
      </header>
      <Controles {...p} />
    </main>
  )
}
