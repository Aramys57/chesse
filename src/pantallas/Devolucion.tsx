import type { DrawShape } from '@lichess-org/chessground/draw'
import { useEffect, useMemo, useRef, useState } from 'react'
import { minus } from '../ajedrez/frases.ts'
import { armar, destinos, esCoronacion } from '../ajedrez/reglas.ts'
import { enPalabras } from '../ajedrez/textos.ts'
import { Cancelada, type Capitulo, type Devolucion, hacerDevolucion, type Momento } from '../analisis/devolucion.ts'
import { leerTurno, probar, type Turno } from '../analisis/turno.ts'
import { Dialogo } from '../componentes/Dialogo.tsx'
import { Barra, Escena } from '../componentes/Escena.tsx'
import { Secuencia } from '../componentes/Secuencia.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { guardarPartida, leerPartida, type Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { anotarErrores, anotarSuelto } from '../datos/progreso.ts'
import { circulo, flecha } from '../guia/preguntas.ts'
import { RUTINA } from '../guia/rutina.ts'
import { evaluar } from '../motor/motor.ts'
import { ir } from '../rutas.ts'

const SITUACION: Record<number, string> = { 1: 'rival', 2: 'jugada', 3: 'plan', 4: 'segura' }

export function PantallaDevolucion({ id }: { id: string }) {
  const { partida: enCurso, cambiarPartida, cambiarProgreso } = useDatos()
  const [partida, setPartida] = useState<Partida | null | undefined>(undefined)
  const [avance, setAvance] = useState(0)
  const [falla, setFalla] = useState(false)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    const hacer = async () => {
      const p = await leerPartida(id).catch(() => null)
      if (!vigente) return
      setPartida(p)
      // La partida ya está guardada: se saca de «en curso» para que el inicio quede limpio.
      if (enCurso?.id === id && enCurso.final) cambiarPartida(null)
      if (!p?.final || p.devolucion) return
      const devolucion = await hacerDevolucion(evaluar, { jugadas: p.jugadas, yo: p.yo, final: p.final, fen: p.fen, nivel: p.nivel }, (x) => vigente && setAvance(x), () => vigente)
      const lista = { ...p, devolucion }
      if (!vigente) return
      setPartida(lista)
      cambiarProgreso((g) => anotarErrores(g, p.id, devolucion.momentos.map((m) => ({ tipo: m.falla.tipo, paso: m.falla.paso }))))
      await guardarPartida(lista).catch(() => undefined)
    }
    hacer().catch((e) => { if (vigente && !(e instanceof Cancelada)) setFalla(true) })
    return () => { vigente = false }
  }, [id, intento])

  const volver = () => ir('')
  if (partida === undefined) return null
  if (!partida?.final) return <main className="lista"><Barra titulo="Devolución" volver={volver} /><p>No encontré esta partida en este equipo.</p></main>
  if (!partida.devolucion) return (
    <main className="lista">
      <Barra titulo="Devolución" volver={volver} />
      {falla ? (
        <>
          <p>El motor de ajedrez no contestó y no pude terminar de mirar la partida.</p>
          <button className="boton principal" onClick={() => { setFalla(false); setAvance(0); setIntento((n) => n + 1) }}>Reintentar</button>
        </>
      ) : (
        <div className="leyendo">
          <p className="estado" role="status">Estoy mirando tu partida, jugada por jugada.</p>
          <progress value={avance} max={1} aria-label="Avance" />
          <p className="tenue">En el celu puede tardar un poco. No cierres esta pantalla.</p>
        </div>
      )}
    </main>
  )
  return <Historia partida={partida} d={partida.devolucion} />
}

type Lamina = { tipo: 'capitulo'; c: Capitulo } | { tipo: 'momento'; m: Momento; n: number } | { tipo: 'cierre' }

function Historia({ partida, d }: { partida: Partida; d: Devolucion }) {
  const [i, setI] = useState(0)
  const laminas = useMemo<Lamina[]>(() => {
    const fin = d.capitulos.findIndex((c) => c.titulo === 'Cómo terminó')
    const antes = fin < 0 ? d.capitulos : d.capitulos.slice(0, fin), despues = fin < 0 ? [] : d.capitulos.slice(fin)
    return [
      ...antes.map((c) => ({ tipo: 'capitulo' as const, c })),
      ...d.momentos.map((m, n) => ({ tipo: 'momento' as const, m, n })),
      ...despues.map((c) => ({ tipo: 'capitulo' as const, c })),
      { tipo: 'cierre' },
    ]
  }, [d])
  const l = laminas[i]
  const comun = { avance: [i, laminas.length] as [number, number], volver: () => ir(''), atras: i > 0 ? () => setI(i - 1) : undefined, seguir: () => setI(i + 1) }
  if (l.tipo === 'momento') return <VerMomento key={i} partida={partida} m={l.m} n={l.n} total={d.momentos.length} {...comun} />
  if (l.tipo === 'capitulo') return <VerCapitulo key={i} partida={partida} c={l.c} {...comun} />
  return <Cierre partida={partida} d={d} {...comun} />
}

