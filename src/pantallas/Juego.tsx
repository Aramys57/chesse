import type { PieceSymbol } from 'chess.js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { armar, type Color, destinos, esCoronacion, finalDe, material, otro } from '../ajedrez/reglas.ts'
import { enPalabras, textoFinal } from '../ajedrez/textos.ts'
import { Bando } from '../componentes/Bando.tsx'
import { Dialogo } from '../componentes/Dialogo.tsx'
import { Adelante, Ajuste, Atras, Bandera, Girar, Lista, Volver } from '../componentes/Iconos.tsx'
import { Jugadas } from '../componentes/Jugadas.tsx'
import { Pieza } from '../componentes/Piezas.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { type Ajustes, guardarPartida, type Partida } from '../datos/almacen.ts'
import { evaluar } from '../motor/motor.ts'
import { elegir, NIVELES } from '../motor/niveles.ts'
import { ir, reemplazar } from '../rutas.ts'
import { Controles } from './Ajustes.tsx'

interface Props {
  partida: Partida
  cambiar: (p: Partida | null) => void
  ajustes: Ajustes
  cambiarAjustes: (c: Partial<Ajustes>) => void
}

type Ventana = 'jugadas' | 'abandonar' | 'ajustes' | 'valores' | null

const CORONAR: [PieceSymbol, string][] = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Caballo']]
/** La respuesta nunca es instantánea: así se llega a ver qué jugó. */
const PAUSA_MINIMA = 700

