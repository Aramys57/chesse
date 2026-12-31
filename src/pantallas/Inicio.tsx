import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { armar, type Color } from '../ajedrez/reglas.ts'
import { Hoy } from '../componentes/Hoy.tsx'
import { Ajuste, Bajar, Barras, Blanco, Camino, Libro, Marca, Tilde } from '../componentes/Iconos.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { leerPartidas, type Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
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

const MENU = [
  { ruta: 'situaciones', nombre: 'Situaciones', que: 'Posiciones para resolver pensando', Icono: Blanco },
  { ruta: 'lecciones', nombre: 'Lecciones', que: 'Una idea corta y a usarla', Icono: Libro },
  { ruta: 'aperturas', nombre: 'Aperturas y estilos', que: 'Cómo salir y qué busca cada lado', Icono: Camino },
  { ruta: 'progreso', nombre: 'Mi progreso', que: 'Qué te sale y qué te cuesta', Icono: Barras },
]

export function Inicio() {
  const { partida } = useDatos()
  const [anteriores, setAnteriores] = useState<Partida[] | null>(null)
  const [todas, setTodas] = useState(false)
  const [sinRed, setSinRed] = useState(false)
  const instalar = useInstalar()
  const { offlineReady: [reciente], needRefresh: [hayNueva], updateServiceWorker } = useRegisterSW()
  const enCurso = partida && !partida.final ? partida : null

  useEffect(() => {
    leerPartidas().then(setAnteriores, () => setAnteriores([]))
    void navigator.serviceWorker?.getRegistration().then((r) => setSinRed(Boolean(r?.active)))
  }, [])

  const juego = enCurso && armar(enCurso.jugadas, enCurso.fen)
  const visibles = todas ? (anteriores ?? []) : (anteriores ?? []).slice(0, 3)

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

      <div className="lado">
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

      {anteriores && <Hoy partidas={anteriores} />}

      </div>
      <div className="lado">
      <ul className="menu con-icono">
        {MENU.map(({ ruta, nombre, que, Icono }) => (
          <li key={ruta}><button onClick={() => ir(ruta)}><Icono /><strong>{nombre}</strong><span>{que}</span></button></li>
        ))}
      </ul>

      {anteriores && anteriores.length > 0 && (
        <section>
          <h2>Tus partidas</h2>
          <ul className="partidas">
            {visibles.map((p) => (
              <li key={p.id}>
                <button onClick={() => ir(`repaso/${p.id}`)}>
                  <strong className={`r-${resultadoCorto(p).toLowerCase()}`}>{resultadoCorto(p)}</strong>
                  <span>contra {NIVELES[p.nivel - 1].nombre}, nivel {p.nivel}</span>
                  <span className="tenue">{fecha(p.fin!)}, {jugadasDe(p.jugadas.length)}{p.devolucion ? '' : p.jugadas.length >= 8 ? '. Falta ver la devolución' : ''}</span>
                </button>
              </li>
            ))}
          </ul>
          {!todas && anteriores.length > visibles.length && (
            <button className="enlace" onClick={() => setTodas(true)}>Ver las {anteriores.length} partidas</button>
          )}
        </section>
      )}

      </div>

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
