import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { type Color, deUci } from '../ajedrez/reglas.ts'
import { enPalabras } from '../ajedrez/textos.ts'
import { Adelante, Atras } from './Iconos.tsx'
import { Tablero } from './Tablero.tsx'

interface Props { fen: string; linea: readonly string[]; abajo: Color; max?: number; desde?: number; nombres?: { w: string; b: string } }

/** Muestra en el tablero lo que pasa después, jugada por jugada. Es lo que se ve cuando no hay una explicación segura. */
export function Secuencia({ fen, linea, abajo, max = 6, desde = 1, nombres }: Props) {
  const [n, setN] = useState(desde)
  const pasos = useMemo(() => {
    const j = new Chess(fen)
    const r = [{ fen: j.fen(), turno: j.turn(), jaque: j.isCheck(), texto: 'Así empieza.', ultima: undefined as [string, string] | undefined }]
    for (const u of linea.slice(0, max)) {
      try {
        const m = j.move(deUci(u))
        r.push({ fen: j.fen(), turno: j.turn(), jaque: j.isCheck(), texto: `${nombres ? nombres[m.color] : m.color === abajo ? 'Vos' : 'El rival'}: ${enPalabras(m).toLowerCase()}.`, ultima: [m.from, m.to] })
      } catch { break }
    }
    return r
  }, [fen, linea, max, abajo, nombres])
  const p = pasos[Math.min(n, pasos.length - 1)]
  return (
    <div className="secuencia">
      <Tablero soloMirar fen={p.fen} abajo={abajo} turno={p.turno} jaque={p.jaque} ultima={p.ultima} coordenadas={false} etiqueta={p.texto} />
      <div className="secuencia-pie">
        <button className="icono" onClick={() => setN(Math.max(0, n - 1))} disabled={n === 0} aria-label="Jugada anterior"><Atras /></button>
        <p role="status">{p.texto}</p>
        <button className="icono" onClick={() => setN(Math.min(pasos.length - 1, n + 1))} disabled={n >= pasos.length - 1} aria-label="Jugada siguiente"><Adelante /></button>
      </div>
    </div>
  )
}
