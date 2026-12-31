// Habla con Stockfish en su idioma (UCI). No sabe si del otro lado hay un Worker del navegador o un proceso de Node:
// así las pruebas y la app usan exactamente el mismo código.

export interface Candidata {
  /** Jugada en formato e2e4 */
  uci: string
  /** Valor para el que mueve, en centésimos de peón. Un mate vale ±(MATE - jugadas). */
  valor: number
  /** Jugadas hasta el mate: positivo si lo da el que mueve, negativo si lo recibe. */
  mate: number | null
  /** Lo que el motor espera que pase después, empezando por esta jugada. */
  linea: string[]
}

export const MATE = 100_000

export interface Canal {
  enviar(linea: string): void
  alRecibir(fn: (linea: string) => void): void
  /** Avisa si el motor se cae. Opcional: en las pruebas alcanza con que el proceso termine. */
  alFallar?(fn: (e: Error) => void): void
  cerrar(): void
}

export interface Pedido {
  fen?: string
  jugadas: readonly string[]
  profundidad: number
  /** Cuántas jugadas distintas comparar. */
  variantes: number
  /** Tope de tiempo en milésimas, para celulares lentos. */
  tope?: number
}

export class Uci {
  #cola: Promise<unknown> = Promise.resolve()
  #oyente: ((linea: string) => void) | null = null
  #listo: Promise<void>

  #falla: Error | null = null
  #alFallar: ((e: Error) => void) | null = null
  private canal: Canal

  constructor(canal: Canal) {
    this.canal = canal
    canal.alRecibir((texto) => {
      for (const linea of texto.split('\n')) if (linea) this.#oyente?.(linea.trim())
    })
    canal.alFallar?.((e) => {
      this.#falla = e
      this.#alFallar?.(e)
    })
    this.#listo = this.#esperar('uciok', ['uci']).then(() => this.#esperar('readyok', ['setoption name Hash value 16', 'isready'])).then(() => undefined)
    this.#cola = this.#listo
  }

  get listo() { return this.#listo }

  #esperar(fin: string, envios: string[], alPasar?: (linea: string) => void): Promise<string> {
    return new Promise((ok, mal) => {
      if (this.#falla) return mal(this.#falla)
      this.#alFallar = mal
      this.#oyente = (linea) => {
        if (linea.startsWith(fin)) {
          this.#oyente = null
          this.#alFallar = null
          ok(linea)
        } else alPasar?.(linea)
      }
      for (const e of envios) this.canal.enviar(e)
    })
  }

  /** Los pedidos van de a uno: si llegan dos, el segundo espera. */
  evaluar(p: Pedido): Promise<Candidata[]> {
    const tarea = this.#cola.then(async () => {
      const porVariante = new Map<number, { profundidad: number; candidata: Candidata }>()
      await this.#esperar(
        'bestmove',
        [
          `setoption name MultiPV value ${p.variantes}`,
          `position ${p.fen ? `fen ${p.fen}` : 'startpos'}${p.jugadas.length ? ` moves ${p.jugadas.join(' ')}` : ''}`,
          `go depth ${p.profundidad}${p.tope ? ` movetime ${p.tope}` : ''}`,
        ],
        (linea) => {
          const leida = leerInfo(linea)
          if (leida) porVariante.set(leida.variante, leida)
        },
      )
      // Si se cortó por tiempo, una jugada puede figurar dos veces: vale la que se miró más a fondo.
      const porJugada = new Map<string, { profundidad: number; candidata: Candidata }>()
      for (const v of porVariante.values()) {
        const previa = porJugada.get(v.candidata.uci)
        if (!previa || previa.profundidad < v.profundidad) porJugada.set(v.candidata.uci, v)
      }
      return [...porJugada.values()].map((v) => v.candidata).sort((a, b) => b.valor - a.valor)
    })
    this.#cola = tarea.catch(() => undefined)
    return tarea
  }

  /** La jugada que Stockfish haría por su cuenta, con sus propios ajustes de fuerza. Solo para comparar en las pruebas. */
  jugadaPropia(jugadas: readonly string[], opciones: string[], limite: string): Promise<string> {
    const tarea = this.#cola.then(async () => {
      const fin = await this.#esperar('bestmove', [...opciones.map((o) => `setoption name ${o}`), `position startpos moves ${jugadas.join(' ')}`, `go ${limite}`])
      return fin.split(' ')[1]
    })
    this.#cola = tarea.catch(() => undefined)
    return tarea
  }

  nuevaPartida() {
    this.#cola = this.#cola.then(() => this.#esperar('readyok', ['ucinewgame', 'isready']))
  }

  cerrar() { this.canal.cerrar() }
}

export function leerInfo(linea: string): { variante: number; profundidad: number; candidata: Candidata } | null {
  if (!linea.startsWith('info ') || linea.includes('upperbound') || linea.includes('lowerbound')) return null
  const partes = linea.split(' ')
  const iPv = partes.indexOf('pv')
  const iScore = partes.indexOf('score')
  if (iPv < 0 || iScore < 0) return null
  const numero = (clave: string, si: number) => {
    const i = partes.indexOf(clave)
    return i < 0 ? si : Number(partes[i + 1])
  }
  const linea2 = partes.slice(iPv + 1)
  const n = Number(partes[iScore + 2])
  const esMate = partes[iScore + 1] === 'mate'
  return {
    variante: numero('multipv', 1),
    profundidad: numero('depth', 0),
    candidata: {
      uci: linea2[0],
      linea: linea2,
      mate: esMate ? n : null,
      valor: esMate ? (n > 0 ? MATE - n : -MATE - n) : n,
    },
  }
}