export function Juego({ partida, cambiar, ajustes, cambiarAjustes }: Props) {
  const { jugadas, yo, final } = partida
  const nivel = NIVELES[partida.nivel - 1]
  const [vista, setVista] = useState<number | null>(null)
  const [abajo, setAbajo] = useState<Color>(yo)
  const [porConfirmar, setPorConfirmar] = useState<string | null>(null)
  const [coronando, setCoronando] = useState<{ desde: string; hasta: string } | null>(null)
  const [ventana, setVentana] = useState<Ventana>(null)
  const [falla, setFalla] = useState(false)
  const [sinGuardar, setSinGuardar] = useState(false)
  const [tic, setTic] = useState(0)

  const juego = useMemo(() => armar(jugadas), [jugadas])
  const historial = useMemo(() => juego.history({ verbose: true }), [juego])
  const miTurno = juego.turn() === yo && !final
  const enVivo = vista === null || vista === jugadas.length
  const cuantas = enVivo ? jugadas.length : vista!

  const mostrado = useMemo(() => {
    if (porConfirmar) return armar([...jugadas, porConfirmar])
    return enVivo ? juego : armar(jugadas.slice(0, cuantas))
  }, [porConfirmar, jugadas, juego, enVivo, cuantas])
  const ultima = porConfirmar ?? jugadas[cuantas - 1]
  const puedeMover = miTurno && enVivo && !porConfirmar
  const dests = useMemo(() => (puedeMover ? destinos(juego) : undefined), [puedeMover, juego])

  const agregar = useCallback((uci: string, descuido = false) => {
    const nuevas = [...jugadas, uci]
    const fin = finalDe(armar(nuevas))
    const nueva: Partida = {
      ...partida,
      jugadas: nuevas,
      descuidos: descuido ? [...partida.descuidos, jugadas.length] : partida.descuidos,
      ...(fin && { final: fin, fin: new Date().toISOString() }),
    }
    setVista(null)
    cambiar(nueva)
    if (fin) guardarPartida(nueva).catch(() => setSinGuardar(true))
  }, [partida, jugadas, cambiar])

  // Le toca a la computadora.
  useEffect(() => {
    if (final || juego.turn() === yo || falla) return
    let vigente = true
    const desde = performance.now()
    // Cuántas veces movió la computadora desde su último descuido.
    const ultimo = partida.descuidos.at(-1)
    const desdeDescuido = ultimo === undefined ? Math.floor(jugadas.length / 2) : (jugadas.length - ultimo) / 2 - 1
    evaluar({ jugadas, profundidad: nivel.profundidad, variantes: nivel.variantes, tope: 2500 })
      .then(async (lista) => {
        const e = elegir(juego, lista, nivel, desdeDescuido)
        await new Promise((ok) => setTimeout(ok, Math.max(0, PAUSA_MINIMA + Math.random() * 500 - (performance.now() - desde))))
        if (vigente) agregar(e.uci, e.descuido)
      })
      .catch(() => vigente && setFalla(true))
    return () => {
      vigente = false
    }
  }, [juego, final, yo, falla, nivel, agregar])

  const jugar = (uci: string) => (ajustes.confirmar ? setPorConfirmar(uci) : agregar(uci))
  const alMover = (desde: string, hasta: string) =>
    esCoronacion(juego, desde, hasta) ? setCoronando({ desde, hasta }) : jugar(desde + hasta)
  const arrepentirse = () => {
    setPorConfirmar(null)
    setCoronando(null)
    setTic((t) => t + 1)
  }

  const abandonar = () => {
    const nueva: Partida = { ...partida, final: { motivo: 'abandono', ganador: otro(yo) }, fin: new Date().toISOString() }
    setVentana(null)
    cambiar(nueva)
    guardarPartida(nueva).catch(() => setSinGuardar(true))
  }

  const ver = (n: number) => {
    setPorConfirmar(null)
    setVista(n >= jugadas.length ? null : Math.max(0, n))
  }

  const puntos = material(mostrado)
  const rival = otro(yo)
  const arriba = otro(abajo)
  const nombre = (c: Color) => (c === yo ? 'Vos' : nivel.nombre)
  const pensando = !final && !miTurno && !falla
  const cierre = final && textoFinal(final, yo)
  const anterior = historial.at(-1)

  let estado: string
  if (porConfirmar) estado = `${enPalabras(mostrado.history({ verbose: true }).at(-1)!)}. ¿La jugás?`
  else if (!enVivo) estado = cuantas === 0 ? 'Así empezó la partida.' : `Estás mirando la jugada ${Math.ceil(cuantas / 2)}.`
  else if (cierre) estado = cierre.titulo
  else if (falla) estado = 'El motor de ajedrez no contestó.'
  else if (pensando) estado = `${nivel.nombre} está pensando.`
  else if (juego.isCheck()) estado = 'Estás en jaque: atacan a tu rey. Tenés que salvarlo ahora.'
  else estado = anterior ? `Jugó ${minuscula(enPalabras(anterior))}. Te toca.` : 'Te toca. Mové una pieza.'

  return (
    <main className="juego">
      <header className="barra">
        <button className="icono" onClick={() => { if (final) cambiar(null); ir('') }} aria-label="Volver al inicio"><Volver /></button>
        <h1>Nivel {nivel.id}: {nivel.nombre}</h1>
        <button className="icono" onClick={() => setVentana('ajustes')} aria-label="Ajustes"><Ajuste /></button>
      </header>

      <div className="mesa">
        <Bando nombre={nombre(arriba)} color={arriba} material={puntos} pensando={pensando && arriba === rival} explicar={() => setVentana('valores')} />
        <Tablero
          fen={mostrado.fen()}
          abajo={abajo}
          turno={mostrado.turn()}
          jaque={mostrado.isCheck()}
          ultima={ultima ? [ultima.slice(0, 2), ultima.slice(2, 4)] : undefined}
          destinos={dests}
          verDestinos={ajustes.verDestinos}
          tic={tic}
          alMover={alMover}
          etiqueta={`Tablero. ${estado}`}
        />
        <Bando nombre={nombre(abajo)} color={abajo} material={puntos} pensando={pensando && abajo === rival} explicar={() => setVentana('valores')} />
      </div>

      <div className="panel">
        <p className="estado" role="status">{estado}</p>

        {porConfirmar && (
          <div className="dos">
            <button className="boton" onClick={arrepentirse}>No, la cambio</button>
            <button className="boton principal" onClick={() => { const u = porConfirmar; setPorConfirmar(null); agregar(u) }}>Sí, jugarla</button>
          </div>
        )}
        {falla && <button className="boton principal" onClick={() => setFalla(false)}>Reintentar</button>}
        {!enVivo && <button className="boton" onClick={() => setVista(null)}>{final ? 'Ir al final' : 'Volver a la partida'}</button>}

        {cierre && enVivo && (
          <div className="cierre">
            <p>{cierre.porque}</p>
            {sinGuardar && <p className="error">No se pudo guardar esta partida en el equipo. Puede que falte espacio.</p>}
            <div className="dos">
              <button className="boton" onClick={() => ver(0)}>Verla de nuevo</button>
              <button className="boton principal" onClick={() => { cambiar(null); reemplazar('nueva') }}>Jugar otra</button>
            </div>
          </div>
        )}

        <div className="lista-lateral">
          <h2>Jugadas</h2>
          <Jugadas historial={historial} vista={cuantas} ver={ver} />
        </div>
      </div>

      <nav className="controles" aria-label="Controles de la partida">
        <button onClick={() => ver(cuantas - 1)} disabled={cuantas === 0}><Atras /><span>Anterior</span></button>
        <button onClick={() => ver(cuantas + 1)} disabled={enVivo}><Adelante /><span>Siguiente</span></button>
        <button className="solo-celu" onClick={() => setVentana('jugadas')}><Lista /><span>Jugadas</span></button>
        <button onClick={() => setAbajo(otro(abajo))}><Girar /><span>Girar</span></button>
        <button onClick={() => setVentana('abandonar')} disabled={!!final}><Bandera /><span>Abandonar</span></button>
      </nav>

      {coronando && (
        <Dialogo titulo="Tu peón llegó al final" alCerrar={arrepentirse}>
          <p>Elegí en qué pieza se convierte. Casi siempre conviene la dama, que es la más fuerte.</p>
          <div className="coronar">
            {CORONAR.map(([t, texto]) => (
              <button key={t} onClick={() => { const c = coronando; setCoronando(null); jugar(c.desde + c.hasta + t) }}>
                <Pieza tipo={t} color={yo} /><span>{texto}</span>
              </button>
            ))}
          </div>
        </Dialogo>
      )}
      {ventana === 'jugadas' && (
        <Dialogo titulo="Jugadas" alCerrar={() => setVentana(null)}>
          <p className="tenue">Tocá una para ver cómo estaba el tablero.</p>
          <Jugadas historial={historial} vista={cuantas} ver={(n) => { ver(n); setVentana(null) }} />
        </Dialogo>
      )}
      {ventana === 'valores' && (
        <Dialogo titulo="Cuánto vale cada pieza" alCerrar={() => setVentana(null)}>
          <Valores />
        </Dialogo>
      )}
      {ventana === 'ajustes' && (
        <Dialogo titulo="Ajustes" alCerrar={() => setVentana(null)}>
          <Controles ajustes={ajustes} cambiar={cambiarAjustes} />
        </Dialogo>
      )}
      {ventana === 'abandonar' && (
        <Dialogo titulo="¿Abandonás la partida?" alCerrar={() => setVentana(null)}>
          <p>Cuenta como derrota.{nivel.id <= 4 && ' Este rival también se equivoca, así que muchas veces conviene seguir.'}</p>
          <div className="dos">
            <button className="boton" onClick={abandonar}>Abandonar</button>
            <button className="boton principal" onClick={() => setVentana(null)}>Seguir jugando</button>
          </div>
        </Dialogo>
      )}
    </main>
  )
}

const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1)

const TABLA: [PieceSymbol, string, string][] = [
  ['p', 'Peón', '1 punto'], ['n', 'Caballo', '3 puntos'], ['b', 'Alfil', '3 puntos'],
  ['r', 'Torre', '5 puntos'], ['q', 'Dama', '9 puntos'], ['k', 'Rey', 'Sin precio: si cae, se termina'],
]
function Valores() {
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
