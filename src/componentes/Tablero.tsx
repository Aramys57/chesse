import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Color } from '../ajedrez/reglas.ts'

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
  /** Cambia para volver a dibujar la posición aunque el fen sea el mismo (por ejemplo, al arrepentirse). */
  tic?: number
  coordenadas?: boolean
  etiqueta: string
  alMover?: (desde: string, hasta: string) => void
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
      drawable: { enabled: false },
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
  }, [p.fen, p.abajo, p.turno, p.jaque, p.ultima?.join(''), p.destinos, p.verDestinos, p.tic])

  useEffect(() => {
    api.current?.setAutoShapes(p.formas ?? [])
  }, [p.formas])

  return (
    <div className="tablero" role="img" aria-label={p.etiqueta}>
      <div ref={caja} />
    </div>
  )
}
