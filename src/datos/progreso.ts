// Lo que la app sabe de cómo venís: qué pasos de la rutina ya hacés solo, qué errores se repiten y qué practicaste.
import type { Paso, TipoFalla } from '../analisis/fallas.ts'

export type NivelAyuda = 0 | 1 | 2 | 3
export interface Vez { bien: boolean; solo: boolean; cuando: string }
export interface AvancePaso { nivel: NivelAyuda; racha: number; ultimas: Vez[] }
export interface ErrorAnotado { tipo: TipoFalla; paso: Paso | null; cuando: string; partida: string }

export interface Progreso {
  version: 1
  pasos: Record<Paso, AvancePaso>
  errores: ErrorAnotado[]
  /** Situaciones hechas: si la última vez salió bien. */
  situaciones: Record<string, { bien: boolean; cuando: string }>
  lecciones: Record<string, string>
  practicas: Record<string, { logrado: boolean; cuando: string }>
  /** Explicaciones que ya se mostraron una vez. */
  vistos: string[]
}

const paso = (): AvancePaso => ({ nivel: 3, racha: 0, ultimas: [] })
export const progresoNuevo = (): Progreso => ({ version: 1, pasos: { 1: paso(), 2: paso(), 3: paso(), 4: paso() }, errores: [], situaciones: {}, lecciones: {}, practicas: {}, vistos: [] })

export function leerProgreso(): Progreso {
  try {
    const p = JSON.parse(localStorage.getItem('chesse.progreso') ?? 'null') as Partial<Progreso> | null
    const n = progresoNuevo()
    return p ? { ...n, ...p, pasos: { ...n.pasos, ...p.pasos } } : n
  } catch {
    return progresoNuevo()
  }
}
export const guardarProgreso = (p: Progreso) => localStorage.setItem('chesse.progreso', JSON.stringify(p))

const ahora = () => new Date().toISOString()

/** Anota una respuesta. Tres bien seguidas: la app pregunta menos. Dos mal seguidas: vuelve a ayudar más. */
export function anotar(p: Progreso, n: Paso, bien: boolean, solo = false): Progreso {
  const a = p.pasos[n]
  let racha = bien ? Math.max(a.racha, 0) + 1 : Math.min(a.racha, 0) - 1
  let nivel = a.nivel
  if (racha >= 3) { nivel = Math.max(0, nivel - 1) as NivelAyuda; racha = 0 }
  if (racha <= -2) { nivel = Math.min(3, nivel + 1) as NivelAyuda; racha = 0 }
  return { ...p, pasos: { ...p.pasos, [n]: { nivel, racha, ultimas: [...a.ultimas, { bien, solo, cuando: ahora() }].slice(-30) } } }
}

/** Lo que sale en las situaciones cuenta para saber cómo vas, pero no cambia cuánto te pregunta la partida guiada. */
export function anotarSuelto(p: Progreso, n: Paso, bien: boolean): Progreso {
  const a = p.pasos[n]
  return { ...p, pasos: { ...p.pasos, [n]: { ...a, ultimas: [...a.ultimas, { bien, solo: true, cuando: ahora() }].slice(-30) } } }
}

export const ponerAyuda = (p: Progreso, nivel: NivelAyuda): Progreso => ({
  ...p, pasos: Object.fromEntries(([1, 2, 3, 4] as Paso[]).map((n) => [n, { ...p.pasos[n], nivel, racha: 0 }])) as Progreso['pasos'],
})
/** Un solo número para mostrar, aunque cada paso tenga el suyo. */
export const ayudaGeneral = (p: Progreso): NivelAyuda => Math.round(([1, 2, 3, 4] as Paso[]).reduce((s, n) => s + p.pasos[n].nivel, 0) / 4) as NivelAyuda

export const AYUDA: Record<NivelAyuda, { nombre: string; que: string }> = {
  3: { nombre: 'Mucha', que: 'Te pregunto en todos los momentos importantes.' },
  2: { nombre: 'Media', que: 'Te pregunto en la mayoría.' },
  1: { nombre: 'Poca', que: 'Te pregunto cada tanto.' },
  0: { nombre: 'Nada', que: 'No te pregunto: pensás solo.' },
}

export type EstadoPaso = 'sinDatos' | 'solo' | 'enCamino' | 'cuesta'
/** Con menos de 5 momentos no se dice nada: sería adivinar. */
export function estadoDe(a: AvancePaso): { estado: EstadoPaso; bien: number; total: number; solo: number } {
  const u = a.ultimas.slice(-12)
  const bien = u.filter((v) => v.bien).length, solo = u.filter((v) => v.bien && v.solo).length
  const estado: EstadoPaso = u.length < 5 ? 'sinDatos' : bien / u.length >= 0.8 && solo >= 3 ? 'solo' : bien / u.length >= 0.55 ? 'enCamino' : 'cuesta'
  return { estado, bien, total: u.length, solo }
}

export function anotarErrores(p: Progreso, partida: string, lista: { tipo: TipoFalla; paso: Paso | null }[]): Progreso {
  const otros = p.errores.filter((e) => e.partida !== partida)
  return { ...p, errores: [...otros, ...lista.map((e) => ({ ...e, partida, cuando: ahora() }))].slice(-200) }
}
export const anotarSituacion = (p: Progreso, id: string, bien: boolean): Progreso => ({ ...p, situaciones: { ...p.situaciones, [id]: { bien, cuando: ahora() } } })
export const anotarLeccion = (p: Progreso, id: string): Progreso => ({ ...p, lecciones: { ...p.lecciones, [id]: ahora() } })
export const anotarPractica = (p: Progreso, id: string, logrado: boolean): Progreso => ({ ...p, practicas: { ...p.practicas, [id]: { logrado: logrado || (p.practicas[id]?.logrado ?? false), cuando: ahora() } } })
export const marcarVisto = (p: Progreso, id: string): Progreso => (p.vistos.includes(id) ? p : { ...p, vistos: [...p.vistos, id] })

/** Junta lo de dos equipos: de cada cosa queda lo más reciente. */
export function juntar(a: Progreso, b: Progreso): Progreso {
  const masNuevo = <T extends { cuando: string }>(x: Record<string, T>, y: Record<string, T>) => {
    const r = { ...x }
    for (const [k, v] of Object.entries(y)) if (!r[k] || r[k].cuando < v.cuando) r[k] = v
    return r
  }
  const fecha = (x: AvancePaso) => x.ultimas.at(-1)?.cuando ?? ''
  const pasos = Object.fromEntries(([1, 2, 3, 4] as Paso[]).map((n) => [n, fecha(b.pasos[n]) > fecha(a.pasos[n]) ? b.pasos[n] : a.pasos[n]])) as Progreso['pasos']
  const vistas = new Set(a.errores.map((e) => e.partida))
  return {
    version: 1, pasos,
    errores: [...a.errores, ...b.errores.filter((e) => !vistas.has(e.partida))].sort((x, y) => (x.cuando < y.cuando ? -1 : 1)).slice(-200),
    situaciones: masNuevo(a.situaciones, b.situaciones),
    lecciones: { ...b.lecciones, ...a.lecciones },
    practicas: masNuevo(a.practicas, b.practicas),
    vistos: [...new Set([...a.vistos, ...b.vistos])],
  }
}