interface Comun { avance: [number, number]; volver: () => void; atras?: () => void; seguir: () => void }

function VerCapitulo({ partida, c, avance, volver, atras, seguir }: Comun & { partida: Partida; c: Capitulo }) {
  const j = useMemo(() => armar(partida.jugadas.slice(0, c.hasta), partida.fen), [partida, c])
  const u = partida.jugadas[c.hasta - 1]
  return (
    <Escena titulo="La historia de tu partida" volver={volver} avance={avance}
      tablero={<Tablero soloMirar fen={j.fen()} abajo={partida.yo} turno={j.turn()} jaque={j.isCheck()} ultima={u ? [u.slice(0, 2), u.slice(2, 4)] : undefined} etiqueta={c.titulo} />}
      pie={<><button className="boton" disabled={!atras} onClick={atras}>Atrás</button><button className="boton principal" onClick={seguir}>Seguir</button></>}>
      <h2>{c.titulo}</h2>
      {c.texto.map((t) => <p key={t}>{t}</p>)}
    </Escena>
  )
}

function VerMomento({ partida, m, n, total, avance, volver, atras, seguir }: Comun & { partida: Partida; m: Momento; n: number; total: number }) {
  const { cambiarProgreso } = useDatos()
  const { yo } = partida
  const previas = useMemo(() => partida.jugadas.slice(0, m.i), [partida, m])
  const juego = useMemo(() => armar(previas, partida.fen), [previas, partida])
  const dests = useMemo(() => destinos(juego), [juego])
  const hecha = useMemo(() => armar([...previas, m.uci], partida.fen).history({ verbose: true }).at(-1)!, [previas, m, partida])
  const buena = useMemo(() => armar([...previas, m.mejor], partida.fen).history({ verbose: true }).at(-1)!, [previas, m, partida])
  const lectura = useRef<Promise<Turno | null> | null>(null)
  useEffect(() => { lectura.current = leerTurno(evaluar, previas, partida.fen, { profundidad: 12, variantes: 4, tope: 1500 }).catch(() => null) }, [previas, partida])

  const [jugada, setJugada] = useState<string | null>(null)
  const [mirando, setMirando] = useState(false)
  const [pista, setPista] = useState(false)
  const [mal, setMal] = useState<{ texto: string; linea: string[] } | null>(null)
  const [fin, setFin] = useState<{ solo: boolean; texto: string } | null>(null)
  const [intentos, setIntentos] = useState(0)
  const [ver, setVer] = useState<{ titulo: string; fen: string; linea: string[] } | null>(null)
  const [tic, setTic] = useState(0)

  const alMover = async (desde: string, hasta: string) => {
    const uci = desde + hasta + (esCoronacion(juego, desde, hasta) ? 'q' : '')
    setJugada(uci)
    if (uci === m.uci) return setMal({ texto: 'Esa es la que jugaste en la partida. Buscá otra.', linea: [] })
    const listo = (texto: string) => {
      if (intentos === 0 && !pista && m.falla.paso) cambiarProgreso((p) => anotarSuelto(p, m.falla.paso!, true))
      setFin({ solo: true, texto })
    }
    if (uci === m.mejor) return listo(m.idea ?? sinIdea)
    setMirando(true)
    const t = (await lectura.current) ?? null
    const p = t && (await probar(evaluar, t, previas, uci, partida.fen, { profundidad: 12, tope: 1500 }).catch(() => null))
    setMirando(false)
    setIntentos((x) => x + 1)
    if (p && p.perdida <= 60) return listo(`También sirve. ${m.idea ? `La más fuerte era ${minus(enPalabras(buena))}: ${minus(m.idea)}` : `El motor elegía ${minus(enPalabras(buena))}, pero la diferencia es chica.`}`)
    setMal({ texto: p?.falla?.texto ?? 'Es parecida a la que jugaste. Hay una mejor.', linea: p?.falla?.linea ?? [] })
  }
  const otraVez = () => { setJugada(null); setMal(null); setTic((x) => x + 1) }
  const mostrar = () => { setJugada(m.mejor); setMal(null); setFin({ solo: false, texto: m.idea ?? sinIdea }) }

  const mostrado = useMemo(() => (jugada && !fin ? armar([...previas, jugada], partida.fen) : juego), [jugada, fin, previas, juego, partida])
  const formas = useMemo<DrawShape[]>(() => {
    if (fin) return [flecha(m.uci, 'red'), flecha(m.mejor, 'green'), ...(jugada && jugada !== m.mejor ? [flecha(jugada, 'blue')] : [])]
    if (mal) return mal.linea[0] ? [flecha(mal.linea[0], 'red')] : []
    return jugada ? [] : [flecha(m.uci, 'yellow')]
  }, [fin, mal, jugada, m])
  const paso = m.falla.paso
  // En estas, lo que falló y lo que había para ganar son lo mismo: se dice una sola vez.
  const mismo = m.falla.tipo === 'oportunidad' || m.falla.tipo === 'matePerdido'
  const sinIdea = paso ? 'Es la que elige el motor: evita el problema.' : 'Es la que elige el motor. No tengo una explicación corta y segura, así que mejor miralo en el tablero.'

  return (
    <Escena titulo={`Momento clave ${n + 1} de ${total}`} volver={volver} avance={avance}
      tablero={<Tablero fen={mostrado.fen()} abajo={yo} turno={mostrado.turn()} jaque={mostrado.isCheck()} destinos={jugada || fin ? undefined : dests} alMover={(a, b) => void alMover(a, b)} formas={formas} tic={tic} etiqueta={`Jugada ${m.numero} de tu partida`} />}
      pie={fin
        ? <><button className="boton" disabled={!atras} onClick={atras}>Atrás</button><button className="boton principal" onClick={seguir}>Seguir</button></>
        : mal ? <><button className="boton" onClick={mostrar}>Ver la respuesta</button><button className="boton principal" onClick={otraVez}>Probar otra</button></>
          : <><button className="boton" onClick={mostrar} disabled={mirando}>Ver la respuesta</button>{paso && <button className="boton" disabled={pista || mirando} onClick={() => setPista(true)}>Una pista</button>}</>}>
      {!fin && !mal && (
        <>
          <p className="estado" role="status">{mirando ? 'A ver qué pasa con esa jugada…' : `En la jugada ${m.numero} jugaste ${minus(enPalabras(hecha))} (la flecha amarilla). ¿Qué habría sido mejor?`}</p>
          {!mirando && <p className="tenue">Hacé la jugada en el tablero. Puede haber más de una buena.</p>}
          {pista && paso && <div className="pista"><p className="paso">Paso {paso} de la rutina</p><p><strong>{RUTINA[paso].titulo}</strong> {RUTINA[paso].que}</p></div>}
        </>
      )}
      {mal && <div className="pregunta" aria-live="polite"><p className="veredicto casi">Miralo de nuevo</p><p>{mal.texto}</p>
        {mal.linea.length > 0 && jugada && <button className="enlace chico" onClick={() => setVer({ titulo: 'Lo que viene después', fen: mostrado.fen(), linea: mal.linea })}>Ver lo que viene, jugada por jugada</button>}</div>}
      {fin && (
        <div className="pregunta" aria-live="polite">
          <p className="veredicto bien">{fin.solo ? 'Bien, la encontraste' : `Era ${minus(enPalabras(buena))}`}</p>
          <p>{fin.texto}</p>
          <p className="paso">{paso ? `Lo que faltó en la partida: paso ${paso}, ${RUTINA[paso].corto.toLowerCase()}` : 'Qué pasó en la partida'}</p>
          {!(mismo && m.idea) && <p>{m.falla.texto}</p>}
          <div className="enlaces">
            {m.falla.linea.length > 0 && <button className="enlace chico" onClick={() => setVer({ titulo: 'Después de tu jugada', fen: hecha.after, linea: m.falla.linea })}>Ver qué podía pasar</button>}
            <button className="enlace chico" onClick={() => setVer({ titulo: 'Con la jugada mejor', fen: m.fen, linea: m.lineaMejor })}>Ver la mejor</button>
          </div>
        </div>
      )}
      {ver && <Dialogo titulo={ver.titulo} alCerrar={() => setVer(null)}><Secuencia fen={ver.fen} linea={ver.linea} abajo={yo} /></Dialogo>}
    </Escena>
  )
}

