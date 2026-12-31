// Sirve lo compilado en /chesse/, igual que GitHub Pages.
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' }

export function servir(puerto) {
  const s = createServer((req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    if (!ruta.startsWith('/chesse/')) return res.writeHead(404).end()
    const archivo = join(DIST, normalize(ruta.slice(8) || 'index.html'))
    if (!archivo.startsWith(DIST) || !statSync(archivo, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    createReadStream(archivo).pipe(res)
  })
  return new Promise((ok, mal) => s.on('error', mal).listen(puerto, '127.0.0.1', () => ok({ url: `http://localhost:${puerto}/chesse/`, cerrar: () => { s.closeAllConnections(); return new Promise((r) => s.close(r)) } })))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.argv[2] ?? 4180)
  await servir(puerto).then(
    (r) => console.log(`Chesse está andando en ${r.url}`),
    (e) => console.log(e.code === 'EADDRINUSE' ? 'Chesse ya estaba abierta en otra ventana. Esta la podés cerrar.' : e),
  )
}
