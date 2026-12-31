// Stockfish en el navegador. Corre en un Worker (un hilo aparte), así la pantalla nunca se traba mientras piensa.
import { type Canal, type Candidata, type Pedido, Uci } from './uci.ts'

const ESPERA = 25_000

function canalNavegador(): Canal {
  const obrero = new Worker(new URL('motor/stockfish-19-lite-single.js', document.baseURI))
  return {
    enviar: (l) => obrero.postMessage(l),
    alRecibir: (fn) => {
      obrero.onmessage = (e) => typeof e.data === 'string' && fn(e.data)
    },
    alFallar: (fn) => {
      obrero.onerror = (e) => fn(new Error(e.message || 'El motor no pudo arrancar'))
    },
    cerrar: () => obrero.terminate(),
  }
}

let actual: Uci | null = null

/** Conviene llamarla apenas abre la app: así la primera respuesta no tarda. */
export function prepararMotor() {
  actual ??= new Uci(canalNavegador())
  actual.listo.catch(() => descartar())
}

function descartar() {
  actual?.cerrar()
  actual = null
}

/** Si el motor se cae o no contesta, lo descarta y avisa. El próximo pedido arranca uno nuevo. */
export async function evaluar(p: Pedido): Promise<Candidata[]> {
  prepararMotor()
  let reloj: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      actual!.evaluar(p),
      new Promise<never>((_, mal) => {
        reloj = setTimeout(() => mal(new Error('El motor no contestó a tiempo')), ESPERA)
      }),
    ])
  } catch (e) {
    descartar()
    throw e
  } finally {
    clearTimeout(reloj)
  }
}

export function motorPartidaNueva() {
  prepararMotor()
  actual!.nuevaPartida()
}
