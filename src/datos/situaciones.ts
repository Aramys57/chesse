import type { PlanId } from '../analisis/planes.ts'
import type { Color } from '../ajedrez/reglas.ts'
import type { Objetivo } from './almacen.ts'

export type Tema = 'mate1' | 'mate2' | 'pasillo' | 'doble' | 'clavada' | 'descubierta' | 'suelta' | 'corona' | 'defender' | 'tranquila'
interface Base { id: string; fen: string; /** Última jugada, para marcarla. */ previa?: string; /** 1 fácil, 3 difícil. */ dif: 1 | 2 | 3 }
export interface SitJugada extends Base { tipo: 'jugada'; tema: Tema; buenas: string[]; linea: string[]; mate?: number }
export interface SitRival extends Base { tipo: 'rival'; /** Lo que haría el rival si no hacés nada. Vacía si no amenaza nada. */ linea: string[]; mate?: number; falsas: string[] }
export interface SitSegura extends Base { tipo: 'segura'; casilla: string; segura: boolean; /** Lo que pasa si la come. Vacía si nadie la ataca. */ linea: string[] }
export interface SitPlan extends Base { tipo: 'plan'; opciones: { id: PlanId; bien: boolean; linea: string[] }[] }
export interface SitJuego extends Base { tipo: 'ventaja' | 'defensa'; yo: Color; objetivo: Objetivo; nivel: number; titulo: string }
export type Situacion = SitJugada | SitRival | SitSegura | SitPlan | SitJuego
export type TipoSituacion = Situacion['tipo']

let cargadas: Promise<Situacion[]> | null = null
/** Van en un archivo aparte, para que la app abra rápido. */
export const leerSituaciones = (): Promise<Situacion[]> => (cargadas ??= import('./situaciones.json').then((m) => m.default as unknown as Situacion[]))
