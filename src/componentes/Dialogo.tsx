import { type ReactNode, useEffect, useRef } from 'react'
import { Cerrar } from './Iconos.tsx'

interface Props { titulo: string; alCerrar: () => void; children: ReactNode; clase?: string }

/** Ventana encima de la partida. En el celu sale de abajo, a mano del pulgar. */
export function Dialogo({ titulo, alCerrar, children, clase = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector('h2')!.focus() // si no, queda marcado el botón de cerrar
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`dialogo ${clase}`}
      aria-labelledby="titulo-dialogo"
      onCancel={(e) => { e.preventDefault(); alCerrar() }}
      onClick={(e) => e.target === ref.current && alCerrar()}
    >
      <div className="dialogo-caja">
        <header>
          <h2 id="titulo-dialogo" tabIndex={-1}>{titulo}</h2>
          <button className="icono" onClick={alCerrar} aria-label="Cerrar"><Cerrar /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
