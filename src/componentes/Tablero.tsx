import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Color } from '../ajedrez/reglas.ts'
import { PIEZA } from '../ajedrez/textos.ts'

interface Props {
  fen: string
  abajo: Color
  turno: Color
  jaque?: boolean
  ultima?: [string, string]
  /** Para miniaturas y repasos. No puede cambiar después: el tablero escucha los toques solo si nace sin esto. */
  soloMirar?: boolean
  /** Adónde puede ir cada pieza. Si falta, por ahora no se puede mover nada. */
  destinos?: Map<string, string[]>
  verDestinos?: boolean
  formas?: DrawShape[]
  /** Casillas pintadas, para mostrar una zona o una idea. */
  zona?: string[]
  /** Si está, tocar el tablero contesta una pregunta en vez de mover. */
  alTocar?: (casilla: string) => void
  /** Cambia para volver a dibujar la posición aunque el fen sea el mismo (por ejemplo, al arrepentirse). */
  tic?: number
  coordenadas?: boolean
  etiqueta: string
  alMover?: (desde: string, hasta: string) => void
}

const pincel = (key: string, color: string) => ({ key, color, opacity: 0.88, lineWidth: 11 })
const PINCELES = {
  green: pincel('green', '#0f7d5f'), red: pincel('red', '#c0392b'), blue: pincel('blue', '#2563a8'), yellow: pincel('yellow', '#d18f0a'),
}

const largo = (c: Color) => (c === 'w' ? 'white' : 'black')

export function Tablero(p: Props) {
  const caja = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const alMover = useRef(p.alMover)
  useLayoutEffect(() => {
    alMover.current = p.alMover
  })

  const config = {
    fen: p.fen,
    orientation: largo(p.abajo),
    turnColor: largo(p.turno),
    check: p.jaque ?? false,
    lastMove: p.ultima as Key[] | undefined,
    viewOnly: p.soloMirar ?? false,
    highlight: { lastMove: true, check: true, custom: new Map((p.zona ?? []).map((s) => [s as Key, 'zona'])) },
    movable: {
      free: false,
      color: p.destinos ? largo(p.turno) : undefined,
      dests: (p.destinos ?? new Map()) as Map<Key, Key[]>,
      showDests: p.verDestinos ?? true,
      events: { after: (desde: string, hasta: string) => alMover.current?.(desde, hasta) },
    },
  } as const

  useLayoutEffect(() => {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    api.current = Chessground(caja.current!, {
      ...config,
      lastMove: config.lastMove,
      coordinates: p.coordenadas ?? true,
      animation: { enabled: !quieto, duration: 220 },
      premovable: { enabled: false },
      draggable: { showGhost: true },
      drawable: { enabled: false, brushes: PINCELES },
      disableContextMenu: true,
    })
    const ojo = new ResizeObserver(() => api.current?.redrawAll())
    ojo.observe(caja.current!)
    return () => {
      ojo.disconnect()
      api.current?.destroy()
      api.current = null
    }
    // El tablero se crea una sola vez; los cambios entran por el efecto de abajo.
  }, [])

  useEffect(() => {
    api.current?.set({ ...config, lastMove: config.lastMove ?? [], selected: undefined })
  }, [p.fen, p.abajo, p.turno, p.jaque, p.ultima?.join(''), p.destinos, p.verDestinos, p.tic, p.zona?.join('')])

  useEffect(() => {
    api.current?.setAutoShapes(p.formas ?? [])
  }, [p.formas])

  return (
    <div className="tablero" role={p.alTocar ? 'group' : 'img'} aria-label={p.etiqueta}>
      <div ref={caja} />
      {p.alTocar && <Toques fen={p.fen} abajo={p.abajo} alTocar={p.alTocar} />}
    </div>
  )
}

/** Una casilla transparente arriba de cada casilla: sirve para contestar con el dedo, con el mouse o con el teclado. */
function Toques({ fen, abajo, alTocar }: { fen: string; abajo: Color; alTocar: (casilla: string) => void }) {
  const filas = fen.split(' ')[0].split('/').map((f) => f.replace(/\d/g, (n) => '.'.repeat(Number(n))))
  const orden = abajo === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0]
  return (
    <div className="toques">
      {orden.flatMap((f) => orden.map((c) => {
        const s = 'abcdefgh'[c] + (8 - f)
        const l = filas[f][c]
        const que = l === '.' ? 'vacía' : `${PIEZA[l.toLowerCase() as keyof typeof PIEZA]} ${l === l.toUpperCase() ? 'blancas' : 'negras'}`
        return <button key={s} aria-label={`${s}, ${que}`} data-casilla={s} onClick={() => alTocar(s)} />
      }))}
    </div>
  )
}
