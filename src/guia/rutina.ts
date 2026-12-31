import type { Paso } from '../analisis/fallas.ts'

/** La rutina, con las mismas palabras en toda la app. */
export const RUTINA: Record<Paso, { titulo: string; que: string; corto: string }> = {
  1: { titulo: '¿Qué cambió?', corto: 'Mirar qué cambió', que: 'Qué amenaza la última jugada del rival y qué dejó sin defender.' },
  2: { titulo: '¿Hay algo urgente?', corto: 'Buscar lo urgente', que: 'Jaques, capturas y amenazas: los tuyos y los de él.' },
  3: { titulo: '¿Cuál es mi plan?', corto: 'Tener un plan', que: 'Se arma mirando cuatro cosas: material, seguridad de los reyes, actividad de las piezas y peones. Si no se te ocurre nada, mejorá tu peor pieza.' },
  4: { titulo: 'Antes de soltar la pieza', corto: 'Pensar la respuesta', que: 'Si jugás esto, ¿qué te puede responder?' },
}
export const PASOS: Paso[] = [1, 2, 3, 4]
