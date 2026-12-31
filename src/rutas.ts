import { useSyncExternalStore } from 'react'

// La pantalla actual va en la dirección (#/partida), así el botón «atrás» de Android funciona como se espera.
const suscribir = (fn: () => void) => {
  addEventListener('hashchange', fn)
  return () => removeEventListener('hashchange', fn)
}
export const useRuta = () => useSyncExternalStore(suscribir, () => location.hash.replace(/^#\/?/, ''))
export const ir = (ruta: string) => void (location.hash = `#/${ruta}`)
/** Cambia de pantalla sin dejar la anterior en el historial. */
export function reemplazar(ruta: string) {
  history.replaceState(null, '', `#/${ruta}`)
  dispatchEvent(new HashChangeEvent('hashchange'))
}
