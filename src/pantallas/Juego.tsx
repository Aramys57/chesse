import type { PieceSymbol, Square } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { minus } from '../ajedrez/frases.ts'
import { armar, type Color, destinos, esCoronacion, finalDe, material, otro } from '../ajedrez/reglas.ts'
import { enPalabras, textoFinal } from '../ajedrez/textos.ts'
import { pistaDe } from '../analisis/fallas.ts'
import { ETAPA, etapaDe } from '../analisis/mirar.ts'
import type { Opcion } from '../analisis/planes.ts'
import { GRAVE, leerTurno, probar, type Prueba, type Turno } from '../analisis/turno.ts'
import { Bando } from '../componentes/Bando.tsx'
import { Dialogo } from '../componentes/Dialogo.tsx'
import { ElegirPlan, Hilo } from '../componentes/Hilo.tsx'
import { Adelante, Ajuste, Atras, Bandera, Foco, Girar, Lista, Volver } from '../componentes/Iconos.tsx'
import { Jugadas } from '../componentes/Jugadas.tsx'
import { Pieza } from '../componentes/Piezas.tsx'
import { type Contestada, Preguntar } from '../componentes/Preguntar.tsx'
import { Secuencia } from '../componentes/Secuencia.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { guardarPartida, type Partida } from '../datos/almacen.ts'
import { useDatos } from '../datos/contexto.tsx'
import { anotar, anotarPractica, marcarVisto } from '../datos/progreso.ts'
import { pistasDe } from '../guia/pistas.ts'
import { circulo, flecha, type PlanElegido, type Pregunta, queSePregunta, type Respuesta } from '../guia/preguntas.ts'
import { evaluar } from '../motor/motor.ts'
import { elegir, NIVELES } from '../motor/niveles.ts'
import { ir, reemplazar } from '../rutas.ts'
import { Controles } from './Ajustes.tsx'

interface Props { partida: Partida; cambiar: (p: Partida | null) => void }

type Ventana = 'jugadas' | 'abandonar' | 'ajustes' | 'valores' | 'plan' | 'secuencia' | null

const CORONAR: [PieceSymbol, string][] = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Caballo']]
/** La respuesta nunca es instantánea: así se llega a ver qué jugó. */
const PAUSA_MINIMA = 700
const NOMBRE_MODO = { libre: 'Partida libre', guiada: 'Partida guiada', red: 'Partida con red', practica: 'Práctica' }

/** Una jugada que la app frenó antes de hacerla. */
interface Freno { uci: string; prueba: Prueba; mostrado: boolean; contestada: Contestada | null }

