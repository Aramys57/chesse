import { useEffect, useMemo, useState } from 'react'
import { armar, material, otro } from '../ajedrez/reglas.ts'
import { enPalabras, textoFinal } from '../ajedrez/textos.ts'
import { Bando } from '../componentes/Bando.tsx'
import { Adelante, Atras, Volver } from '../componentes/Iconos.tsx'
import { Jugadas } from '../componentes/Jugadas.tsx'
import { Tablero } from '../componentes/Tablero.tsx'
import { leerPartidas, type Partida } from '../datos/almacen.ts'
import { NIVELES } from '../motor/niveles.ts'
import { ir } from '../rutas.ts'

export function Repaso({ id }: { id: string }) {
  const [partida, setPartida] = useState<Partida | null | undefined>(undefined)
  const [vista, setVista] = useState(0)
  useEffect(() => {
    leerPartidas().then((t) => {
      const p = t.find((x) => x.id === id) ?? null
      setPartida(p)
      setVista(p?.jugadas.length ?? 0)
    }, () => setPartida(null))
  }, [id])

  const historial = useMemo(() => (partida ? armar(partida.jugadas, partida.fen).history({ verbose: true }) : []), [partida])
  const juego = useMemo(() => armar(partida?.jugadas.slice(0, vista) ?? [], partida?.fen), [partida, vista])

  if (partida === undefined) return null
  const barra = (titulo: string) => (
    <header className="barra">
      <button className="icono" onClick={() => ir('')} aria-label="Volver al inicio"><Volver /></button>
      <h1>{titulo}</h1>
    </header>
  )
  if (!partida) return <main className="acerca">{barra('Partida')}<p>No encontré esta partida en este equipo.</p></main>

  const nivel = NIVELES[partida.nivel - 1]
  const cierre = textoFinal(partida.final!, partida.yo)
  const puntos = material(juego)
  const ultima = historial[vista - 1]
  const alFinal = vista === historial.length
  const estado = ultima ? `${Math.ceil(vista / 2)}. ${enPalabras(ultima)}` : 'Así empezó la partida.'
  const ver = (n: number) => setVista(Math.max(0, Math.min(historial.length, n)))
  const nada = () => undefined

  return (
    <main className="juego">
      {barra(`Contra ${nivel.nombre}, nivel ${nivel.id}`)}
      <div className="mesa">
        <Bando nombre={nivel.nombre} color={otro(partida.yo)} material={puntos} explicar={nada} />
        <Tablero soloMirar fen={juego.fen()} abajo={partida.yo} turno={juego.turn()} jaque={juego.isCheck()}
          ultima={ultima && [ultima.from, ultima.to]} etiqueta={`Tablero. ${estado}`} />
        <Bando nombre="Vos" color={partida.yo} material={puntos} explicar={nada} />
      </div>
      <div className="panel">
        <p className="estado" role="status">{estado}</p>
        {alFinal && <div className="cierre"><p><strong>{cierre.titulo}.</strong> {cierre.porque}</p></div>}
        {partida.jugadas.length >= 8 && <button className="boton principal" onClick={() => ir(`devolucion/${partida.id}`)}>{partida.devolucion ? 'Volver a ver la devolución' : 'Ver la devolución'}</button>}
        <div className="lista-lateral siempre">
          <h2>Jugadas</h2>
          <Jugadas historial={historial} vista={vista} ver={ver} />
        </div>
      </div>
      <nav className="controles" aria-label="Recorrer la partida">
        <button onClick={() => ver(0)} disabled={vista === 0}><Atras /><span>Al principio</span></button>
        <button onClick={() => ver(vista - 1)} disabled={vista === 0}><Atras /><span>Anterior</span></button>
        <button onClick={() => ver(vista + 1)} disabled={alFinal}><Adelante /><span>Siguiente</span></button>
        <button onClick={() => ver(historial.length)} disabled={alFinal}><Adelante /><span>Al final</span></button>
      </nav>
    </main>
  )
}
