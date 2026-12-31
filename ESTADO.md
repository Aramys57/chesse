# Estado de Chesse

Etapa 1 hecha (31/12/2026), a la espera del OK para seguir. No se pasa a la etapa 2 sin ese OK.

## Etapas

1. Tablero, partida libre con niveles y app instalable. **Hecha, falta probarla en el celu.**
2. Partida guiada, partida con red, botón de ayuda e hilo de la partida.
3. Devolución final y registro de errores.
4. Lecciones 1 a 4 y Situaciones.
5. Resto de las lecciones, aperturas, estilos y progreso con plan adaptado.

## Dónde está publicada

https://aramys57.github.io/chesse/ (GitHub Pages). Cada subida a `main` corre las pruebas y, si pasan, la publica sola.

## Decisiones

- Sin deshacer en la partida libre. «Confirmar cada jugada» es opcional.
- Sin reloj.
- Las tablas por repetición y por 50 jugadas se dan solas, aunque en un torneo haya que pedirlas.
- Cada partida guarda en qué jugadas la computadora se equivocó a propósito (`descuidos`), para la devolución de la etapa 3.

## Cuidado con

- El tablero (chessground) escucha los toques solo si nace sin `viewOnly`. Por eso `soloMirar` no puede cambiar después.
- En los efectos de React van llaves: `scrollTo` y `scrollIntoView` devuelven una promesa en los Chrome nuevos.
- Si se toca un número de `src/motor/niveles.ts`, hay que medir de nuevo con el torneo y corregir las descripciones.
- El código es público: ningún mail ni dato personal va en los archivos ni en los commits.