export function Juego({ partida, cambiar }: Props) {
  const { ajustes, cambiarAjustes, progreso, cambiarProgreso } = useDatos()
  const { jugadas, yo, final, modo, fen: fenInicial, practica } = partida
  const base = NIVELES[partida.nivel - 1]
  // En las prácticas no se equivoca a propósito: si no, no se practica de verdad.
  const nivel = useMemo(() => (modo === 'practica' ? { ...base, descuido: 0, leToca: 9999, noVeMate: 0 } : base), [modo, base])
  const conAyuda = modo === 'guiada' || modo === 'red'
  const terminada = !!final || partida.logrado !== undefined
  const plan = partida.plan ?? null

  const [vista, setVista] = useState<number | null>(null)
  const [abajo, setAbajo] = useState<Color>(yo)
  const [porConfirmar, setPorConfirmar] = useState<string | null>(null)
  const [coronando, setCoronando] = useState<{ desde: string; hasta: string } | null>(null)
  const [ventana, setVentana] = useState<Ventana>(null)
  const [falla, setFalla] = useState(false)
  const [sinGuardar, setSinGuardar] = useState(false)
  const [tic, setTic] = useState(0)

  const [turno, setTurno] = useState<{ n: number; t: Turno } | null>(null)
  const lectura = useRef<{ n: number; promesa: Promise<Turno | null> } | null>(null)
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const [contestada, setContestada] = useState<Contestada | null>(null)
  const [revisando, setRevisando] = useState<string | null>(null)
  const [freno, setFreno] = useState<Freno | null>(null)
  const [pistas, setPistas] = useState(0)
  const [pidiendo, setPidiendo] = useState(false)
  const [formasRespuesta, setFormasRespuesta] = useState<DrawShape[]>([])

  const juego = useMemo(() => armar(jugadas, fenInicial), [jugadas, fenInicial])
  const historial = useMemo(() => juego.history({ verbose: true }), [juego])
  const miTurno = juego.turn() === yo && !terminada
  const enVivo = vista === null || vista === jugadas.length
  const cuantas = enVivo ? jugadas.length : vista!
  const enElAire = porConfirmar ?? revisando ?? freno?.uci ?? null

  const mostrado = useMemo(() => {
    if (enElAire) return armar([...jugadas, enElAire], fenInicial)
    return enVivo ? juego : armar(jugadas.slice(0, cuantas), fenInicial)
  }, [enElAire, jugadas, juego, enVivo, cuantas, fenInicial])
  const ultima = enElAire ?? jugadas[cuantas - 1]
  const esperandoRespuesta = !!pregunta && !contestada
  const puedeMover = miTurno && enVivo && !enElAire && !esperandoRespuesta
  const dests = useMemo(() => (puedeMover ? destinos(juego) : undefined), [puedeMover, juego])
  const t = turno?.n === jugadas.length ? turno.t : null

  const refPartida = useRef(partida)
  useEffect(() => { refPartida.current = partida })
  const refProgreso = useRef(progreso)
  useEffect(() => { refProgreso.current = progreso })

  const agregar = useCallback((uci: string, descuido = false) => {
    const nuevas = [...jugadas, uci]
    const j = armar(nuevas, fenInicial)
    const fin = finalDe(j)
    const cierre: Partial<Partida> = fin ? { final: fin, fin: new Date().toISOString() } : {}
    if (practica) {
      const o = practica.objetivo
      const mias = nuevas.filter((_, i) => (i % 2 === 0) === (armar([], fenInicial).turn() === yo)).length
      if (fin) cierre.logrado = fin.ganador === yo || (o.tipo === 'aguantar' && fin.ganador === null)
      // Coronó y el rival no pudo comer la dama enseguida.
      else if (o.tipo === 'coronar' && j.turn() === yo && j.findPiece({ type: 'q', color: yo }).length > armar([], fenInicial).findPiece({ type: 'q', color: yo }).length) cierre.logrado = true
      else if (o.tipo === 'aguantar' && j.turn() === yo && mias >= (o.jugadas ?? 8)) {
        void evaluar({ fen: fenInicial, jugadas: nuevas, profundidad: 12, variantes: 1, tope: 1200 }).then(([c]) => {
          cambiar({ ...refPartida.current, logrado: c.valor >= (o.minimo ?? -300) })
        }, () => undefined)
      }
    }
    const nueva: Partida = {
      ...partida, ...cierre, jugadas: nuevas,
      descuidos: descuido ? [...partida.descuidos, jugadas.length] : partida.descuidos,
    }
    setVista(null); setPregunta(null); setContestada(null); setFreno(null); setRevisando(null); setPistas(0); setFormasRespuesta([])
    cambiar(nueva)
    if (fin && !practica) guardarPartida(nueva).catch(() => setSinGuardar(true))
  }, [partida, jugadas, cambiar, fenInicial, practica, yo])

  useEffect(() => {
    if (practica && partida.logrado !== undefined) cambiarProgreso((p) => anotarPractica(p, practica.id, partida.logrado!))
  }, [partida.logrado])

  // Le toca a la computadora.
  useEffect(() => {
    if (terminada || juego.turn() === yo || falla) return
    let vigente = true
    const desde = performance.now()
    const ultimo = partida.descuidos.at(-1)
    const desdeDescuido = ultimo === undefined ? Math.floor(jugadas.length / 2) : (jugadas.length - ultimo) / 2 - 1
    evaluar({ fen: fenInicial, jugadas, profundidad: nivel.profundidad, variantes: nivel.variantes, tope: 2500 })
      .then(async (lista) => {
        const e = elegir(juego, lista, nivel, desdeDescuido)
        await new Promise((ok) => setTimeout(ok, Math.max(0, PAUSA_MINIMA + Math.random() * 500 - (performance.now() - desde))))
        if (vigente) agregar(e.uci, e.descuido)
      })
      .catch(() => vigente && setFalla(true))
    return () => { vigente = false }
  }, [juego, terminada, yo, falla, nivel, agregar])

  // Me toca a mí: la app lee la posición en silencio. Si falla, se juega igual, sin ayuda.
  useEffect(() => {
    if (!conAyuda || !miTurno) return
    let vigente = true
    const n = jugadas.length
    const promesa = leerTurno(evaluar, jugadas, fenInicial).catch(() => null)
    lectura.current = { n, promesa }
    void promesa.then((leido) => {
      if (!vigente || !leido) return
      setTurno({ n, t: leido })
      if (modo !== 'guiada') return
      const p = refPartida.current
      const q = queSePregunta({ t: leido, progreso: refProgreso.current, plan: p.plan ?? null, jugadas: n, ultimaPregunta: p.preguntas?.at(-1)?.jugada ?? -1 })
      if (q && p.preguntas?.at(-1)?.jugada !== n) setPregunta(q)
    })
    return () => { vigente = false }
  }, [juego, miTurno, conAyuda, modo])

  const cambiarPlan = (o: { id: PlanElegido['id'] } | null) => {
    const nuevo = o && { id: o.id, desde: jugadas.length, etapa: etapaDe(juego) }
    cambiar({ ...refPartida.current, plan: nuevo, planes: nuevo ? [...(refPartida.current.planes ?? []), nuevo] : refPartida.current.planes })
  }

  const contestar = (bien: boolean, comentario: string, id?: string) => {
    if (!pregunta || contestada) return
    setContestada({ bien, comentario, id })
    setFormasRespuesta(pregunta.formas)
    cambiarProgreso((p) => anotar(p, pregunta.paso, bien))
    const registro = { ...refPartida.current, preguntas: [...(refPartida.current.preguntas ?? []), { paso: pregunta.paso, bien, jugada: jugadas.length }] }
    if (pregunta.clase === 'plan') {
      const o = { id: id as PlanElegido['id'], desde: jugadas.length, etapa: etapaDe(juego) }
      cambiar({ ...registro, plan: o, planes: [...(registro.planes ?? []), o] })
    } else if (pregunta.clase === 'sigue') {
      const vale = pregunta.opciones.find((x) => x.id === 'si')!.bien
      cambiar({ ...registro, plan: vale && id === 'si' ? { ...registro.plan!, etapa: etapaDe(juego) } : null })
    } else cambiar(registro)
  }
  const saltar = () => {
    cambiar({ ...refPartida.current, preguntas: [...(refPartida.current.preguntas ?? []), { paso: pregunta!.paso, bien: true, jugada: jugadas.length }] })
    if (pregunta!.clase === 'sigue') cambiarPlan(null)
    setPregunta(null)
  }

  /** Revisa la jugada antes de hacerla. Solo frena si es un error grave (o, en la guiada, un error claro). */
  const revisar = async (uci: string) => {
    const n = jugadas.length
    if (!conAyuda || lectura.current?.n !== n) return agregar(uci)
    setRevisando(uci)
    const leido = await lectura.current.promesa
    const prueba = leido && (await probar(evaluar, leido, jugadas, uci, fenInicial).catch(() => null))
    if (refPartida.current.jugadas.length !== n) return
    setRevisando(null)
    if (!leido || !prueba) return agregar(uci)
    const { perdida, falla: motivo } = prueba
    const ayuda4 = refProgreso.current.pasos[4].nivel
    const deOportunidad = motivo?.paso === 2
    const frena = !!motivo && (modo === 'red' ? perdida >= GRAVE && !deOportunidad : perdida >= 150 && ayuda4 > 0 && !(deOportunidad && pregunta))
    if (frena) return setFreno({ uci, prueba, mostrado: false, contestada: null })
    // Lo que hizo bien sin que nadie le preguntara también cuenta.
    if (!pregunta && perdida < 60) {
      if (leido.amenaza) cambiarProgreso((p) => anotar(p, 1, true, true))
      else if (leido.oportunidad) cambiarProgreso((p) => anotar(p, 2, true, true))
      else if (plan && jugadas.length % 6 < 2 && leido.planes.some((o) => o.id === plan.id && o.jugadas.includes(uci))) cambiarProgreso((p) => anotar(p, 3, true, true))
      else if (leido.mejores.length > 4 && jugadas.length % 8 < 2) cambiarProgreso((p) => anotar(p, 4, true, true))
    } else if (!pregunta && perdida >= GRAVE && motivo?.paso) cambiarProgreso((p) => anotar(p, motivo.paso!, false, true))
    agregar(uci)
  }

  const jugar = (uci: string) => (ajustes.confirmar ? setPorConfirmar(uci) : void revisar(uci))
  const alMover = (desde: string, hasta: string) =>
    esCoronacion(juego, desde, hasta) ? setCoronando({ desde, hasta }) : jugar(desde + hasta)
  const arrepentirse = () => {
    setPorConfirmar(null); setCoronando(null); setFreno(null)
    setTic((x) => x + 1)
  }

  const contestarFreno = (casilla: Square) => {
    if (!freno || freno.contestada) return
    const f = freno.prueba.falla!
    const bien = f.linea[0]?.slice(0, 2) === casilla
    if (f.paso) cambiarProgreso((p) => anotar(p, f.paso!, bien))
    setFreno({ ...freno, contestada: { bien, comentario: bien ? f.texto : `La que más complica es otra. ${f.texto}` } })
  }
  const jugarIgual = () => {
    const f = freno!
    if (modo === 'red' && f.prueba.falla?.paso) cambiarProgreso((p) => anotar(p, f.prueba.falla!.paso!, false, true))
    agregar(f.uci)
  }
  const cambiarJugada = () => {
    if (modo === 'red' && freno?.prueba.falla?.paso) cambiarProgreso((p) => anotar(p, freno.prueba.falla!.paso!, false))
    arrepentirse()
  }

  const pedirPista = async () => {
    if (!t) {
      setPidiendo(true)
      await lectura.current?.promesa
      setPidiendo(false)
    }
    setPistas((n) => Math.min(4, n + 1))
    if (pistas === 0) cambiar({ ...refPartida.current, pistas: (refPartida.current.pistas ?? 0) + 1 })
  }

  const abandonar = () => {
    const nueva: Partida = { ...partida, final: { motivo: 'abandono', ganador: otro(yo) }, fin: new Date().toISOString(), ...(practica && { logrado: false }) }
    setVentana(null); setPregunta(null); setFreno(null); setPistas(0)
    cambiar(nueva)
    if (!practica) guardarPartida(nueva).catch(() => setSinGuardar(true))
  }

  const ver = (n: number) => {
    setPorConfirmar(null)
    setVista(n >= jugadas.length ? null : Math.max(0, n))
  }

  const lista = useMemo(() => (t && pistas > 0 ? pistasDe(t, plan) : []), [t, pistas, plan])
  const pista = pistas > 0 && enVivo && !enElAire && miTurno ? lista[pistas - 1] : undefined

  const puntos = material(mostrado)
  const rival = otro(yo)
  const arriba = otro(abajo)
  const quien = modo === 'practica' ? 'La compu' : nivel.nombre
  const nombre = (c: Color) => (c === yo ? 'Vos' : quien)
  const pensando = !terminada && !miTurno && !falla
  const cierre = final && !practica && textoFinal(final, yo)
  const anterior = historial.at(-1)
  const etapa = useMemo(() => etapaDe(juego), [juego])
  const terminoNuevo = conAyuda && !terminada && !progreso.vistos.includes(`etapa-${etapa}`)

  const formas = useMemo<DrawShape[]>(() => {
    if (!enVivo) return []
    if (freno?.contestada || freno?.mostrado) {
      const l = freno.prueba.falla!.linea
      return l[0] ? [flecha(l[0], 'red'), ...(freno.prueba.falla!.pierde ? [circulo(freno.prueba.falla!.pierde, 'red')] : [])] : []
    }
    if (enElAire) return []
    if (pista) return pista.formas
    return contestada ? formasRespuesta : []
  }, [enVivo, freno, enElAire, pista, contestada, formasRespuesta])

  let estado: string
  if (porConfirmar) estado = `${enPalabras(mostrado.history({ verbose: true }).at(-1)!)}. ¿La jugás?`
  else if (!enVivo) estado = cuantas === 0 ? 'Así empezó la partida.' : `Estás mirando la jugada ${Math.ceil(cuantas / 2)}.`
  else if (cierre) estado = cierre.titulo
  else if (practica && partida.logrado !== undefined) estado = partida.logrado ? 'Lo lograste' : 'Esta vez no salió'
  else if (falla) estado = 'El motor de ajedrez no contestó.'
  else if (pensando) estado = `${quien} está pensando.`
  else if (juego.isCheck()) estado = 'Estás en jaque: atacan a tu rey. Tenés que salvarlo ahora.'
  else estado = anterior ? `Jugó ${minus(enPalabras(anterior))}. Te toca.` : 'Te toca. Mové una pieza.'

  const preguntaFreno = freno && modo === 'guiada' && freno.prueba.falla!.paso !== 2 && freno.prueba.falla!.linea.length > 0
  const tocando = enVivo && (esperandoRespuesta && pregunta.tocar
    ? (s: string) => contestar(pregunta.tocar!.buenas.includes(s as Square), pregunta.tocar!.comentario(s as Square))
    : preguntaFreno && !freno.contestada ? (s: string) => { if (mostrado.get(s as Square)?.color === rival) contestarFreno(s as Square) } : undefined)

  const enPregunta = (!!pregunta || !!freno) && enVivo
  const salir = () => {
    if (practica) { const v = practica.vuelta; cambiar(null); ir(v); return }
    if (final) cambiar(null)
    ir('')
  }

  return (
    <main className={`juego ${conAyuda || practica ? 'con-hilo' : ''} ${enPregunta || pista ? 'atenta' : ''}`}>
      <header className="barra">
        <button className="icono" onClick={salir} aria-label={practica ? 'Salir de la práctica' : 'Volver al inicio'}><Volver /></button>
        <h1>{practica ? practica.titulo : modo === 'libre' ? `Nivel ${nivel.id}: ${nivel.nombre}` : NOMBRE_MODO[modo]}</h1>
        <button className="icono" onClick={() => setVentana('ajustes')} aria-label="Ajustes"><Ajuste /></button>
      </header>

      <div className="mesa">
        <Bando nombre={nombre(arriba)} color={arriba} material={puntos} pensando={pensando && arriba === rival} explicar={() => setVentana('valores')} />
        <Tablero
          fen={mostrado.fen()} abajo={abajo} turno={mostrado.turn()} jaque={mostrado.isCheck()}
          ultima={ultima ? [ultima.slice(0, 2), ultima.slice(2, 4)] : undefined}
          destinos={dests} verDestinos={ajustes.verDestinos} tic={tic} alMover={alMover}
          formas={formas} zona={pista?.zona} alTocar={tocando || undefined}
          etiqueta={`Tablero. ${estado}`}
        />
        <Bando nombre={nombre(abajo)} color={abajo} material={puntos} pensando={pensando && abajo === rival} explicar={() => setVentana('valores')} />
      </div>

      <div className="panel">
        {conAyuda && !terminada && <Hilo etapa={etapa} plan={plan} fen={juego.fen()} yo={yo} abrir={() => setVentana('plan')} />}
        {practica && !terminada && <p className="consigna">{practica.consigna}{practica.objetivo.tipo === 'aguantar' && ` Van ${historial.filter((m) => m.color === yo).length} de ${practica.objetivo.jugadas}.`}</p>}

        {terminoNuevo && !enPregunta && !pista && (
          <div className="nota-nueva">
            <p><strong>{ETAPA[etapa].nombre}.</strong> {ETAPA[etapa].que}</p>
            <button className="enlace chico" onClick={() => cambiarProgreso((p) => marcarVisto(p, `etapa-${etapa}`))}>Entendido</button>
          </div>
        )}

        {pregunta && enVivo && !freno ? (
          <Preguntar pregunta={pregunta} contestada={contestada} saltar={saltar} elegir={(r: Respuesta) => contestar(r.bien, r.comentario, r.id)}>
            {pregunta.clase === 'sigue' && !plan
              ? <button className="boton principal" onClick={() => { setPregunta(null); setContestada(null); setVentana('plan') }}>Elegir otro plan</button>
              : <p className="tenue">Ahora sí: hacé tu jugada.</p>}
          </Preguntar>
        ) : !freno && <p className="estado" role="status">{estado}</p>}

        {freno && enVivo && (
          <section className="pregunta" aria-live="polite">
            <p className="paso">{freno.prueba.falla!.paso ? `Paso ${freno.prueba.falla!.paso} de la rutina` : 'Un momento'}</p>
            {preguntaFreno && !freno.contestada
              ? <p className="estado">Antes de soltar la pieza: si jugás esto, ¿qué te puede responder? Tocá la pieza rival que más te complica.</p>
              : !freno.mostrado && !freno.contestada
                ? <p className="estado">Esperá. {pistaDe(freno.prueba.falla!)}</p>
                : <>
                  {freno.contestada && <p className={`veredicto ${freno.contestada.bien ? 'bien' : 'casi'}`}>{freno.contestada.bien ? 'Bien visto' : 'Miralo de nuevo'}</p>}
                  <p>{freno.contestada?.comentario ?? freno.prueba.falla!.texto}</p>
                </>}
            <div className="dos">
              <button className="boton" onClick={jugarIgual}>Jugarla igual</button>
              <button className="boton principal" onClick={cambiarJugada}>Cambiar la jugada</button>
            </div>
            {!freno.mostrado && !freno.contestada
              ? <button className="enlace chico" onClick={() => setFreno({ ...freno, mostrado: true })}>Mostrame qué pasa</button>
              : freno.prueba.falla!.linea.length > 1 && <button className="enlace chico" onClick={() => setVentana('secuencia')}>Ver lo que viene, jugada por jugada</button>}
          </section>
        )}

        {pista && !freno && (
          <section className="pista" aria-live="polite">
            <p className="paso">Pista {pistas} de 4: {pista.titulo.toLowerCase()}</p>
            <p>{pista.texto}</p>
            <div className="dos">
              <button className="boton" onClick={() => setPistas(0)}>Ya está</button>
              {pistas < 4 && <button className="boton principal" onClick={() => void pedirPista()}>Otra pista</button>}
            </div>
          </section>
        )}

        {porConfirmar && (
          <div className="dos">
            <button className="boton" onClick={arrepentirse}>No, la cambio</button>
            <button className="boton principal" onClick={() => { const u = porConfirmar; setPorConfirmar(null); void revisar(u) }}>Sí, jugarla</button>
          </div>
        )}
        {falla && <button className="boton principal" onClick={() => setFalla(false)}>Reintentar</button>}
        {!enVivo && <button className="boton" onClick={() => setVista(null)}>{terminada ? 'Ir al final' : 'Volver a la partida'}</button>}

        {cierre && enVivo && (
          <div className="cierre">
            <p>{cierre.porque}</p>
            {sinGuardar && <p className="error">No se pudo guardar esta partida en el equipo. Puede que falte espacio.</p>}
            {jugadas.length >= 8 && !sinGuardar && <button className="boton principal grande" onClick={() => reemplazar(`devolucion/${partida.id}`)}>Ver la devolución</button>}
            <div className="dos">
              <button className="boton" onClick={() => ver(0)}>Verla de nuevo</button>
              <button className="boton" onClick={() => { cambiar(null); reemplazar('nueva') }}>Jugar otra</button>
            </div>
          </div>
        )}
        {practica && partida.logrado !== undefined && enVivo && (
          <div className="cierre">
            <p>{textoPractica(partida)}</p>
            <div className="dos">
              <button className="boton" onClick={() => { setVista(null); cambiar({ ...partida, id: crypto.randomUUID(), jugadas: partida.jugadas.slice(0, 0), final: null, fin: undefined, logrado: undefined, descuidos: [] }) }}>Probar de nuevo</button>
              <button className="boton principal" onClick={salir}>Seguir</button>
            </div>
          </div>
        )}

        <div className="lista-lateral">
          <h2>Jugadas</h2>
          <Jugadas historial={historial} vista={cuantas} ver={ver} />
        </div>
      </div>

      <nav className="controles" aria-label="Controles de la partida">
        <button onClick={() => ver(cuantas - 1)} disabled={cuantas === 0 || !!enElAire}><Atras /><span>Anterior</span></button>
        <button onClick={() => ver(cuantas + 1)} disabled={enVivo}><Adelante /><span>Siguiente</span></button>
        {conAyuda && <button className="ayudame" onClick={() => void pedirPista()} disabled={!miTurno || !enVivo || !!enElAire || esperandoRespuesta || pistas > 0 || pidiendo}><Foco /><span>Ayudame a pensar</span></button>}
        <button className="solo-celu" onClick={() => setVentana('jugadas')}><Lista /><span>Jugadas</span></button>
        {!conAyuda && <button onClick={() => setAbajo(otro(abajo))}><Girar /><span>Girar</span></button>}
        <button onClick={() => setVentana('abandonar')} disabled={terminada}><Bandera /><span>{practica ? 'Dejarla' : 'Abandonar'}</span></button>
      </nav>

      {coronando && (
        <Dialogo titulo="Tu peón llegó al final" alCerrar={arrepentirse}>
          <p>Elegí en qué pieza se convierte. Casi siempre conviene la dama, que es la más fuerte.</p>
          <div className="coronar">
            {CORONAR.map(([p, texto]) => (
              <button key={p} onClick={() => { const c = coronando; setCoronando(null); jugar(c.desde + c.hasta + p) }}>
                <Pieza tipo={p} color={yo} /><span>{texto}</span>
              </button>
            ))}
          </div>
        </Dialogo>
      )}
      {ventana === 'plan' && <ElegirPlan etapa={etapa} plan={plan} planes={miTurno ? (t?.planes ?? []) : []} cargando={!miTurno || !t}
        elegir={(o: Opcion | null) => { cambiarPlan(o); setVentana(null) }} cerrar={() => setVentana(null)} />}
      {ventana === 'secuencia' && freno && (
        <Dialogo titulo="Lo que viene después" alCerrar={() => setVentana(null)}>
          <Secuencia fen={mostrado.fen()} linea={freno.prueba.falla!.linea} abajo={yo} />
        </Dialogo>
      )}
      {ventana === 'jugadas' && (
        <Dialogo titulo="Jugadas" alCerrar={() => setVentana(null)}>
          <p className="tenue">Tocá una para ver cómo estaba el tablero.</p>
          <Jugadas historial={historial} vista={cuantas} ver={(n) => { ver(n); setVentana(null) }} />
        </Dialogo>
      )}
      {ventana === 'valores' && <Dialogo titulo="Cuánto vale cada pieza" alCerrar={() => setVentana(null)}><Valores /></Dialogo>}
      {ventana === 'ajustes' && (
        <Dialogo titulo="Ajustes" alCerrar={() => setVentana(null)}>
          <Controles ajustes={ajustes} cambiar={cambiarAjustes} />
          {conAyuda && <button className="boton" onClick={() => { setAbajo(otro(abajo)); setVentana(null) }}><Girar /> Girar el tablero</button>}
        </Dialogo>
      )}
      {ventana === 'abandonar' && (
        <Dialogo titulo={practica ? '¿Dejás esta práctica?' : '¿Abandonás la partida?'} alCerrar={() => setVentana(null)}>
          <p>{practica ? 'La podés volver a intentar cuando quieras.' : <>Cuenta como derrota.{nivel.id <= 4 && ' Este rival también se equivoca, así que muchas veces conviene seguir.'}</>}</p>
          <div className="dos">
            <button className="boton" onClick={abandonar}>{practica ? 'Dejarla' : 'Abandonar'}</button>
            <button className="boton principal" onClick={() => setVentana(null)}>Seguir jugando</button>
          </div>
        </Dialogo>
      )}
    </main>
  )
}

