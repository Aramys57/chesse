# Estado de Chesse

Versión 1.0.0 (31/12/2026): las cinco etapas están hechas. Se hicieron de corrido, por pedido del dueño.

## Etapas

1. Tablero, partida libre con niveles y app instalable. **Hecha.**
2. Partida guiada, partida con red, botón de ayuda e hilo de la partida. **Hecha.**
3. Devolución final y registro de errores. **Hecha.**
4. Lecciones 1 a 4 y Situaciones. **Hecha.**
5. Resto de las lecciones, aperturas, estilos y progreso con plan adaptado. **Hecha.**

Falta probarla en un celu de verdad: hasta ahora se probó en Chrome imitando un celu.

## Dónde está publicada

https://aramys57.github.io/chesse/ (GitHub Pages). Cada subida a `main` corre las pruebas y, si pasan, la publica sola.

## Decisiones

- Sin deshacer en la partida libre. «Confirmar cada jugada» es opcional.
- Sin reloj.
- Las tablas por repetición y por 50 jugadas se dan solas, aunque en un torneo haya que pedirlas.
- Cada partida guarda en qué jugadas la computadora se equivocó a propósito (`descuidos`).
- Nunca se explica algo no comprobado. Si no se reconoce el motivo, se muestra en el tablero lo que pasa después.
- La ayuda baja con tres respuestas buenas seguidas y sube con dos malas, por cada paso de la rutina. Las situaciones cuentan para el progreso, pero no cambian la ayuda.

## Cuidado con

- El tablero (chessground) escucha los toques solo si nace sin `viewOnly`. Por eso `soloMirar` no puede cambiar después.
- En los efectos de React van llaves: `scrollTo` y `scrollIntoView` devuelven una promesa en los Chrome nuevos.
- Si se toca un número de `src/motor/niveles.ts`, hay que medir de nuevo con el torneo y corregir las descripciones.
- El código es público: ningún mail ni dato personal va en los archivos ni en los commits.
- Una posición imposible (el que no mueve está en jaque) cierra el motor. Hay una prueba que lo revisa en todo el contenido.
- Si se toca `src/analisis/`, correr `node pruebas/comprobar.ts 200 5` y mirar la lista de malas: tienen que ser pocas y discutibles, nunca falsas.
