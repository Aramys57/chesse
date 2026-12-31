import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { armar, type Color } from '../ajedrez/reglas.ts'
import { Ajuste, Bajar, Marca, Tilde } from '../componentes/Iconos.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { leerPartidas, type Partida } from '../datos/almacen.ts'
import { estaInstalada, useInstalar } from '../instalar.ts'
import { NIVELES } from '../motor/niveles.ts'
import { ir } from '../rutas.ts'

export const resultadoCorto = (p: Partida) =>
  !p.final ? 'En curso' : p.final.ganador === null ? 'Tablas' : p.final.ganador === p.yo ? 'Ganaste' : 'Perdiste'

const esCelu = matchMedia('(pointer: coarse)').matches
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
export const jugadasDe = (n: number) => {
  const j = Math.ceil(n / 2)
  return `${j} ${j === 1 ? 'jugada' : 'jugadas'}`
}

export function Inicio({ partida }: { partida: Partida | null }) {
  const [anteriores, setAnteriores] = useState<Partida[]>([])
  const [todas, setTodas] = useState(false)
  const [sinRed, setSinRed] = useState(false)
  const instalar = useInstalar()
  const { offlineReady: [reciente], needRefresh: [hayNueva], updateServiceWorker } = useRegisterSW()
  const enCurso = partida && !partida.final ? partida : null

  useEffect(() => {
    leerPartidas().then(setAnteriores, () => setAnteriores([]))
    void navigator.serviceWorker?.getRegistration().then((r) => setSinRed(Boolean(r?.active)))
  }, [])

  const juego = enCurso && armar(enCurso.jugadas)
  const visibles = todas ? anteriores : anteriores.slice(0, 4)

  return (
    <main className="inicio">
      <header className="portada">
        <Marca />
        <div>
          <h1>Chesse</h1>
          <p>Para aprender a pensar la partida.</p>
        </div>
        <button className="icono" onClick={() => ir('ajustes')} aria-label="Ajustes"><Ajuste /></button>
      </header>

      {hayNueva && (
        <section className="aviso">
          <p>Hay una versión nueva. Tu partida no se pierde.</p>
          <button className="boton" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
        </section>
      )}

      {enCurso && juego && (
        <button className="seguir" onClick={() => ir('partida')}>
          <Tablero soloMirar fen={juego.fen()} abajo={enCurso.yo} turno={juego.turn() as Color} coordenadas={false} etiqueta="Tu partida en curso" />
          <span className="seguir-texto">
            <strong>Seguir la partida</strong>
            <span>Contra {NIVELES[enCurso.nivel - 1].nombre}, nivel {enCurso.nivel}</span>
            <span>{enCurso.jugadas.length ? `Van ${jugadasDe(enCurso.jugadas.length)}` : 'Recién empieza'}</span>
          </span>
        </button>
      )}

      <button className={`boton grande ${enCurso ? '' : 'principal'}`} onClick={() => ir('nueva')}>
        {enCurso ? 'Empezar otra partida' : 'Jugar'}
      </button>

      {anteriores.length > 0 && (
        <section>
          <h2>Tus partidas</h2>
          <ul className="partidas">
            {visibles.map((p) => (
              <li key={p.id}>
                <button onClick={() => ir(`repaso/${p.id}`)}>
                  <strong className={`r-${resultadoCorto(p).toLowerCase()}`}>{resultadoCorto(p)}</strong>
                  <span>contra {NIVELES[p.nivel - 1].nombre}, nivel {p.nivel}</span>
                  <span className="tenue">{fecha(p.fin!)}, {jugadasDe(p.jugadas.length)}</span>
                </button>
              </li>
            ))}
          </ul>
          {!todas && anteriores.length > visibles.length && (
            <button className="enlace" onClick={() => setTodas(true)}>Ver las {anteriores.length} partidas</button>
          )}
        </section>
      )}

      {!estaInstalada() && (instalar || sinRed || reciente) && (
        <section className="instalar">
          <h2>Instalala en este equipo</h2>
          <p>Queda con su ícono, como cualquier app, y funciona sin internet.</p>
          {instalar
            ? <button className="boton" onClick={instalar}><Bajar /> Instalar</button>
            : <p className="tenue">{esCelu
              ? 'Abrí el menú de Chrome (los tres puntitos) y tocá «Agregar a la pantalla principal».'
              : 'Buscá el ícono de instalar en la barra de direcciones, a la derecha. Si no aparece, está en el menú de Chrome o Edge.'}</p>}
        </section>
      )}

      <footer className="pie">
        {(sinRed || reciente) && <p className="listo"><Tilde /> Lista para usar sin internet</p>}
        <button className="enlace" onClick={() => ir('acerca')}>Licencias y código</button>
      </footer>
    </main>
  )
}
