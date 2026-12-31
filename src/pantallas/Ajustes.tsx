import { type ReactNode, useState } from 'react'
import { Dialogo } from '../componentes/Dialogo.tsx'
import { Barra } from '../componentes/Escena.tsx'
import { PasarDatos } from '../componentes/PasarDatos.tsx'
import { type Ajustes, borrarTodo } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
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

export function PantallaAjustes() {
  const { ajustes, cambiarAjustes } = useDatos()
  const [borrar, setBorrar] = useState(false)
  return (
    <main className="ajustes">
      <Barra titulo="Ajustes" volver={() => ir('')} />
      <Controles ajustes={ajustes} cambiar={cambiarAjustes} />
      <PasarDatos />
      <section className="pasar">
        <h2>Empezar de cero</h2>
        <p>Borra tus partidas y tu progreso de este equipo. Los ajustes quedan.</p>
        <button className="boton" onClick={() => setBorrar(true)}>Borrar mis datos</button>
      </section>
      {borrar && (
        <Dialogo titulo="¿Borrar tus datos?" alCerrar={() => setBorrar(false)}>
          <p>Se borran todas las partidas y todo el progreso de este equipo. No se puede deshacer. Si los querés conservar, primero guardá un archivo.</p>
          <div className="dos">
            <button className="boton peligro" onClick={() => void borrarTodo().then(() => { ir(''); location.reload() })}>Borrar todo</button>
            <button className="boton principal" onClick={() => setBorrar(false)}>No, dejarlos</button>
          </div>
        </Dialogo>
      )}
    </main>
  )
}
