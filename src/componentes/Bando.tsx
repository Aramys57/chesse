import { type Color, type Material, otro } from '../ajedrez/reglas.ts'
import { Pieza } from './Piezas.tsx'

interface Props { nombre: string; color: Color; material: Material; pensando?: boolean; explicar: () => void }

/** Quién juega de este lado, qué piezas comió y por cuánto va ganando. */
export function Bando({ nombre, color, material, pensando, explicar }: Props) {
  const ventaja = color === 'w' ? material.diferencia : -material.diferencia
  const comidas = material.perdidas[otro(color)]
  return (
    <div className="bando">
      <span className={`punto ${color === 'w' ? 'blancas' : 'negras'}`} />
      <strong>{nombre}</strong>
      {pensando && <span className="pensando" aria-hidden="true"><i /><i /><i /></span>}
      <button className="comidas" onClick={explicar} aria-label={`${nombre} comió ${comidas.length} piezas. Ventaja: ${Math.max(0, ventaja)} puntos. Ver cuánto vale cada pieza`}>
        <span className="fila">{comidas.map((t, i) => <Pieza key={i} tipo={t} color={otro(color)} />)}</span>
        {ventaja > 0 && <b>+{ventaja}</b>}
      </button>
    </div>
  )
}
