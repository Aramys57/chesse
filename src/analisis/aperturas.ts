// Nombres de las aperturas más comunes, por sus primeras jugadas. Gana la coincidencia más larga.
const LIBRO: [string, string][] = [
  ['e2e4 e7e5 g1f3 b8c6 f1c4', 'Italiana'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'Italiana, con la defensa de los Dos Caballos'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5', 'Española'],
  ['e2e4 e7e5 g1f3 b8c6 d2d4', 'Escocesa'],
  ['e2e4 e7e5 g1f3 b8c6 b1c3 g8f6', 'de los Cuatro Caballos'],
  ['e2e4 e7e5 g1f3 g8f6', 'defensa Petrov'],
  ['e2e4 e7e5 g1f3 d7d6', 'defensa Philidor'],
  ['e2e4 e7e5 f2f4', 'gambito de Rey'],
  ['e2e4 e7e5 b1c3', 'Vienesa'],
  ['e2e4 e7e5 f1c4', 'apertura de Alfil'],
  ['e2e4 c7c5', 'defensa Siciliana'],
  ['e2e4 e7e6', 'defensa Francesa'],
  ['e2e4 c7c6', 'defensa Caro-Kann'],
  ['e2e4 d7d5', 'defensa Escandinava'],
  ['e2e4 g8f6', 'defensa Alekhine'],
  ['e2e4 d7d6', 'defensa Pirc'],
  ['e2e4 g7g6', 'defensa Moderna'],
  ['d2d4 d7d5 c2c4', 'gambito de Dama'],
  ['d2d4 d7d5 c2c4 e7e6', 'gambito de Dama rehusado'],
  ['d2d4 d7d5 c2c4 d5c4', 'gambito de Dama aceptado'],
  ['d2d4 d7d5 c2c4 c7c6', 'defensa Eslava'],
  ['d2d4 d7d5 c1f4', 'sistema Londres'],
  ['d2d4 d7d5 g1f3 g8f6 c1f4', 'sistema Londres'],
  ['d2d4 f7f5', 'defensa Holandesa'],
  ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7', 'defensa India de Rey'],
  ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'defensa Nimzoindia'],
  ['c2c4', 'apertura Inglesa'],
  ['g1f3', 'apertura Réti'],
  ['f2f4', 'apertura Bird'],
]
export function nombreApertura(jugadas: readonly string[]): string | null {
  const s = jugadas.join(' ') + ' '
  return LIBRO.filter(([l]) => s.startsWith(l + ' ')).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? null
}