function Cierre({ partida, d, avance, volver, atras }: Comun & { partida: Partida; d: Devolucion }) {
  const i = d.bien?.i ?? partida.jugadas.length - 1
  const j = useMemo(() => armar(partida.jugadas.slice(0, i + 1), partida.fen), [partida, i])
  const u = partida.jugadas[i]
  const formas = useMemo<DrawShape[]>(() => (d.bien?.i != null ? [circulo(u.slice(2, 4) as never, 'green')] : []), [d, u])
  const p = d.practicar.paso
  const practica = p ? `situaciones/${SITUACION[p]}` : d.practicar.titulo.startsWith('Cerrar') ? 'situaciones/ventaja' : null
  return (
    <Escena titulo="Para llevarte" volver={volver} avance={avance}
      tablero={<Tablero soloMirar fen={j.fen()} abajo={partida.yo} turno={j.turn()} jaque={j.isCheck()} ultima={[u.slice(0, 2), u.slice(2, 4)]} formas={formas} etiqueta="Algo que hiciste bien" />}
      pie={<>{practica ? <button className="boton" onClick={() => ir(practica)}>Practicar esto</button> : <button className="boton" onClick={atras}>Atrás</button>}<button className="boton principal" onClick={() => ir('nueva')}>Jugar otra</button></>}>
      {d.bien && <><h2>Algo que hiciste bien</h2><p>{d.bien.texto}</p></>}
      <div className="para-practicar">
        <h2>Una sola cosa para la próxima</h2>
        <p><strong>{p ? `Paso ${p}. ` : ''}{d.practicar.titulo}</strong></p>
        <p>{d.practicar.texto}</p>
      </div>
      <button className="enlace" onClick={() => ir(`repaso/${partida.id}`)}>Recorrer la partida completa</button>
    </Escena>
  )
}
