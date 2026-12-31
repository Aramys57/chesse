import { useSyncExternalStore } from 'react'

interface AvisoInstalar extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

let aviso: AvisoInstalar | null = null
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

/** El navegador avisa una sola vez, apenas abre, que la app se puede instalar: hay que guardar ese aviso. */
export function escucharInstalacion() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    aviso = e as AvisoInstalar
    avisar()
  })
  addEventListener('appinstalled', () => {
    aviso = null
    avisar()
  })
}

export const estaInstalada = () => matchMedia('(display-mode: standalone)').matches

export function useInstalar(): (() => void) | null {
  const a = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => aviso)
  if (!a) return null
  return () => {
    void a.prompt()
    aviso = null
    avisar()
  }
}
