# Chesse

Una app para aprender a pensar la partida de ajedrez. Funciona sin internet, en la compu y en el celu.

Se usa desde https://aramys57.github.io/chesse/ y se puede instalar.

Todo gira alrededor de una sola rutina: qué cambió, si hay algo urgente, cuál es mi plan y qué me puede responder.

- **Jugar**: partida guiada (pregunta en los momentos que importan), con red (frena solo antes de un error grave) y libre, con seis niveles.
- **Devolución**: la partida contada en capítulos, con tres momentos clave como máximo.
- **Situaciones**: 452 posiciones para resolver pensando.
- **Lecciones**: 20, cortas, y cada una termina en el tablero.
- **Aperturas y estilos**: tres aperturas explicadas por la idea.
- **Mi progreso**: qué sale, qué cuesta y qué conviene hacer hoy.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `src/ajedrez/` | Reglas (con chess.js) y textos en español |
| `src/motor/` | Conexión con Stockfish y cómo elige cada nivel |
| `src/analisis/` | Qué se detecta en el tablero: amenazas, qué se gana, por qué falla una jugada, planes, devolución |
| `src/guia/` | La rutina, las preguntas, las pistas y qué conviene hacer hoy |
| `src/contenido/` | Lecciones, aperturas y estilos |
| `src/pantallas/`, `src/componentes/` | Lo que se ve |
| `src/datos/` | Lo guardado en el equipo y las situaciones |
| `public/motor/` | Stockfish 19 liviano, de un solo hilo, sin modificar |
| `pruebas/` | Reglas, contenido, explicaciones y recorrido en el navegador |

## Comandos

- `npm install --ignore-scripts` y `npm run build`: compila en `dist/`.
- `npm test`: reglas, textos, lecciones, aperturas y situaciones, revisadas con el motor.
- `node pruebas/comprobar.ts 200 5`: compara las explicaciones con el motor en posiciones al azar.
- `node pruebas/recorrido.ts`: usa la app en Chrome como una persona (primero hay que compilar). Con un nombre atrás corre solo esa parte, por ejemplo `guiada` o `red,pasar`.
- `node pruebas/capturas.mjs`: saca fotos de todas las pantallas en `.tmp/capturas`.
- `node pruebas/torneo.ts 30 referencia`: hace jugar a los niveles entre ellos y mide sus errores.
- `node pruebas/armar/bajar.mjs`, `node pruebas/armar/situaciones.ts` (uno por tipo) y `node pruebas/armar/juntar.ts`: vuelven a generar las situaciones.
- `node pruebas/servidor.mjs`: abre lo compilado en `http://localhost:4180/chesse/`.

## Licencia

GPL 3 o posterior (ver `LICENSE`). Usa Stockfish.js 19.0.2 (GPL 3, [código](https://github.com/nmrugg/stockfish.js/tree/v19.0.2)), chessground (GPL 3 o posterior), piezas de Colin M.L. Burnett (GPL 2 o posterior), chess.js (BSD de 2 cláusulas), React (MIT), las letras Hanken Grotesk y Bricolage Grotesque (SIL OFL) y posiciones de la [base abierta de ejercicios de Lichess](https://database.lichess.org/#puzzles) (CC0).
