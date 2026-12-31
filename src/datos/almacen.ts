// Todo se guarda en este dispositivo. La partida en curso y los ajustes van en localStorage, que guarda al instante
// aunque se cierre la app de golpe. Las partidas terminadas van en IndexedDB, que aguanta muchas.
import type { Color, Final } from '../ajedrez/reglas.ts'
import type { Devolucion } from '../analisis/devolucion.ts'
import type { Paso } from '../analisis/fallas.ts'
import type { PlanElegido } from '../guia/preguntas.ts'

export type Modo = 'libre' | 'guiada' | 'red' | 'practica'

/** Qué hay que conseguir en una práctica contra la computadora. */
export interface Objetivo {
  tipo: 'ganar' | 'coronar' | 'aguantar'
  /** Para «aguantar»: cuántas jugadas, y qué valor mínimo tiene que quedar (en centésimos de peón, para mí). */
  jugadas?: number
  minimo?: number
}

export interface Partida {
  id: string
  version: 1
  modo: Modo
  yo: Color
  nivel: number
  inicio: string
  fin?: string
  jugadas: string[]
  final: Final | null
  /** En qué jugadas la computadora se equivocó a propósito. */
  descuidos: number[]
  /** Posición de arranque, si no es la normal. */
  fen?: string
  /** El hilo de la partida: el plan actual y los que hubo. */
  plan?: PlanElegido | null
  planes?: PlanElegido[]
  preguntas?: { paso: Paso; bien: boolean; jugada: number }[]
  pistas?: number
  practica?: { id: string; titulo: string; consigna: string; objetivo: Objetivo; vuelta: string }
  /** Solo en prácticas: si se cumplió el objetivo. */
  logrado?: boolean
  devolucion?: Devolucion
}

export interface Ajustes {
  tema: 'auto' | 'claro' | 'oscuro'
  tablero: 'pano' | 'madera' | 'azul'
  confirmar: boolean
  verDestinos: boolean
  ultimoNivel: number
  ultimoModo: 'libre' | 'guiada' | 'red'
  ultimoColor: Color | 'azar'
}

const INICIALES: Ajustes = { tema: 'auto', tablero: 'pano', confirmar: false, verDestinos: true, ultimoNivel: 1, ultimoModo: 'guiada', ultimoColor: 'w' }

function leer<T>(clave: string): T | null {
  try {
    const t = localStorage.getItem(clave)
    return t ? (JSON.parse(t) as T) : null
  } catch {
    return null
  }
}

export const leerAjustes = (): Ajustes => ({ ...INICIALES, ...leer<Partial<Ajustes>>('chesse.ajustes') })
export const guardarAjustes = (a: Ajustes) => localStorage.setItem('chesse.ajustes', JSON.stringify(a))

export const leerEnCurso = () => leer<Partida>('chesse.enCurso')
export function guardarEnCurso(p: Partida | null) {
  if (p) localStorage.setItem('chesse.enCurso', JSON.stringify(p))
  else localStorage.removeItem('chesse.enCurso')
}

export const leerPractica = () => leer<Partida>('chesse.practica')
export function guardarPractica(p: Partida | null) {
  if (p) localStorage.setItem('chesse.practica', JSON.stringify(p))
  else localStorage.removeItem('chesse.practica')
}

export const partidaNueva = (d: Pick<Partida, 'modo' | 'yo' | 'nivel'> & Partial<Partida>): Partida => ({
  id: crypto.randomUUID(), version: 1, inicio: new Date().toISOString(), jugadas: [], final: null, descuidos: [], ...d,
})

let base: Promise<IDBDatabase> | null = null
function abrir(): Promise<IDBDatabase> {
  base ??= new Promise((ok, mal) => {
    const p = indexedDB.open('chesse', 1)
    p.onupgradeneeded = () => p.result.createObjectStore('partidas', { keyPath: 'id' }).createIndex('fin', 'fin')
    p.onsuccess = () => ok(p.result)
    p.onerror = () => {
      base = null
      mal(p.error)
    }
  })
  return base
}

export async function borrarTodo(): Promise<void> {
  const db = await abrir()
  await new Promise<void>((ok, mal) => {
    const t = db.transaction('partidas', 'readwrite')
    t.objectStore('partidas').clear()
    t.oncomplete = () => ok()
    t.onerror = t.onabort = () => mal(t.error)
  })
  for (const k of ['chesse.enCurso', 'chesse.progreso', 'chesse.practica']) localStorage.removeItem(k)
}

export async function guardarPartida(p: Partida): Promise<void> {
  const db = await abrir()
  await new Promise<void>((ok, mal) => {
    const t = db.transaction('partidas', 'readwrite')
    t.objectStore('partidas').put(p)
    t.oncomplete = () => ok()
    t.onerror = t.onabort = () => mal(t.error)
  })
  // Pide que el navegador no borre estos datos si le falta espacio.
  void navigator.storage?.persist?.()
}

export async function leerPartida(id: string): Promise<Partida | null> {
  const db = await abrir()
  return new Promise((ok, mal) => {
    const p = db.transaction('partidas').objectStore('partidas').get(id)
    p.onsuccess = () => ok((p.result as Partida | undefined) ?? null)
    p.onerror = () => mal(p.error)
  })
}

/** Las terminadas, de la más nueva a la más vieja. */
export async function leerPartidas(): Promise<Partida[]> {
  const db = await abrir()
  return new Promise((ok, mal) => {
    const p = db.transaction('partidas').objectStore('partidas').index('fin').getAll()
    p.onsuccess = () => ok((p.result as Partida[]).reverse())
    p.onerror = () => mal(p.error)
  })
}
