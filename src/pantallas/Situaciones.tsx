import { Chess } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { useEffect, useMemo, useRef, useState } from 'react'
import { minus, plural } from '../ajedrez/frases.ts'
import { armar, deUci, destinos, esCoronacion, otro } from '../ajedrez/reglas.ts'
import { bando, enPalabras, PIEZA } from '../ajedrez/textos.ts'
import { contar, logro, presas } from '../analisis/logro.ts'
import { planDe, sacarFoto } from '../analisis/planes.ts'
import { leerTurno, probar, type Turno } from '../analisis/turno.ts'
import { Dialogo } from '../componentes/Dialogo.tsx'
import { Barra, Escena } from '../componentes/Escena.tsx'
import { Tilde } from '../componentes/Iconos.tsx'
import { Secuencia } from '../componentes/Secuencia.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { partidaNueva } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { anotarSituacion, anotarSuelto } from '../datos/progreso.ts'
import { leerSituaciones, type SitJuego, type SitJugada, type SitPlan, type SitRival, type SitSegura, type Situacion } from '../datos/situaciones.ts'
import { pistasDe } from '../guia/pistas.ts'
import { circulo, flecha } from '../guia/preguntas.ts'
import { armarTanda, esDeTanda, explicarSegura, type OpcionTanda, PASO_DE, preguntaRival } from '../guia/tanda.ts'
import { evaluar } from '../motor/motor.ts'
import { ir } from '../rutas.ts'

const TIPOS = [
  { id: 'jugada', nombre: '¿Qué jugás?', que: 'Elegí una jugada. A veces hay algo para ganar y a veces no.' },
  { id: 'rival', nombre: '¿Qué quiere hacer el rival?', que: 'Mirá la posición con los ojos de él.' },
  { id: 'segura', nombre: '¿Esta pieza está segura?', que: 'Contá quién la ataca y quién la defiende.' },
  { id: 'plan', nombre: '¿Qué plan elegís?', que: 'Posiciones tranquilas, sin nada urgente.' },
  { id: 'ventaja', nombre: 'Tenés ventaja: ganala', que: 'Jugás contra la compu hasta dar mate.' },
  { id: 'defensa', nombre: 'Estás peor: defendete', que: 'Aguantá seis jugadas sin que empeore.' },
] as const

const useSituaciones = () => {
  const [todas, setTodas] = useState<Situacion[] | null>(null)
  useEffect(() => { void leerSituaciones().then(setTodas) }, [])
  return todas
}

