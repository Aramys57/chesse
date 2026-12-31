import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { armar } from '../ajedrez/reglas.ts'
import { Barra } from '../componentes/Escena.tsx'
import { Empezar } from '../componentes/Empezar.tsx'
import { Adelante, Atras } from '../componentes/Iconos.tsx'
import { Secuencia } from '../componentes/Secuencia.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { type Apertura, aperturaDe, APERTURAS, ESTILOS } from '../contenido/aperturas.ts'
import { partidaNueva } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { ir } from '../rutas.ts'

const INICIO = new Chess().fen()

export function PantallaAperturas() {
  return (
    <main className="lista">
      <Barra titulo="Aperturas y estilos" volver={() => ir('')} />
      <p>Pocas y explicadas por la idea. No hace falta memorizarlas: si entendés qué busca cada lado, las jugadas salen solas.</p>
      <ul className="menu">
        {APERTURAS.map((a) => (
          <li key={a.id}>
            <button onClick={() => ir(`apertura/${a.id}`)}>
              <strong>{a.nombre}</strong>
              <span>{a.cuando}</span>
            </button>
          </li>
        ))}
        <li><button onClick={() => ir('estilos')}><strong>Estilos de juego</strong><span>Táctico, posicional, agresivo y defensivo.</span></button></li>
      </ul>
    </main>
  )
}

export function PantallaApertura({ id }: { id: string }) {
  const a = aperturaDe(id)
  if (!a) return <main className="lista"><Barra titulo="Apertura" volver={() => ir('aperturas')} /><p>No encontré esta apertura.</p></main>
  return <Detalle a={a} />
}

function Detalle({ a }: { a: Apertura }) {
  const { ajustes } = useDatos()
  // Las primeras jugadas ya vienen hechas; la primera que decide algo la hacés vos.
  const hechas = a.lado === 'w' ? 4 : 3
  return (
    <main className="lista">
      <Barra titulo={a.nombre} volver={() => ir('aperturas')} />
      <p>{a.idea}</p>
      <Recorrido a={a} />
      <section>
        <h2>Qué busca cada lado</h2>
        <dl className="lados">
          <div><dt>Vos</dt><dd>{a.busca.vos}</dd></div>
          <div><dt>El rival</dt><dd>{a.busca.rival}</dd></div>
        </dl>
      </section>
      <section>
        <h2>Qué plan sale de ahí</h2>
        <ul className="puntos">{a.plan.map((p) => <li key={p}>{p}</li>)}</ul>
      </section>
      <section className="ejemplo">
        <h2>Cuidado: {a.cuidado.titulo.toLowerCase()}</h2>
        <p>{a.cuidado.texto}</p>
        <Secuencia fen={INICIO} linea={a.cuidado.jugadas} abajo={a.lado} max={14} desde={a.cuidado.jugadas.length} />
      </section>
      <section>
        <h2>Si el rival juega otra cosa</h2>
        {a.desvios.map((d) => (
          <details key={d.titulo} className="desvio">
            <summary>{d.titulo}</summary>
            <p>{d.texto}</p>
            <Secuencia fen={INICIO} linea={d.jugadas} abajo={a.lado} max={14} desde={d.jugadas.length} />
          </details>
        ))}
      </section>
      <div className="accion-fija">
        <Empezar texto="Practicala en una partida guiada" crear={() => partidaNueva({ modo: 'guiada', yo: a.lado, nivel: ajustes.ultimoNivel, jugadas: a.linea.slice(0, hechas).map((x) => x.uci) })} />
      </div>
    </main>
  )
}

function Recorrido({ a }: { a: Apertura }) {
  const [n, setN] = useState(0)
  const j = useMemo(() => armar(a.linea.slice(0, n).map((x) => x.uci)), [a, n])
  const u = a.linea[n - 1]
  const quien = n % 2 === (a.lado === 'w' ? 1 : 0) ? 'Vos' : 'El rival'
  return (
    <div className="secuencia grande">
      <Tablero soloMirar fen={j.fen()} abajo={a.lado} turno={j.turn()} ultima={u && [u.uci.slice(0, 2), u.uci.slice(2, 4)]} etiqueta="La apertura, jugada por jugada" />
      <div className="secuencia-pie">
        <button className="icono" onClick={() => setN(n - 1)} disabled={n === 0} aria-label="Jugada anterior"><Atras /></button>
        <p role="status">{u ? <><strong>{quien}.</strong> {u.texto}</> : 'Tocá la flecha para ver las jugadas, cada una con su motivo.'}</p>
        <button className="icono" onClick={() => setN(n + 1)} disabled={n === a.linea.length} aria-label="Jugada siguiente"><Adelante /></button>
      </div>
    </div>
  )
}

export function PantallaEstilos() {
  return (
    <main className="lista">
      <Barra titulo="Estilos de juego" volver={() => ir('aperturas')} />
      <p><strong>Antes que nada:</strong> cuando uno empieza, importa mucho más no regalar piezas que tener un estilo. Esto es para que entiendas de qué se habla. Chesse no te va a poner una etiqueta.</p>
      {ESTILOS.map((e) => (
        <section key={e.id} className="ejemplo">
          <h2>{e.nombre}</h2>
          <p>{e.que}</p>
          <Secuencia fen={e.ejemplo.fen} linea={e.ejemplo.jugadas} abajo={e.ejemplo.abajo} desde={0} nombres={{ w: 'Blancas', b: 'Negras' }} />
          <p>{e.ejemplo.texto}</p>
          <p className="tenue">{e.cuando}</p>
        </section>
      ))}
      <section>
        <h2>Entonces, ¿cuál elijo?</h2>
        <p>Ninguno todavía. La posición manda: a veces pide atacar y a veces pide defender. Los que juegan bien saben hacer las cuatro cosas.</p>
      </section>
    </main>
  )
}