function textoPractica(p: Partida): string {
  const { tipo } = p.practica!.objetivo
  if (p.logrado) return tipo === 'ganar' ? 'Diste jaque mate. Cerraste la partida.' : tipo === 'coronar' ? 'Tu peón se convirtió en dama y el rival no la pudo comer.' : p.final ? textoFinal(p.final, p.yo).porque : 'Aguantaste sin que la posición empeorara. Defenderse bien también es jugar bien.'
  if (p.final?.motivo === 'abandono') return 'No pasa nada. Probá de nuevo cuando quieras.'
  if (p.final) return `${textoFinal(p.final, p.yo).titulo}. ${textoFinal(p.final, p.yo).porque}`
  return 'Aguantaste las jugadas, pero la posición quedó peor que al empezar. Probá de nuevo mirando primero qué amenaza el rival.'
}

const TABLA: [PieceSymbol, string, string][] = [
  ['p', 'Peón', '1 punto'], ['n', 'Caballo', '3 puntos'], ['b', 'Alfil', '3 puntos'],
  ['r', 'Torre', '5 puntos'], ['q', 'Dama', '9 puntos'], ['k', 'Rey', 'Sin precio: si cae, se termina'],
]
export function Valores() {
  return (
    <>
      <p>Los puntos no deciden quién gana. Sirven para saber si un cambio de piezas te conviene.</p>
      <ul className="valores">
        {TABLA.map(([t, n, v]) => <li key={t}><Pieza tipo={t} color="w" /><strong>{n}</strong><span>{v}</span></li>)}
      </ul>
      <p className="tenue">Al lado de cada jugador ves las piezas que comió. El «+» dice por cuántos puntos va arriba.</p>
    </>
  )
}
