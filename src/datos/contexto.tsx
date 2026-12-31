import { createContext, useContext } from 'react'
import type { Ajustes, Partida } from './almacen.ts'
import type { Progreso } from './progreso.ts'

export interface Datos {
  ajustes: Ajustes
  cambiarAjustes: (c: Partial<Ajustes>) => void
  progreso: Progreso
  /** Siempre a partir de lo último guardado, para no pisar cambios. */
  cambiarProgreso: (f: (p: Progreso) => Progreso) => void
  partida: Partida | null
  cambiarPartida: (p: Partida | null) => void
  practica: Partida | null
  cambiarPractica: (p: Partida | null) => void
}
export const Contexto = createContext<Datos | null>(null)
export const useDatos = () => useContext(Contexto)!