export function PantallaSituaciones() {
  const { progreso } = useDatos()
  const todas = useSituaciones()
  const cuenta = (tipo: string) => {
    const s = todas?.filter((x) => x.tipo === tipo) ?? []
    const juego = tipo === 'ventaja' || tipo === 'defensa'
    return `${s.filter((x) => (juego ? progreso.practicas[x.id]?.logrado : progreso.situaciones[x.id]?.bien)).length} de ${s.length}`
  }
  return (
    <main className="lista">
      <Barra titulo="Situaciones" volver={() => ir('')} />
      <p>Posiciones de partidas reales, para resolver pensando. No siempre hay una jugada ganadora, y no te aviso: en una partida nadie avisa.</p>
      <button className="boton principal grande" onClick={() => ir('situaciones/mezcla')}>Cinco mezcladas</button>
      <ul className="menu">
        {TIPOS.map((t) => (
          <li key={t.id}>
            <button onClick={() => ir(`situaciones/${t.id}`)}>
              <strong>{t.nombre}</strong>
              <span>{t.que}</span>
              {todas && <span className="cuenta">{cuenta(t.id)} bien</span>}
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}

export function Tanda({ de, temas }: { de: string; temas: string }) {
  const todas = useSituaciones()
  const { progreso, cambiarProgreso } = useDatos()
  const [vuelta, setVuelta] = useState(0)
  const [i, setI] = useState(0)
  const [salieron, setSalieron] = useState<boolean[]>([])
  // Se elige una vez por tanda: si no, cada respuesta la cambiaría.
  const tanda = useMemo(() => todas && armarTanda(todas, progreso, de, temas ? temas.split('+') : []), [todas, vuelta, de, temas])

  const tipo = TIPOS.find((t) => t.id === de)
  if (!todas || !tanda) return <main className="lista"><Barra titulo="Situaciones" volver={() => ir('situaciones')} /></main>
  if (de === 'ventaja' || de === 'defensa') return <ListaDeJuegos de={de} todas={todas.filter((s): s is SitJuego => s.tipo === de)} />

  const actual = tanda[i]
  if (!actual || !esDeTanda(actual)) {
    const bien = salieron.filter(Boolean).length
    return (
      <main className="lista">
        <Barra titulo="Tanda terminada" volver={() => ir('situaciones')} />
        <p className="gran-numero">{bien} de {tanda.length}</p>
        <p>{bien === tanda.length ? 'Todas a la primera. Buen ojo.' : bien >= 3 ? 'Así salieron a la primera. Las otras vuelven a aparecer más adelante.' : 'Estas eran difíciles. Vuelven a aparecer otro día, y esa es la manera de que queden.'}</p>
        <button className="boton principal grande" onClick={() => { setI(0); setSalieron([]); setVuelta((n) => n + 1) }}>Otra tanda</button>
        <div className="dos">
          <button className="boton" onClick={() => ir('situaciones')}>Ver los tipos</button>
          <button className="boton" onClick={() => ir('nueva')}>Jugar una partida</button>
        </div>
      </main>
    )
  }
  const terminar = (bien: boolean, contar = true) => {
    cambiarProgreso((p) => anotarSituacion(contar ? anotarSuelto(p, PASO_DE[actual.tipo], bien) : p, actual.id, bien))
    setSalieron((x) => [...x, bien])
  }
  const comun = { titulo: tipo && !temas ? tipo.nombre : TIPOS.find((t) => t.id === actual.tipo)!.nombre, avance: [i, tanda.length] as [number, number], terminar, seguir: () => setI(i + 1) }
  switch (actual.tipo) {
    case 'jugada': return <ResolverJugada key={actual.id} s={actual} {...comun} />
    case 'rival': return <ResolverRival key={actual.id} s={actual} {...comun} />
    case 'segura': return <ResolverSegura key={actual.id} s={actual} {...comun} />
    case 'plan': return <ResolverPlan key={actual.id} s={actual} {...comun} />
  }
}

interface Comun { titulo: string; avance: [number, number]; terminar: (bien: boolean, contar?: boolean) => void; seguir: () => void }
const previaDe = (s: Situacion): [string, string] | undefined => (s.previa ? [s.previa.slice(0, 2), s.previa.slice(2, 4)] : undefined)

function Resultado({ bien, children }: { bien: boolean; children: React.ReactNode }) {
  return <div className="pregunta" aria-live="polite"><p className={`veredicto ${bien ? 'bien' : 'casi'}`}>{bien ? 'Bien' : 'Miralo de nuevo'}</p>{children}</div>
}

function ResolverJugada({ s, titulo, avance, terminar, seguir }: Comun & { s: SitJugada }) {
  const juego = useMemo(() => new Chess(s.fen), [s])
  const yo = juego.turn()
  const dests = useMemo(() => destinos(juego), [juego])
  const [turno, setTurno] = useState<Turno | null>(null)
  const lectura = useRef<Promise<Turno | null> | null>(null)
  const [jugada, setJugada] = useState<string | null>(null)
  const [mirando, setMirando] = useState(false)
  const [res, setRes] = useState<{ bien: boolean; texto: string; linea: string[] } | null>(null)
  const [resuelta, setResuelta] = useState(false)
  const [anotada, setAnotada] = useState(false)
  const [pistas, setPistas] = useState(0)
  const [ver, setVer] = useState<{ fen: string; linea: string[] } | null>(null)
  const [tic, setTic] = useState(0)

  useEffect(() => {
    let vigente = true
    const p = leerTurno(evaluar, [], s.fen, { profundidad: 12, variantes: 5, tope: 2000 }).catch(() => null)
    lectura.current = p
    void p.then((t) => { if (vigente) setTurno(t) })
    return () => { vigente = false }
  }, [s])

  const l = useMemo(() => logro(s.fen, { uci: s.linea[0], linea: s.linea, mate: s.mate ?? null, valor: 0 }), [s])
  const anota = (bien: boolean) => { if (!anotada) { setAnotada(true); terminar(bien, pistas === 0 || !bien) } }

  const porQueBuena = (uci: string, t: Turno | null) => {
    const m = new Chess(s.fen).move(deUci(uci))
    if (new Chess(m.after).isCheckmate()) return 'Es jaque mate.'
    if (l && l.tipo !== 'gana') return uci === s.linea[0] ? contar(l, 'vos') : `También es buena. La que más ganaba era ${minus(enPalabras(new Chess(s.fen).move(deUci(s.linea[0]))))}.`
    if (s.tema === 'defender' && t?.amenaza) return `El rival amenazaba algo. ${contar(t.amenaza.logro, 'rival')} Tu jugada lo resuelve.`
    if (s.tema === 'tranquila') {
      const plan = t?.planes.find((p) => p.jugadas.includes(uci))
      return `Acá no había nada para ganar: lo bueno era no apurarse. ${plan ? `Además, tu jugada ayuda a un plan: ${minus(plan.titulo)}.` : 'Tu jugada mantiene todo en orden.'}`
    }
    return 'El motor la da por buena.'
  }

  const alMover = async (desde: string, hasta: string) => {
    const uci = desde + hasta + (esCoronacion(juego, desde, hasta) ? 'q' : '')
    setJugada(uci); setPistas((n) => n)
    if (s.buenas.includes(uci) || new Chess(new Chess(s.fen).move(deUci(uci)).after).isCheckmate()) {
      const t = s.tema === 'defender' || s.tema === 'tranquila' ? (turno ?? (await lectura.current)) : turno
      setRes({ bien: true, texto: porQueBuena(uci, t ?? null), linea: [] }); setResuelta(true)
      return anota(pistas === 0)
    }
    setMirando(true)
    const t = turno ?? (await lectura.current) ?? null
    const p = t && (await probar(evaluar, t, [], uci, s.fen, { profundidad: 12, tope: 2000 }).catch(() => null))
    setMirando(false)
    if (p && p.perdida <= 60) {
      setRes({ bien: true, texto: porQueBuena(uci, t), linea: [] }); setResuelta(true)
      return anota(pistas === 0)
    }
    anota(false)
    setRes({ bien: false, texto: p?.falla?.texto ?? 'Hay una mejor. Mirá otra vez jaques, capturas y amenazas.', linea: p?.falla?.linea ?? [] })
  }
  const otraVez = () => { setJugada(null); setRes(null); setTic((x) => x + 1) }
  const mostrarla = () => {
    anota(false)
    setJugada(s.linea[0]); setResuelta(true)
    setRes({ bien: true, texto: `${enPalabras(new Chess(s.fen).move(deUci(s.linea[0])))}. ${l && l.tipo !== 'gana' ? contar(l, 'vos') : porQueBuena(s.linea[0], turno)}`, linea: [] })
  }

  const mostrado = useMemo(() => (jugada ? armar([jugada], s.fen) : juego), [jugada, juego, s])
  const pista = pistas > 0 && turno && !res ? pistasDe(turno, null)[pistas - 1] : undefined
  const formas = useMemo<DrawShape[]>(() => (res && !res.bien && res.linea[0] ? [flecha(res.linea[0], 'red')] : []), [res])

  return (
    <Escena titulo={titulo} volver={() => ir('situaciones')} avance={avance}
      tablero={<Tablero fen={mostrado.fen()} abajo={yo} turno={mostrado.turn()} jaque={mostrado.isCheck()} ultima={jugada ? [jugada.slice(0, 2), jugada.slice(2, 4)] : previaDe(s)}
        destinos={jugada ? undefined : dests} alMover={(a, b) => void alMover(a, b)} formas={formas} zona={pista?.zona} tic={tic} etiqueta="Posición para resolver" />}
      pie={resuelta
        ? <><button className="boton" onClick={() => setVer({ fen: s.fen, linea: s.linea })}>Ver cómo sigue</button><button className="boton principal" onClick={seguir}>Siguiente</button></>
        : res ? <><button className="boton" onClick={mostrarla}>Ver la respuesta</button><button className="boton principal" onClick={otraVez}>Probar otra</button></>
          : <><button className="boton" onClick={mostrarla} disabled={mirando}>No la veo</button><button className="boton" disabled={!turno || pistas >= 3 || mirando} onClick={() => setPistas(pistas + 1)}>{pistas ? 'Otra pista' : 'Una pista'}</button></>}>
      {!res && <p className="estado" role="status">{mirando ? 'A ver qué pasa con esa jugada…' : `Jugás con ${bando(yo)}. Te toca: ¿qué jugás?`}</p>}
      {pista && <div className="pista" aria-live="polite"><p className="paso">{pista.titulo}</p><p>{pista.texto}</p></div>}
      {res && <Resultado bien={res.bien}><p>{res.texto}</p>
        {!res.bien && res.linea.length > 0 && <button className="enlace chico" onClick={() => setVer({ fen: mostrado.fen(), linea: res.linea })}>Ver lo que viene, jugada por jugada</button>}</Resultado>}
      {ver && <Dialogo titulo="Lo que viene después" alCerrar={() => setVer(null)}><Secuencia {...ver} abajo={yo} /></Dialogo>}
    </Escena>
  )
}

/** Opciones para elegir y, después, el porqué. */
function Opciones({ opciones, elegida, elegir }: { opciones: OpcionTanda[]; elegida: OpcionTanda | null; elegir: (o: OpcionTanda) => void }) {
  return (
    <div className="respuestas">
      {opciones.map((o) => (
        <button key={o.id} className={`respuesta ${elegida ? (o.bien ? 'era' : o === elegida ? 'no-era' : 'apagada') : ''}`} disabled={!!elegida} onClick={() => elegir(o)}><strong>{o.texto}</strong></button>
      ))}
    </div>
  )
}

function ResolverRival({ s, titulo, avance, terminar, seguir }: Comun & { s: SitRival }) {
  const q = useMemo(() => preguntaRival(s), [s])
  const yo = useMemo(() => new Chess(s.fen).turn(), [s])
  const [elegida, setElegida] = useState<OpcionTanda | null>(null)
  const [ver, setVer] = useState(false)
  const formas = useMemo<DrawShape[]>(() => (elegida && s.linea[0] ? [flecha(s.linea[0], 'red'), ...(q.logro ? presas(q.logro).map((x) => circulo(x, 'red')) : [])] : []), [elegida, s, q])
  return (
    <Escena titulo={titulo} volver={() => ir('situaciones')} avance={avance}
      tablero={<Tablero soloMirar fen={s.fen} abajo={yo} turno={yo} formas={formas} etiqueta="Posición para resolver" />}
      pie={elegida && <>{s.linea.length > 0 && <button className="boton" onClick={() => setVer(true)}>Verlo en el tablero</button>}<button className="boton principal" onClick={seguir}>Siguiente</button></>}>
      <p className="estado">Jugás con {bando(yo)}. Si no hicieras nada, ¿qué haría el rival?</p>
      <Opciones opciones={q.opciones} elegida={elegida} elegir={(o) => { setElegida(o); terminar(o.bien) }} />
      {elegida && <Resultado bien={elegida.bien}><p>{elegida.comentario}</p></Resultado>}
      {ver && <Dialogo titulo="Si no hicieras nada" alCerrar={() => setVer(false)}><Secuencia fen={q.desde} linea={s.linea} abajo={yo} /></Dialogo>}
    </Escena>
  )
}

function ResolverSegura({ s, titulo, avance, terminar, seguir }: Comun & { s: SitSegura }) {
  const juego = useMemo(() => new Chess(s.fen), [s])
  const yo = otro(juego.turn())
  const pieza = juego.get(s.casilla as never)!
  const [elegida, setElegida] = useState<OpcionTanda | null>(null)
  const [ver, setVer] = useState(false)
  const texto = useMemo(() => explicarSegura(s), [s])
  const formas = useMemo<DrawShape[]>(() => (elegida
    ? [...juego.attackers(s.casilla as never, juego.turn()).map((x) => flecha(x + s.casilla, 'red')), ...juego.attackers(s.casilla as never, yo).map((x) => flecha(x + s.casilla, 'green'))]
    : [circulo(s.casilla as never, 'blue')]), [elegida, juego, s, yo])
  const nombre = `${pieza.type === 'r' || pieza.type === 'q' ? 'la' : 'el'} ${PIEZA[pieza.type]} de ${s.casilla}`
  const opciones: OpcionTanda[] = [{ id: 'si', texto: 'Sí, está segura', bien: s.segura, comentario: texto }, { id: 'no', texto: 'No, la pierdo', bien: !s.segura, comentario: texto }]
    .map((o) => (pieza.type === 'r' || pieza.type === 'q' ? o : { ...o, texto: o.texto.replace('segura', 'seguro').replace('la pierdo', 'lo pierdo') }))
  return (
    <Escena titulo={titulo} volver={() => ir('situaciones')} avance={avance}
      tablero={<Tablero soloMirar fen={s.fen} abajo={yo} turno={juego.turn()} ultima={previaDe(s)} formas={formas} etiqueta="Posición para resolver" />}
      pie={elegida && <>{s.linea.length > 0 && <button className="boton" onClick={() => setVer(true)}>Verlo en el tablero</button>}<button className="boton principal" onClick={seguir}>Siguiente</button></>}>
      <p className="estado">Jugás con {bando(yo)} y le toca al rival. ¿Está {pieza.type === 'r' || pieza.type === 'q' ? 'segura' : 'seguro'} {nombre}?</p>
      <Opciones opciones={opciones} elegida={elegida} elegir={(o) => { setElegida(o); terminar(o.bien) }} />
      {elegida && <Resultado bien={elegida.bien}><p>{texto}</p><p className="tenue">En rojo, quién ataca esa casilla. En verde, quién la defiende.</p></Resultado>}
      {ver && <Dialogo titulo={`Si comen en ${s.casilla}`} alCerrar={() => setVer(false)}><Secuencia fen={s.fen} linea={s.linea} abajo={yo} /></Dialogo>}
    </Escena>
  )
}

function ResolverPlan({ s, titulo, avance, terminar, seguir }: Comun & { s: SitPlan }) {
  const juego = useMemo(() => new Chess(s.fen), [s])
  const yo = juego.turn()
  const foto = useMemo(() => sacarFoto(juego, yo), [juego, yo])
  const opciones = useMemo(() => s.opciones.map((o) => {
    const p = planDe(o.id)
    const m = new Chess(s.fen).move(deUci(o.linea[0]))
    return {
      id: o.id, texto: p.titulo(foto), bien: o.bien, linea: o.linea,
      comentario: o.bien ? `${p.razon(foto)} Una jugada que ayuda: ${minus(enPalabras(m))}.` : `${p.razon(foto)} Es una buena idea en general, pero acá las jugadas para seguirla te cuestan caro ahora.`,
    }
  }), [s, foto])
  const [elegida, setElegida] = useState<OpcionTanda | null>(null)
  const [ver, setVer] = useState(false)
  const cual = opciones.find((o) => o.id === elegida?.id)
  const buena = opciones.find((o) => o.bien)!
  const formas = useMemo<DrawShape[]>(() => (cual ? [flecha(cual.linea[0], cual.bien ? 'green' : 'red')] : []), [cual])
  return (
    <Escena titulo={titulo} volver={() => ir('situaciones')} avance={avance}
      tablero={<Tablero soloMirar fen={s.fen} abajo={yo} turno={yo} formas={formas} etiqueta="Posición para resolver" />}
      pie={elegida && <><button className="boton" onClick={() => setVer(true)}>Verlo en el tablero</button><button className="boton principal" onClick={seguir}>Siguiente</button></>}>
      <p className="estado">Jugás con {bando(yo)}. No hay nada urgente. ¿Qué plan elegís?</p>
      <Opciones opciones={opciones} elegida={elegida} elegir={(o) => { setElegida(o); terminar(o.bien) }} />
      {elegida && <Resultado bien={elegida.bien}><p>{elegida.comentario}</p>{!elegida.bien && <p>Servía este: {minus(buena.texto)}. {buena.comentario}</p>}</Resultado>}
      {ver && cual && <Dialogo titulo={cual.texto} alCerrar={() => setVer(false)}><Secuencia fen={s.fen} linea={cual.linea} abajo={yo} /></Dialogo>}
    </Escena>
  )
}

function ListaDeJuegos({ de, todas }: { de: 'ventaja' | 'defensa'; todas: SitJuego[] }) {
  const { progreso, cambiarPractica } = useDatos()
  const orden = useMemo(() => [...todas].sort((a, b) => a.dif - b.dif), [todas])
  const jugar = (s: SitJuego) => {
    cambiarPractica(partidaNueva({
      modo: 'practica', yo: s.yo, nivel: s.nivel, fen: s.fen,
      practica: { id: s.id, titulo: de === 'ventaja' ? 'Ganá la partida' : 'Defendete', objetivo: s.objetivo, vuelta: `situaciones/${de}`, consigna: de === 'ventaja' ? `${s.titulo}. Dale jaque mate.` : `Estás peor. Aguantá ${plural(s.objetivo.jugadas!, 'jugada', 'jugadas')} sin que la posición empeore.` },
    }))
    ir('practica')
  }
  const sigue = orden.find((s) => !progreso.practicas[s.id]?.logrado) ?? orden[0]
  return (
    <main className="lista">
      <Barra titulo={de === 'ventaja' ? 'Tenés ventaja: ganala' : 'Estás peor: defendete'} volver={() => ir('situaciones')} />
      <p>{de === 'ventaja' ? 'Tenés más piezas. Cambiá las que quedan, cuidá tu rey y llevá un peón a dama. Cuidado con dejar al rival sin jugadas: eso es empate.' : 'El rival está mejor y amenaza algo. Primero mirá qué quiere hacer. Aguantar también es jugar bien.'}</p>
      <button className="boton principal grande" onClick={() => jugar(sigue)}>Jugar la que sigue</button>
      <ul className="grilla">
        {orden.map((s, i) => {
          const hecha = progreso.practicas[s.id]
          return (
            <li key={s.id}>
              <button onClick={() => jugar(s)} aria-label={`Posición ${i + 1}${hecha?.logrado ? ', lograda' : ''}`}>
                <Tablero soloMirar fen={s.fen} abajo={s.yo} turno={s.yo} coordenadas={false} etiqueta="" />
                <span>{i + 1}. {{ 1: 'Fácil', 2: 'Media', 3: 'Difícil' }[s.dif]} {hecha?.logrado && <Tilde />}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
