import { spawn } from 'node:child_process'
import { copyFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Canal } from '../src/motor/uci.ts'

const NOMBRE = 'stockfish-19-lite-single'

// Stockfish está escrito en el formato viejo de Node (CommonJS) y este proyecto usa el nuevo.
// Se prueba una copia idéntica en una carpeta que Node lee en el formato viejo.
export function prepararCopia(): string {
  const raiz = fileURLToPath(new URL('..', import.meta.url))
  const copia = join(raiz, '.tmp', 'motor')
  const peso = (ruta: string) => statSync(ruta, { throwIfNoEntry: false })?.size
  const original = join(raiz, 'public', 'motor', NOMBRE)
  if (['js', 'wasm'].every((x) => peso(`${original}.${x}`) === peso(join(copia, `${NOMBRE}.${x}`)))) return join(copia, `${NOMBRE}.js`)
  mkdirSync(copia, { recursive: true })
  writeFileSync(join(copia, 'package.json'), '{"type":"commonjs"}')
  for (const ext of ['js', 'wasm']) copyFileSync(`${original}.${ext}`, join(copia, `${NOMBRE}.${ext}`))
  return join(copia, `${NOMBRE}.js`)
}
let ruta: string | null = null

/** El mismo archivo de Stockfish que usa la app, corriendo en Node. */
export function canalNode(): Canal {
  ruta ??= prepararCopia()
  const hijo = spawn(process.execPath, [ruta], { stdio: ['pipe', 'pipe', 'inherit'] })
  let resto = ''
  return {
    enviar: (l) => void hijo.stdin.write(l + '\n'),
    alRecibir: (fn) =>
      void hijo.stdout.on('data', (d) => {
        const lineas = (resto + String(d)).split('\n')
        resto = lineas.pop()!
        for (const l of lineas) fn(l)
      }),
    alFallar: (fn) => void hijo.on('exit', () => fn(new Error('El motor se cerró solo'))),
    cerrar: () => void hijo.kill(),
  }
}
