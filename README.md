# Chesse

Una app para aprender a pensar la partida de ajedrez. Funciona sin internet, en la compu y en el celu.

Está hecha por etapas. Hoy tiene la partida libre, con seis niveles que se equivocan como una persona que recién empieza.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `src/ajedrez/` | Reglas (con chess.js) y textos en español |
| `src/motor/` | Conexión con Stockfish y cómo elige cada nivel |
| `src/pantallas/`, `src/componentes/` | Lo que se ve |
| `src/datos/` | Guardado en el equipo |
| `public/motor/` | Stockfish 19 liviano, de un solo hilo, sin modificar |
| `pruebas/` | Reglas, niveles y recorrido en el navegador |

## Comandos

- `npm install --ignore-scripts` y `npm run build`: compila en `dist/`.
- `npm test`: reglas y textos.
- `node pruebas/recorrido.ts`: usa la app en Chrome como una persona (primero hay que compilar).
- `node pruebas/torneo.ts 30 referencia`: hace jugar a los niveles entre ellos y mide sus errores.
- `node pruebas/servidor.mjs`: abre lo compilado en `http://localhost:4180/chesse/`.

## Licencia

GPL 3 o posterior (ver `LICENSE`). Usa Stockfish.js 19.0.2 (GPL 3, [código](https://github.com/nmrugg/stockfish.js/tree/v19.0.2)), chessground (GPL 3 o posterior), piezas de Colin M.L. Burnett (GPL 2 o posterior), chess.js (BSD de 2 cláusulas), React (MIT) y las letras Hanken Grotesk y Bricolage Grotesque (SIL OFL).
