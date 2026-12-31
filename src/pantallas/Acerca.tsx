import { Volver } from '../componentes/Iconos.tsx'
import { ir } from '../rutas.ts'

const PARTES = [
  { que: 'Motor de ajedrez', quien: 'Stockfish 19, versión liviana de Stockfish.js', licencia: 'GPL 3', url: 'https://github.com/nmrugg/stockfish.js/tree/v19.0.2' },
  { que: 'Reglas', quien: 'chess.js, de Jeff Hlywa', licencia: 'BSD de 2 cláusulas', url: 'https://github.com/jhlywa/chess.js' },
  { que: 'Tablero', quien: 'chessground, de Lichess', licencia: 'GPL 3 o posterior', url: 'https://github.com/lichess-org/chessground' },
  { que: 'Dibujo de las piezas', quien: 'Colin M.L. Burnett', licencia: 'GPL 2 o posterior', url: 'https://en.wikipedia.org/wiki/User:Cburnett' },
  { que: 'Posiciones de las situaciones', quien: 'Base abierta de ejercicios de Lichess', licencia: 'CC0: libres, sin condiciones', url: 'https://database.lichess.org/#puzzles' },
  { que: 'Letras', quien: 'Hanken Grotesk y Bricolage Grotesque', licencia: 'SIL Open Font License', url: 'https://openfontlicense.org' },
  { que: 'Pantallas', quien: 'React, de Meta', licencia: 'MIT', url: 'https://github.com/facebook/react' },
]

export function Acerca() {
  return (
    <main className="acerca">
      <header className="barra">
        <button className="icono" onClick={() => ir('')} aria-label="Volver al inicio"><Volver /></button>
        <h1>Licencias y código</h1>
      </header>
      <p>Chesse es software libre, con licencia GPL 3 o posterior: cualquiera puede ver el código, usarlo y modificarlo, siempre que lo comparta con la misma licencia. No tiene garantía.</p>
      <p>
        {__CODIGO__ && <><a href={__CODIGO__}>Código de Chesse</a>. </>}
        <a href="motor/LICENCIA-GPL3.txt">Texto completo de la licencia</a>.
      </p>
      <h2>Hecha con</h2>
      <ul className="partes">
        {PARTES.map((p) => (
          <li key={p.que}>
            <strong>{p.que}</strong>
            <span><a href={p.url}>{p.quien}</a></span>
            <span className="tenue">{p.licencia}</span>
          </li>
        ))}
      </ul>
      <h2>Tus datos</h2>
      <p>Las partidas, el progreso y los ajustes quedan solo en este equipo. Chesse no los manda a ningún lado. Para llevarlos a otro equipo, guardá un archivo desde Ajustes.</p>
      <p className="tenue">Versión {__VERSION__}</p>
    </main>
  )
}
