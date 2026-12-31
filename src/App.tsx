import { useEffect, useState } from 'react'
import { type Ajustes, guardarAjustes, guardarEnCurso, leerAjustes, leerEnCurso, type Partida } from './datos/almacen.ts'
import { prepararMotor } from './motor/motor.ts'
import { Acerca } from './pantallas/Acerca.tsx'
import { PantallaAjustes } from './pantallas/Ajustes.tsx'
import { Inicio } from './pantallas/Inicio.tsx'
import { Juego } from './pantallas/Juego.tsx'
import { Nueva } from './pantallas/Nueva.tsx'
import { Repaso } from './pantallas/Repaso.tsx'
import { useRuta } from './rutas.ts'

export function App() {
  const ruta = useRuta()
  const [ajustes, setAjustes] = useState<Ajustes>(leerAjustes)
  const [partida, setPartida] = useState<Partida | null>(leerEnCurso)

  useEffect(() => {
    guardarAjustes(ajustes)
    const oscuroSistema = matchMedia('(prefers-color-scheme: dark)')
    const aplicar = () => {
      const oscuro = ajustes.tema === 'oscuro' || (ajustes.tema === 'auto' && oscuroSistema.matches)
      document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro'
      document.documentElement.dataset.tablero = ajustes.tablero
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#101614' : '#f1f4f2')
    }
    aplicar()
    oscuroSistema.addEventListener('change', aplicar)
    return () => oscuroSistema.removeEventListener('change', aplicar)
  }, [ajustes])

  // Con llaves a propósito: scrollTo devuelve una promesa en los Chrome nuevos y React la tomaría por otra cosa.
  useEffect(() => { prepararMotor() }, [])
  useEffect(() => { scrollTo(0, 0) }, [ruta])

  const cambiarPartida = (p: Partida | null) => {
    guardarEnCurso(p)
    setPartida(p)
  }
  const cambiarAjustes = (c: Partial<Ajustes>) => setAjustes((a) => ({ ...a, ...c }))

  if (ruta === 'nueva') return <Nueva ajustes={ajustes} cambiarAjustes={cambiarAjustes} enCurso={partida} empezar={cambiarPartida} />
  if (ruta === 'partida' && partida) return <Juego key={partida.id} partida={partida} cambiar={cambiarPartida} ajustes={ajustes} cambiarAjustes={cambiarAjustes} />
  if (ruta === 'ajustes') return <PantallaAjustes ajustes={ajustes} cambiar={cambiarAjustes} />
  if (ruta === 'acerca') return <Acerca />
  if (ruta.startsWith('repaso/')) return <Repaso key={ruta} id={ruta.slice(7)} />
  return <Inicio partida={partida} />
}
