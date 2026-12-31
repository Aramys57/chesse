import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type Ajustes, guardarAjustes, guardarEnCurso, guardarPractica, leerAjustes, leerEnCurso, leerPractica, type Partida } from './datos/almacen.ts'
import { Contexto, type Datos } from './datos/contexto.tsx'
import { guardarProgreso, leerProgreso, type Progreso } from './datos/progreso.ts'
import { prepararMotor } from './motor/motor.ts'
import { Acerca } from './pantallas/Acerca.tsx'
import { PantallaAjustes } from './pantallas/Ajustes.tsx'
import { PantallaApertura, PantallaAperturas, PantallaEstilos } from './pantallas/Aperturas.tsx'
import { PantallaDevolucion } from './pantallas/Devolucion.tsx'
import { Inicio } from './pantallas/Inicio.tsx'
import { Juego } from './pantallas/Juego.tsx'
import { PantallaLeccion, PantallaLecciones } from './pantallas/Lecciones.tsx'
import { Nueva } from './pantallas/Nueva.tsx'
import { PantallaProgreso } from './pantallas/Progreso.tsx'
import { Repaso } from './pantallas/Repaso.tsx'
import { PantallaSituaciones, Tanda } from './pantallas/Situaciones.tsx'
import { useRuta } from './rutas.ts'

export function App() {
  const ruta = useRuta()
  const [ajustes, setAjustes] = useState<Ajustes>(leerAjustes)
  const [partida, setPartida] = useState<Partida | null>(leerEnCurso)
  const [practica, setPractica] = useState<Partida | null>(leerPractica)
  const [progreso, setProgreso] = useState<Progreso>(leerProgreso)
  const ultimo = useRef(progreso)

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

  const cambiarPartida = useCallback((p: Partida | null) => { guardarEnCurso(p); setPartida(p) }, [])
  const cambiarPractica = useCallback((p: Partida | null) => { guardarPractica(p); setPractica(p) }, [])
  const cambiarAjustes = useCallback((c: Partial<Ajustes>) => setAjustes((a) => ({ ...a, ...c })), [])
  const cambiarProgreso = useCallback((f: (p: Progreso) => Progreso) => {
    ultimo.current = f(ultimo.current)
    guardarProgreso(ultimo.current)
    setProgreso(ultimo.current)
  }, [])

  const datos = useMemo<Datos>(
    () => ({ ajustes, cambiarAjustes, progreso, cambiarProgreso, partida, cambiarPartida, practica, cambiarPractica }),
    [ajustes, progreso, partida, practica, cambiarAjustes, cambiarProgreso, cambiarPartida, cambiarPractica],
  )
  const [pantalla, a = '', b = ''] = ruta.split('/')

  const cual = () => {
    switch (pantalla) {
      case 'nueva': return <Nueva />
      case 'partida': return partida && <Juego key={partida.id} partida={partida} cambiar={cambiarPartida} />
      case 'practica': return practica && <Juego key={practica.id} partida={practica} cambiar={cambiarPractica} />
      case 'devolucion': return <PantallaDevolucion key={ruta} id={a} />
      case 'repaso': return <Repaso key={ruta} id={a} />
      case 'situaciones': return a ? <Tanda key={ruta} de={a} temas={b} /> : <PantallaSituaciones />
      case 'lecciones': return <PantallaLecciones />
      case 'leccion': return <PantallaLeccion key={ruta} id={a} />
      case 'aperturas': return <PantallaAperturas />
      case 'apertura': return <PantallaApertura key={ruta} id={a} />
      case 'estilos': return <PantallaEstilos />
      case 'progreso': return <PantallaProgreso />
      case 'ajustes': return <PantallaAjustes />
      case 'acerca': return <Acerca />
    }
    return null
  }
  return <Contexto.Provider value={datos}>{cual() || <Inicio />}</Contexto.Provider>
}
