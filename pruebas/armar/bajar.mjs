// Lee los primeros MB de la base de ejercicios de Lichess (CC0) y se queda con los que sirven para principiantes.
import { zstdDecompressSync } from 'node:zlib'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
mkdirSync('.tmp', { recursive: true })
const F = '.tmp/tramo.zst'
if (!existsSync(F)) {
  const r = await fetch('https://database.lichess.org/lichess_db_puzzle.csv.zst', { headers: { Range: 'bytes=0-41943039' } })
  writeFileSync(F, Buffer.from(await r.arrayBuffer()))
}
const b = readFileSync(F)
console.log('bytes', b.length, 'inicio', b.subarray(0, 24).toString('hex'))
// El archivo viene en tramos independientes, cada uno con un aviso adelante que dice cuánto mide.
let p = 0, texto = '', n = 0, q = 0, tramos = 0
const sal = []
while (p + 12 < b.length && b.readUInt32LE(p) >>> 4 === 0x184d2a5) {
  const largo = b.readUInt32LE(p + 8), ini = p + 8 + b.readUInt32LE(p + 4)
  if (ini + largo > b.length) break
  texto += zstdDecompressSync(b.subarray(ini, ini + largo)).toString('latin1')
  p = ini + largo; tramos++
  const lineas = texto.split('\n'); texto = lineas.pop()
  for (const l of lineas) {
    n++
    const [id, fen, , rat, , pop, plays] = l.split(',')
    if (n === 1) { console.log(l); continue }
    if (+rat >= 400 && +rat <= 1300 && +pop >= 88 && +plays >= 300 && id && fen) { q++; sal.push(l) }
  }
}
writeFileSync('.tmp/lichess.csv', sal.join('\n'))
console.log({ tramos, leidos: n, elegidos: q })
