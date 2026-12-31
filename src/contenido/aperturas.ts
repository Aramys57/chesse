// Pocas aperturas, explicadas por la idea. pruebas/contenido.test.ts revisa con el motor que cada jugada sea buena.
import type { Color } from '../ajedrez/reglas.ts'

export interface JugadaApertura { uci: string; texto: string }
export interface Desvio { titulo: string; jugadas: string[]; texto: string }
export interface Apertura {
  id: string
  nombre: string
  lado: Color
  cuando: string
  idea: string
  busca: { vos: string; rival: string }
  linea: JugadaApertura[]
  plan: string[]
  cuidado: { titulo: string; jugadas: string[]; texto: string }
  desvios: Desvio[]
}

export const APERTURAS: Apertura[] = [
  {
    id: 'italiana', nombre: 'La Italiana', lado: 'w', cuando: 'Para jugar con blancas',
    idea: 'Peón al centro, caballo y alfil afuera, enroque. Todo apunta al centro y a f7, la casilla más floja del rival al principio.',
    busca: { vos: 'Tener las piezas afuera rápido y avanzar en el centro con peón a d4 cuando esté preparado.', rival: 'Hacer lo mismo del otro lado: sacar piezas, enrocar y aguantar el centro.' },
    linea: [
      { uci: 'e2e4', texto: 'Ocupás el centro y les abrís el camino al alfil y a la dama.' },
      { uci: 'e7e5', texto: 'El rival también ocupa el centro y te frena ese peón.' },
      { uci: 'g1f3', texto: 'Sale el caballo y ataca el peón de e5.' },
      { uci: 'b8c6', texto: 'Defiende el peón con una pieza que sale.' },
      { uci: 'f1c4', texto: 'El alfil apunta a f7. Ahora podés enrocar cuando quieras.' },
      { uci: 'f8c5', texto: 'El alfil rival hace lo mismo y apunta a f2.' },
      { uci: 'c2c3', texto: 'Prepara peón a d4: si te comen ahí, volvés a comer con un peón.' },
      { uci: 'g8f6', texto: 'Sale el otro caballo y ataca tu peón de e4.' },
      { uci: 'd2d3', texto: 'Defendés e4 y le abrís el camino al alfil de c1.' },
      { uci: 'd7d6', texto: 'El rival hace lo mismo.' },
      { uci: 'e1g1', texto: 'Tu rey queda a salvo y la torre entra en juego.' },
      { uci: 'e8g8', texto: 'Los dos enrocaron. Empieza el medio juego.' },
    ],
    plan: ['Torre a e1, para apoyar el centro.', 'El caballo de b1 viaja a d2, después a f1 y a g3, cerca del rey rival.', 'Cuando esté bien apoyado, peón a d4 para ganar espacio en el centro.'],
    cuidado: { titulo: 'No ataques antes de tiempo', jugadas: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'f3g5', 'd8g5'], texto: 'Saltar con el caballo a g5 para atacar f7 parece fuerte. Pero acá la dama de d8 llega a g5 y te lo come gratis. Antes de soltar la pieza, mirá quién ataca esa casilla.' },
    desvios: [
      { titulo: 'Si contesta peón a c5 (Siciliana)', jugadas: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'b1c3', 'g8f6', 'f1c4'], texto: 'La idea no cambia: caballos afuera, alfil afuera y enroque. El rival ataca el centro desde el costado.' },
      { titulo: 'Si contesta peón a e6 (Francesa)', jugadas: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'f1d3'], texto: 'Te deja poner dos peones en el centro. Tomá el lugar y defendé e4 con el caballo.' },
      { titulo: 'Si contesta peón a d5 (Escandinava)', jugadas: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'g1f3'], texto: 'Comés, y cuando la dama vuelve a comer, la atacás con el caballo. Sacás una pieza y él pierde tiempo moviendo la dama.' },
    ],
  },
  {
    id: 'contra-e4', nombre: 'Contra peón a e4: contestar e5', lado: 'b', cuando: 'Para jugar con negras contra 1. e4',
    idea: 'Ocupás tu parte del centro desde el primer momento y sacás las piezas a sus casillas naturales.',
    busca: { vos: 'Igualar: que el blanco no tenga más centro ni más piezas afuera que vos.', rival: 'Atacar e5, sacar piezas rápido y buscar f7.' },
    linea: [
      { uci: 'e2e4', texto: 'El blanco ocupa el centro.' },
      { uci: 'e7e5', texto: 'Vos también. Ahora su peón no puede avanzar.' },
      { uci: 'g1f3', texto: 'Ataca tu peón de e5. Paso 1 de la rutina: ¿qué cambió?' },
      { uci: 'b8c6', texto: 'Lo defendés sacando una pieza. Dos cosas en una jugada.' },
      { uci: 'f1c4', texto: 'El alfil apunta a f7.' },
      { uci: 'f8c5', texto: 'Tu alfil sale y también cuida que no salte a g5: tu dama mira esa casilla.' },
      { uci: 'c2c3', texto: 'Prepara peón a d4.' },
      { uci: 'g8f6', texto: 'Sale el caballo y ataca e4. Ya podés enrocar.' },
      { uci: 'd2d3', texto: 'Defiende e4.' },
      { uci: 'd7d6', texto: 'Defendés e5 y le abrís el camino al alfil de c8.' },
      { uci: 'e1g1', texto: 'El blanco enroca.' },
      { uci: 'e8g8', texto: 'Vos también. Quedaron parejos, y eso con negras está muy bien.' },
    ],
    plan: ['Sacar el alfil de c8, casi siempre a e6 o a g4.', 'Llevar una torre a e8 para apoyar e5.', 'Buscar el avance peón a d5 cuando esté bien defendido.'],
    cuidado: { titulo: 'El mate pastor', jugadas: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'], texto: 'Si aparece la dama en h5, no saques el caballo a f6 sin mirar: la dama come en f7 y es mate. Primero, peón a g6.' },
    desvios: [
      { titulo: 'Si saca la dama a h5', jugadas: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g7g6', 'h5f3', 'g8f6'], texto: 'Defendé e5 con el caballo, echá a la dama con peón a g6 y tapá con el otro caballo. Vos sacás piezas y él mueve siempre la misma.' },
      { titulo: 'Si juega alfil a b5 (Española)', jugadas: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6'], texto: 'Peón a a6 le pregunta al alfil qué quiere hacer. Después seguís igual: caballo, alfil, enroque.' },
      { titulo: 'Si juega peón a d4 (Escocesa)', jugadas: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6'], texto: 'Comé en d4. Él vuelve a comer con el caballo y vos sacás el tuyo atacando e4.' },
    ],
  },
  {
    id: 'contra-d4', nombre: 'Contra peón a d4: contestar d5', lado: 'b', cuando: 'Para jugar con negras contra 1. d4',
    idea: 'Ponés un peón firme en d5, lo apoyás con otro en e6 y sacás las piezas detrás. Es una posición sólida: cuesta que te ataquen rápido.',
    busca: { vos: 'Sostener d5, enrocar y más adelante discutir el centro con peón a c5.', rival: 'Presionar d5 con peón a c4 y con las piezas.' },
    linea: [
      { uci: 'd2d4', texto: 'El blanco ocupa el centro, esta vez con el peón de dama.' },
      { uci: 'd7d5', texto: 'Vos también. Le frenás el peón y no lo dejás avanzar a e4.' },
      { uci: 'c2c4', texto: 'Ataca tu peón de d5. Se llama gambito de Dama. Parece que regala un peón, pero casi siempre lo recupera.' },
      { uci: 'e7e6', texto: 'Defendés d5 con otro peón. Si come, comés con el peón y seguís teniendo centro.' },
      { uci: 'b1c3', texto: 'Suma otro atacante contra d5.' },
      { uci: 'g8f6', texto: 'Sumás otro defensor, sacando una pieza.' },
      { uci: 'c1g5', texto: 'El alfil clava tu caballo contra la dama: si se mueve, te come la dama.' },
      { uci: 'f8e7', texto: 'Ponés el alfil en el medio y el caballo deja de estar clavado. Ya podés enrocar.' },
      { uci: 'e2e3', texto: 'Le abre el camino al otro alfil.' },
      { uci: 'e8g8', texto: 'Tu rey queda a salvo.' },
      { uci: 'g1f3', texto: 'Sale la última pieza que le faltaba de ese lado.' },
      { uci: 'b8d7', texto: 'El caballo apoya al otro y prepara peón a c5.' },
    ],
    plan: ['Avanzar peón a c5 cuando esté listo, para discutir el centro.', 'Resolver el alfil de c8, que queda encerrado por el peón de e6. Es tu peor pieza: buscale una salida.', 'Poner una torre en la columna c, que suele abrirse.'],
    cuidado: { titulo: 'No te aferres al peón de c4', jugadas: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'e2e3', 'b7b5', 'a2a4', 'c7c6', 'a4b5', 'c6b5', 'd1f3'], texto: 'Si comés en c4 y después lo querés defender con peón a b5, el blanco lo rompe con peón a a4 y la dama a f3 ataca tu torre de a8. Perdés una pieza. Si comés, devolvelo tranquilo.' },
    desvios: [
      { titulo: 'Si saca el alfil a f4 (Londres)', jugadas: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'e7e6', 'g1f3', 'f8d6'], texto: 'Sacá las piezas igual. Alfil a d6 le ofrece cambiar su mejor alfil.' },
      { titulo: 'Si cambia en d5', jugadas: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c4d5', 'e6d5'], texto: 'Comé con el peón. Tu alfil de c8 queda libre, que era el que tenía problemas.' },
      { titulo: 'Si juega tranquilo, caballo a f3', jugadas: ['d2d4', 'd7d5', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1d3', 'c7c5'], texto: 'El mismo orden: caballo, peón a e6 y después peón a c5 para pelear el centro.' },
    ],
  },
]
export const aperturaDe = (id: string) => APERTURAS.find((a) => a.id === id)

export interface Estilo { id: string; nombre: string; que: string; ejemplo: { fen: string; abajo: Color; jugadas: string[]; texto: string }; cuando: string }
export const ESTILOS: Estilo[] = [
  {
    id: 'tactico', nombre: 'Táctico', que: 'Busca golpes concretos: jaques, capturas, ataques dobles. Calcula jugada por jugada.',
    ejemplo: { fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1', abajo: 'w', jugadas: ['b3b8', 'd7b8', 'd1d8'], texto: 'Paul Morphy, París, 1858. Entrega la dama para sacar al caballo de d7. Cuando el caballo la come, la torre da mate en d8.' },
    cuando: 'Sirve cuando el rey rival está expuesto o hay piezas sueltas.',
  },
  {
    id: 'posicional', nombre: 'Posicional', que: 'Mejora de a poco: busca buenas casillas, cuida los peones y le va quitando lugar al rival.',
    ejemplo: { fen: 'r2q1rk1/pp3ppp/2np4/4p3/4P3/2NP4/PPP2PPP/R2Q1RK1 w - - 0 1', abajo: 'w', jugadas: ['c3d5'], texto: 'Caballo a d5. Ningún peón negro lo puede echar de ahí, y llega a ocho casillas. No amenaza mate ni gana nada ya. Simplemente queda mejor que cualquier pieza rival.' },
    cuando: 'Sirve cuando no hay nada urgente y las posiciones son cerradas o tranquilas.',
  },
  {
    id: 'agresivo', nombre: 'Agresivo', que: 'Va hacia el rey rival, aunque tenga que arriesgar o entregar piezas.',
    ejemplo: { fen: 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', abajo: 'w', jugadas: ['f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5'], texto: 'El mate de Legal. El blanco entrega la dama. Si el rival la come, tres piezas chicas dan mate. Ojo: el rival se equivocó al comer la dama.' },
    cuando: 'Sirve cuando tenés más piezas cerca del rey rival que él para defenderlo. Si no, el ataque se vuelve en contra.',
  },
  {
    id: 'defensivo', nombre: 'Defensivo', que: 'Primero anula lo que quiere el rival. Espera a que se equivoque y aprovecha.',
    ejemplo: { fen: '4r1k1/5ppp/p7/1p6/8/1P6/P1R2PPP/6K1 w - - 0 1', abajo: 'w', jugadas: ['g2g3'], texto: 'La torre negra amenaza mate del pasillo en e1. Peón a g3 le da una salida al rey y la amenaza desaparece. Una jugada chiquita que evita perder.' },
    cuando: 'Sirve cuando estás peor, o cuando el rival ataca sin tener todo listo.',
  },
]
