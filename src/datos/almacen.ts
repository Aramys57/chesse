// Todo se guarda en este dispositivo. La partida en curso y los ajustes van en localStorage, que guarda al instante
// aunque se cierre la app de golpe. Las partidas terminadas van en IndexedDB, que aguanta muchas.
import type { Color, Final } from '../ajedrez/reglas.ts'

export interface Partida {
  id: string
  version: 1
  modo: 'libre'
  yo: Color
  nivel: number
  inicio: string
  fin?: string
  jugadas: string[]
  final: Final | null
  /** En qué jugadas la computadora se equivocó a propósito. Sirve para la devolución de la etapa 3. */
  descuidos: number[]
}

export interface Ajustes {
  tema: 'auto' | 'claro' | 'oscuro'
  tablero: 'pano' | 'madera' | 'azul'
  confirmar: boolean
  verDestinos: boolean
  ultimoNivel: number
  ultimoColor: Color | 'azar'
}

const INICIALES: Ajustes = { tema: 'auto', tablero: 'pano', confirmar: false, verDestinos: true, ultimoNivel: 1, ultimoColor: 'w' }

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

/** Las terminadas, de la más nueva a la más vieja. */
export async function leerPartidas(): Promise<Partida[]> {
  const db = await abrir()
  return new Promise((ok, mal) => {
    const p = db.transaction('partidas').objectStore('partidas').index('fin').getAll()
    p.onsuccess = () => ok((p.result as Partida[]).reverse())
    p.onerror = () => mal(p.error)
  })
}
