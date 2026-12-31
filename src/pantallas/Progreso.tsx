import { useEffect, useState } from 'react'
import { plural } from '../ajedrez/frases.ts'
import { FALLAS } from '../analisis/fallas.ts'
import { Barra } from '../componentes/Escena.tsx'
import { Hoy } from '../componentes/Hoy.tsx'
import { PasarDatos } from '../componentes/PasarDatos.tsx'
import { LECCIONES } from '../contenido/lecciones.ts'
import { leerPartidas, type Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { AYUDA, ayudaGeneral, estadoDe, type EstadoPaso, type NivelAyuda, ponerAyuda } from '../datos/progreso.ts'
import { repetidos } from '../guia/hoy.ts'
import { PASOS, RUTINA } from '../guia/rutina.ts'
import { ir } from '../rutas.ts'

const ESTADO: Record<EstadoPaso, string> = { sinDatos: 'Todavía no tengo datos suficientes', solo: 'Ya lo hacés solo', enCamino: 'Vas en camino', cuesta: 'Te está costando' }

export function PantallaProgreso() {
  const { progreso, cambiarProgreso } = useDatos()
  const [partidas, setPartidas] = useState<Partida[] | null>(null)
  const cargar = () => void leerPartidas().then(setPartidas, () => setPartidas([]))
  useEffect(cargar, [])
  const errores = repetidos(progreso)
  const conDevolucion = partidas?.filter((p) => p.devolucion).length ?? 0
  const bien = Object.values(progreso.situaciones).filter((s) => s.bien).length + Object.values(progreso.practicas).filter((s) => s.logrado).length
  const ayuda = ayudaGeneral(progreso)

  return (
    <main className="lista">
      <Barra titulo="Mi progreso" volver={() => ir('')} />
      {partidas && <Hoy partidas={partidas} />}

      <section>
        <h2>Los errores que más se repiten</h2>
        {errores.length ? (
          <ol className="errores">
            {errores.slice(0, 3).map((e) => (
              <li key={e.tipo}>
                <strong>{FALLAS[e.tipo].corto}</strong>
                <span className="tenue">En {e.partidas} de tus últimas {plural(e.de, 'partida', 'partidas')} con errores.</span>
                <span>{FALLAS[e.tipo].consejo}</span>
              </li>
            ))}
          </ol>
        ) : <p>{conDevolucion ? 'En las devoluciones que viste no hay errores que se repitan.' : 'Todavía no hay datos. Jugá una partida y mirá su devolución: de ahí sale esto.'}</p>}
      </section>

      <section>
        <h2>Los pasos de la rutina</h2>
        <ul className="pasos">
          {PASOS.map((n) => {
            const e = estadoDe(progreso.pasos[n])
            return (
              <li key={n} className={`e-${e.estado}`}>
                <span className="numero">{n}</span>
                <span>
                  <strong>{RUTINA[n].titulo}</strong>
                  <span className="como">{ESTADO[e.estado]}</span>
                  <span className="tenue">{e.estado === 'sinDatos' ? `${e.total} de 5 respuestas para empezar a decirte algo.` : `${e.bien} bien de las últimas ${e.total}.`}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <fieldset>
        <legend>Cuánto te pregunto en la partida guiada</legend>
        <div className="tira cuatro">
          {([3, 2, 1, 0] as NivelAyuda[]).map((n) => (
            <label key={n} className="opcion">
              <input type="radio" name="ayuda" checked={ayuda === n} onChange={() => cambiarProgreso((p) => ponerAyuda(p, n))} />
              <span>{AYUDA[n].nombre}</span>
            </label>
          ))}
        </div>
        <p className="tenue nota">{AYUDA[ayuda].que} Baja sola a medida que contestás bien, y sube si te cuesta.</p>
      </fieldset>

      <section>
        <h2>Lo que llevás hecho</h2>
        <ul className="hecho">
          <li><strong>{partidas?.length ?? 0}</strong> {partidas?.length === 1 ? 'partida terminada' : 'partidas terminadas'}</li>
          <li><strong>{Object.keys(progreso.lecciones).length}</strong> de {LECCIONES.length} lecciones</li>
          <li><strong>{bien}</strong> {bien === 1 ? 'situación resuelta' : 'situaciones resueltas'}</li>
        </ul>
      </section>
      <PasarDatos alTraer={cargar} />
    </main>
  )
}
