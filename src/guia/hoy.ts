// «¿Qué hago hoy?»: elige una sola actividad y dice por qué. Son reglas fijas, de la más urgente a la menos.
import { FALLAS, type Paso, type TipoFalla } from '../analisis/fallas.ts'
import { LECCIONES } from '../contenido/lecciones.ts'
import type { Partida } from '../datos/almacen.ts'
import { estadoDe, type Progreso } from '../datos/progreso.ts'
import { RUTINA } from './rutina.ts'

export interface Sugerencia { titulo: string; motivo: string; ruta: string; boton: string }

/** Qué lecciones y qué situaciones ayudan con cada error. */
const REMEDIO: Record<Exclude<TipoFalla, 'otra'>, { lecciones: string[]; situaciones: string }> = {
  mate: { lecciones: ['pasillo', 'pastor'], situaciones: 'rival' },
  amenaza: { lecciones: ['urgente', 'sueltas'], situaciones: 'rival' },
  dejada: { lecciones: ['valores', 'contar'], situaciones: 'segura' },
  destapada: { lecciones: ['contar', 'sueltas'], situaciones: 'segura' },
  respuesta: { lecciones: ['rutina', 'doble'], situaciones: 'segura' },
  oportunidad: { lecciones: ['sueltas', 'doble', 'clavada', 'descubierta'], situaciones: 'jugada' },
  matePerdido: { lecciones: ['urgente', 'pasillo', 'escalera'], situaciones: 'jugada/mate1+mate2+pasillo' },
}
const DE_PASO: Record<Paso, string> = { 1: 'rival', 2: 'jugada', 3: 'plan', 4: 'segura' }
export const nombreTipo: Record<string, string> = { jugada: '¿Qué jugás?', rival: '¿Qué quiere hacer el rival?', segura: '¿Esta pieza está segura?', plan: '¿Qué plan elegís?', ventaja: 'Tenés ventaja', defensa: 'Estás peor' }

export interface Repetido { tipo: Exclude<TipoFalla, 'otra'>; partidas: number; de: number }
/** Errores que aparecen en más de una de las últimas partidas con devolución. */
export function repetidos(p: Progreso): Repetido[] {
  const ultimas = [...new Set([...p.errores].reverse().map((e) => e.partida))].slice(0, 10)
  const por = new Map<Repetido['tipo'], Set<string>>()
  for (const e of p.errores) if (e.tipo !== 'otra' && ultimas.includes(e.partida)) por.set(e.tipo, (por.get(e.tipo) ?? new Set()).add(e.partida))
  return [...por].map(([tipo, s]) => ({ tipo, partidas: s.size, de: ultimas.length })).sort((a, b) => b.partidas - a.partidas)
}

const mismoDia = (iso: string | undefined, hoy: Date) => !!iso && new Date(iso).toDateString() === hoy.toDateString()

export function queHagoHoy(p: Progreso, partidas: Partida[], hoy = new Date()): Sugerencia {
  const leccion = (id: string, motivo: string): Sugerencia => ({ titulo: `Lección: ${LECCIONES.find((l) => l.id === id)!.titulo.toLowerCase()}`, motivo, ruta: `leccion/${id}`, boton: 'Ver la lección' })
  const situaciones = (tipo: string, motivo: string): Sugerencia => ({ titulo: `Situaciones: ${nombreTipo[tipo.split('/')[0]].toLowerCase()}`, motivo, ruta: `situaciones/${tipo}`, boton: 'Practicar' })
  const guiada = (motivo: string): Sugerencia => ({ titulo: 'Jugá una partida guiada', motivo, ruta: 'nueva', boton: 'Jugar' })
  const PREFIJO: Record<string, string[]> = { jugada: ['j-', 'c-'], rival: ['r-'], segura: ['s-'], plan: ['p-'] }
  const yaHoy = (tipo: string) => Object.entries(p.situaciones).filter(([id, s]) => PREFIJO[tipo.split('/')[0]]?.some((x) => id.startsWith(x)) && mismoDia(s.cuando, hoy)).length >= 5

  if (!p.lecciones.rutina) return leccion('rutina', partidas.length ? 'Son las cuatro preguntas que usa toda la app. Conviene empezar por ahí.' : 'Es la base de todo lo demás, y es corta.')
  const ultima = partidas[0]
  if (!ultima) return guiada('Ya viste la rutina. Ahora usala en una partida, con ayuda.')
  if (!ultima.devolucion && ultima.jugadas.length >= 8) return { titulo: 'Mirá la devolución de tu última partida', motivo: 'Todavía no la viste. Ahí se ve qué paso conviene practicar.', ruta: `devolucion/${ultima.id}`, boton: 'Ver la devolución' }

  for (const r of repetidos(p).filter((x) => x.partidas >= 2).slice(0, 2)) {
    const motivo = `Es lo que más se repite: ${FALLAS[r.tipo].corto.toLowerCase()}. Pasó en ${r.partidas} de tus últimas ${r.de} partidas con errores.`
    const falta = REMEDIO[r.tipo].lecciones.find((id) => !p.lecciones[id])
    if (falta) return leccion(falta, motivo)
    if (!yaHoy(REMEDIO[r.tipo].situaciones)) return situaciones(REMEDIO[r.tipo].situaciones, motivo)
  }
  if (ultima.devolucion?.practicar.titulo === 'Cerrar las partidas ganadas' && !Object.entries(p.practicas).some(([id, x]) => id.startsWith('v-') && mismoDia(x.cuando, hoy))) {
    return { titulo: 'Ganá una partida que ya tenés ganada', motivo: 'En la última estabas mucho mejor y se te escapó.', ruta: 'situaciones/ventaja', boton: 'Practicar' }
  }
  for (const n of [1, 2, 4, 3] as Paso[]) if (estadoDe(p.pasos[n]).estado === 'cuesta' && !yaHoy(DE_PASO[n])) return situaciones(DE_PASO[n], `De la rutina, lo que más te está costando es el paso ${n}: ${RUTINA[n].corto.toLowerCase()}.`)
  if (!mismoDia(ultima.fin, hoy)) return guiada('Hoy todavía no jugaste. Es donde se junta todo.')
  const sigue = LECCIONES.find((l) => !p.lecciones[l.id])
  if (sigue) return leccion(sigue.id, 'Es la que sigue en el orden sugerido.')
  return { titulo: 'Una tanda de situaciones', motivo: 'Vas bien. Cinco posiciones mezcladas para no perder el hábito.', ruta: 'situaciones/mezcla', boton: 'Practicar' }
}
