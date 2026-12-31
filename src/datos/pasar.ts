// Pasar los datos de un equipo a otro con un archivo. Al traer, se junta con lo que ya hay: no se borra nada.
import { armar } from '../ajedrez/reglas.ts'
import { guardarPartida, leerPartidas, type Partida } from './almacen.ts'
import { juntar, type Progreso, progresoNuevo } from './progreso.ts'

interface Archivo { app: 'chesse'; version: 1; cuando: string; partidas: Partida[]; progreso: Progreso }

export async function exportar(progreso: Progreso): Promise<string> {
  const a: Archivo = { app: 'chesse', version: 1, cuando: new Date().toISOString(), partidas: await leerPartidas(), progreso }
  return JSON.stringify(a)
}

const esPartida = (p: unknown): p is Partida => {
  const x = p as Partida
  if (!x || typeof x.id !== 'string' || !Array.isArray(x.jugadas) || !x.final || typeof x.fin !== 'string' || (x.yo !== 'w' && x.yo !== 'b') || !(x.nivel >= 1 && x.nivel <= 6)) return false
  try { armar(x.jugadas, x.fen); return true } catch { return false }
}

/** Lee el archivo y tira un error en palabras simples si no sirve. */
export function abrirArchivo(texto: string): Archivo {
  let a: Partial<Archivo>
  try { a = JSON.parse(texto) as Partial<Archivo> } catch { throw new Error('Ese archivo no es de Chesse, o está dañado.') }
  if (a?.app !== 'chesse' || !Array.isArray(a.partidas)) throw new Error('Ese archivo no es de Chesse.')
  if (a.version !== 1) throw new Error('Ese archivo es de una versión más nueva. Actualizá Chesse en este equipo y probá de nuevo.')
  const n = progresoNuevo()
  const p = a.progreso
  const progreso: Progreso = p && typeof p === 'object' ? { ...n, ...p, pasos: { ...n.pasos, ...p.pasos } } : n
  return { app: 'chesse', version: 1, cuando: String(a.cuando ?? ''), partidas: a.partidas.filter(esPartida), progreso }
}

/** Devuelve cuántas partidas eran nuevas y el progreso ya juntado. */
export async function traer(a: Archivo, mio: Progreso): Promise<{ nuevas: number; progreso: Progreso }> {
  const hay = new Map((await leerPartidas()).map((p) => [p.id, p]))
  let nuevas = 0
  for (const p of a.partidas) {
    const mia = hay.get(p.id)
    if (!mia) nuevas++
    if (!mia || (p.devolucion && !mia.devolucion)) await guardarPartida(p)
  }
  return { nuevas, progreso: juntar(mio, a.progreso) }
}
