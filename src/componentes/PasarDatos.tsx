import { useRef, useState } from 'react'
import { plural } from '../ajedrez/frases.ts'
import { useDatos } from '../datos/contexto.tsx'
import { abrirArchivo, exportar, traer } from '../datos/pasar.ts'

const nombre = () => `chesse-${new Date().toLocaleDateString('sv')}`

/** Guardar y traer los datos con un archivo, para pasarlos entre la compu y el celu. */
export function PasarDatos({ alTraer }: { alTraer?: () => void }) {
  const { progreso, cambiarProgreso } = useDatos()
  const [aviso, setAviso] = useState<{ bien: boolean; texto: string } | null>(null)
  const elegir = useRef<HTMLInputElement>(null)
  // Compartir directo solo existe en el celu, y con archivos de texto.
  const puedeCompartir = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }) && matchMedia('(pointer: coarse)').matches

  const guardar = async () => {
    try {
      const url = URL.createObjectURL(new Blob([await exportar(progreso)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url; a.download = `${nombre()}.json`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setAviso({ bien: true, texto: 'Listo: quedó en Descargas. Pasalo al otro equipo y ahí tocá «Traer datos».' })
    } catch { setAviso({ bien: false, texto: 'No se pudo armar el archivo. Probá de nuevo.' }) }
  }
  const compartir = async () => {
    const f = new File([await exportar(progreso)], `${nombre()}.txt`, { type: 'text/plain' })
    await navigator.share({ files: [f] }).catch(() => undefined)
  }
  const leer = async (f: File | undefined) => {
    if (!f) return
    try {
      const a = abrirArchivo(await f.text())
      const r = await traer(a, progreso)
      cambiarProgreso(() => r.progreso)
      setAviso({ bien: true, texto: `Listo. ${r.nuevas ? `Sumé ${plural(r.nuevas, 'partida', 'partidas')}` : 'No había partidas nuevas'} y junté tu progreso con el de este equipo.` })
      alTraer?.()
    } catch (e) { setAviso({ bien: false, texto: e instanceof Error ? e.message : 'No se pudo leer el archivo.' }) }
    if (elegir.current) elegir.current.value = ''
  }

  return (
    <section className="pasar">
      <h2>Pasar tus datos a otro equipo</h2>
      <p>Tus partidas y tu progreso quedan en este equipo. Para llevarlos a otro, guardá un archivo acá y traelo allá. Se junta con lo que haya: no se borra nada.</p>
      <div className="dos">
        <button className="boton" onClick={() => void guardar()}>Guardar datos</button>
        <button className="boton" onClick={() => elegir.current?.click()}>Traer datos</button>
      </div>
      {puedeCompartir && <button className="boton" onClick={() => void compartir()}>Compartir el archivo</button>}
      <input ref={elegir} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => void leer(e.target.files?.[0])} />
      {aviso && <p role="status" className={aviso.bien ? 'listo-texto' : 'error'}>{aviso.texto}</p>}
    </section>
  )
}
