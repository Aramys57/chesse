// Lecciones cortas: una idea, un ejemplo en el tablero y enseguida a usarla. pruebas/contenido.test.ts revisa con el
// motor cada jugada y cada cosa que se afirma acá.
import type { Color } from '../ajedrez/reglas.ts'
import type { Objetivo } from '../datos/almacen.ts'
import type { Tema, TipoSituacion } from '../datos/situaciones.ts'

export interface PreguntaLeccion {
  /** Casillas correctas, si se contesta tocando el tablero. */
  tocar?: string[]
  opciones?: { texto: string; bien: boolean }[]
  bien: string
  mal: string
}
export interface PasoLeccion {
  texto: string
  /** Posición nueva. Si falta, sigue la anterior. */
  fen?: string
  /** Jugadas que se hacen al llegar a este paso. */
  jugadas?: string[]
  /** «g:e2e4» flecha verde, «r:d5» círculo rojo, «b:» azul. */
  marcas?: string[]
  pregunta?: PreguntaLeccion
}
export type PracticaLeccion =
  | { tipo: 'juego'; fen: string; yo: Color; nivel: number; objetivo: Objetivo; consigna: string }
  | { tipo: 'situaciones'; de: TipoSituacion; temas?: Tema[]; consigna: string }
  | { tipo: 'guiada'; consigna: string }
export interface Leccion { id: string; grupo: number; titulo: string; idea: string; abajo: Color; pasos: PasoLeccion[]; practica: PracticaLeccion }

export const GRUPOS: { n: number; titulo: string; que: string }[] = [
  { n: 1, titulo: 'La rutina de pensamiento', que: 'Las cuatro preguntas que vas a usar en toda la app.' },
  { n: 2, titulo: 'No regalar piezas', que: 'Cuánto valen, quién las ataca y quién las defiende.' },
  { n: 3, titulo: 'Tácticas básicas', que: 'Ataque doble, clavada y ataque a la descubierta.' },
  { n: 4, titulo: 'Mates y cómo cerrar', que: 'Terminar lo que ya tenés ganado.' },
  { n: 5, titulo: 'Cómo salir en la apertura', que: 'Centro, piezas afuera y rey seguro.' },
  { n: 6, titulo: 'Armar un plan', que: 'Qué mirar cuando no hay nada urgente.' },
  { n: 7, titulo: 'Peones y finales', que: 'Cuando quedan pocas piezas.' },
]

const INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const LECCIONES: Leccion[] = [
  {
    id: 'rutina', grupo: 1, titulo: 'Las cuatro preguntas', idea: 'Antes de cada jugada, siempre las mismas cuatro preguntas.', abajo: 'w',
    pasos: [
      { fen: 'r1bqkb1r/pppp1pp1/2n2n1p/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 2 5', marcas: ['b:g8f6'], texto: 'Jugás con blancas. El rival acaba de mover su caballo a f6. Vamos a pensar esta jugada juntos, paso a paso.' },
      { texto: 'Paso 1: ¿qué cambió? Mirá adónde llega ahora ese caballo.', pregunta: { tocar: ['e4'], bien: 'Eso. El caballo ataca tu peón de e4, y nadie lo defiende.', mal: 'Seguí los saltos del caballo de f6: llega a tu peón de e4, que no tiene defensa.' } },
      { marcas: ['r:f6e4'], texto: 'Paso 2: ¿hay algo urgente? Jaques, capturas y amenazas, tuyos y de él. Vos podrías comer el peón de e5 con el caballo, pero el caballo de c6 te lo come. Lo urgente es tu peón de e4.' },
      { marcas: ['b:b1c3', 'b:d2d3', 'b:f1e1'], texto: 'Paso 3: ¿cuál es mi plan? Estás en la apertura: querés sacar piezas. Hay jugadas que defienden el peón y además ayudan al plan. Por ejemplo, peón a d3: defiende e4 y le abre el camino al alfil de c1.' },
      { jugadas: ['d2d3'], marcas: ['g:d3e4'], texto: 'Paso 4: antes de soltar la pieza, ¿qué me puede responder? Con el peón en d3, si el caballo come en e4, vos lo comés. Nada se rompe. Ahora sí, jugala.' },
      { texto: 'No hace falta hacer todo esto en todas las jugadas con el mismo esfuerzo. Con la práctica sale solo. La app te lo va a preguntar en los momentos que importan, y cada vez menos.' },
    ],
    practica: { tipo: 'guiada', consigna: 'Jugá una partida guiada. Te voy haciendo las preguntas.' },
  },
  {
    id: 'urgente', grupo: 1, titulo: 'Jaques, capturas y amenazas', idea: 'Primero lo que obliga al rival a contestar.', abajo: 'w',
    pasos: [
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4', texto: 'Hay tres clases de jugadas que se miran antes que las demás: los jaques (atacan al rey), las capturas (comen algo) y las amenazas (quieren comer algo en la próxima).' },
      { texto: 'Se miran primero porque obligan al rival a contestar. Buscá un jaque de tu dama que gane la partida. ¿En qué casilla cae?', pregunta: { tocar: ['f7'], bien: 'Exacto: dama a f7.', mal: 'Es en f7. Ahí apuntan tu dama y tu alfil, y solo el rey la defiende.' } },
      { jugadas: ['h5f7'], texto: 'Es jaque mate. El rey no puede comer la dama porque la defiende el alfil de c4, y no tiene adónde ir.' },
      { texto: 'Mirar los jaques no quiere decir jugarlos siempre. Quiere decir no olvidarse de mirarlos. Lo mismo con los del rival: él también los tiene.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['mate1', 'suelta'], consigna: 'Mirá jaques, capturas y amenazas en estas posiciones.' },
  },
  {
    id: 'valores', grupo: 2, titulo: 'Cuánto vale cada pieza', idea: 'Los puntos te dicen si un cambio conviene.', abajo: 'w',
    pasos: [
      { fen: '6k1/5ppp/3p4/4n3/8/8/5PPP/4R1K1 w - - 0 1', texto: 'Peón, 1 punto. Caballo y alfil, 3. Torre, 5. Dama, 9. El rey no tiene precio: si cae, se termina.' },
      { marcas: ['b:e1e5'], texto: 'Tu torre puede comer el caballo de e5. Pero el peón de d6 lo defiende. ¿Te conviene?', pregunta: { opciones: [{ texto: 'Sí, gano un caballo', bien: false }, { texto: 'No, pierdo más de lo que gano', bien: true }], bien: 'Bien. Comés 3 puntos y te comen 5.', mal: 'Fijate en la vuelta: comés un caballo (3), pero el peón te come la torre (5).' } },
      { jugadas: ['e1e5', 'd6e5'], texto: 'Así queda: vos ganaste 3 y el rival ganó 5. Antes de comer, contá siempre las dos partes.' },
      { texto: 'Los puntos son una guía, no una ley. Un jaque mate vale más que cualquier cuenta.' },
    ],
    practica: { tipo: 'situaciones', de: 'segura', consigna: 'Decidí si cada pieza está segura.' },
  },
  {
    id: 'contar', grupo: 2, titulo: 'Atacantes y defensores', idea: 'Contá cuántas atacan y cuántas defienden.', abajo: 'w',
    pasos: [
      { fen: '3r2k1/5ppp/8/3n4/8/1B6/5PPP/3R2K1 w - - 0 1', texto: 'El caballo negro de d5 está en el medio. ¿Cuántas piezas tuyas lo atacan?', pregunta: { opciones: [{ texto: 'Una', bien: false }, { texto: 'Dos', bien: true }, { texto: 'Tres', bien: false }], bien: 'Dos: el alfil de b3 y la torre de d1.', mal: 'Son dos: el alfil de b3 en diagonal y la torre de d1 en línea recta.' } },
      { marcas: ['g:b3d5', 'g:d1d5', 'r:d8d5'], texto: 'Lo atacan dos y lo defiende una sola: la torre de d8. Cuando atacás con más piezas de las que defienden, muchas veces se puede comer.' },
      { jugadas: ['b3d5', 'd8d5', 'd1d5'], texto: 'Empezá comiendo con la pieza que menos vale. Alfil come caballo, torre come alfil, torre come torre. Diste un alfil y te llevaste un caballo y una torre.' },
      { fen: '3r2k1/5ppp/2p5/3n4/8/1B6/5PPP/3R2K1 w - - 0 1', marcas: ['r:c6d5', 'r:d8d5'], texto: 'Ahora hay un peón en c6. Lo atacan dos y lo defienden dos. Si comés con el alfil, el peón te come. Es un cambio parejo: 3 por 3. No ganás nada.' },
      { texto: 'La misma cuenta sirve para tus piezas. Si al rival le salen más atacantes que a vos defensores, tu pieza está en peligro.' },
    ],
    practica: { tipo: 'situaciones', de: 'segura', consigna: 'Contá atacantes y defensores.' },
  },
  {
    id: 'sueltas', grupo: 2, titulo: 'Piezas sueltas', idea: 'Una pieza sin defensa es un blanco fácil.', abajo: 'w',
    pasos: [
      { fen: 'r1bqk2r/pppp1ppp/2n5/2b1p3/4n3/3P1N2/PPP1BPPP/RNBQ1RK1 w kq - 0 6', texto: 'Una pieza está suelta cuando ninguna compañera la defiende. Las sueltas son las que más se pierden.' },
      { texto: 'Hay una pieza negra suelta que podés comer ya. ¿Cuál es?', pregunta: { tocar: ['e4'], bien: 'El caballo de e4. Nadie lo defiende y tu peón de d3 lo ataca.', mal: 'Es el caballo de e4: tu peón de d3 lo ataca en diagonal y nadie lo defiende.' } },
      { jugadas: ['d3e4'], texto: 'Ganaste un caballo por nada. No hizo falta ninguna genialidad, solo mirar.' },
      { texto: 'Hacé lo mismo con las tuyas: antes de mover, fijate si alguna queda suelta. Si queda, que por lo menos nadie la pueda atacar.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['suelta'], consigna: 'Encontrá qué se puede comer.' },
  },
  {
    id: 'doble', grupo: 3, titulo: 'El ataque doble', idea: 'Una pieza ataca dos cosas a la vez. El rival salva una sola.', abajo: 'w',
    pasos: [
      { fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w q - 0 1', texto: 'Tu caballo está en d5. Buscá un salto que ataque dos cosas a la vez.', pregunta: { tocar: ['c7'], bien: 'Sí: en c7 come un peón, da jaque y ataca la torre.', mal: 'Es c7. Desde ahí el caballo ataca al rey de e8 y a la torre de a8.' } },
      { jugadas: ['d5c7'], marcas: ['g:c7e8', 'g:c7a8'], texto: 'El rey está en jaque y tiene que moverse. No le queda tiempo para salvar la torre.' },
      { jugadas: ['e8d7', 'c7a8'], texto: 'Te llevás la torre. Eso es un ataque doble. El caballo es el que mejor lo hace, pero lo puede hacer cualquier pieza, también un peón.' },
      { texto: 'Para encontrarlos, buscá dos blancos: el rey, piezas sueltas o piezas que valen más que la tuya. Después preguntate desde qué casilla se atacan los dos.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['doble'], consigna: 'En estas posiciones hay ataques dobles.' },
  },
  {
    id: 'clavada', grupo: 3, titulo: 'La clavada', idea: 'Una pieza no se puede mover porque deja algo peor atrás.', abajo: 'w',
    pasos: [
      { fen: '4k3/ppp2ppp/2n5/1B6/3P4/8/PPP2PPP/6K1 w - - 0 1', marcas: ['b:b5e8'], texto: 'Mirá la diagonal de tu alfil: primero está el caballo de c6 y atrás el rey. Si el caballo se mueve, el rey queda en jaque. Eso está prohibido. El caballo está clavado.' },
      { texto: 'Una pieza clavada no se puede escapar. Entonces, atacala otra vez. ¿Qué peón la puede atacar?', pregunta: { tocar: ['d4', 'd5'], bien: 'El peón de d4, avanzando a d5.', mal: 'Es el de d4: si avanza a d5, ataca al caballo en diagonal.' } },
      { jugadas: ['d4d5'], marcas: ['g:d5c6'], texto: 'El caballo no se puede ir. En la próxima lo comés con un peón.' },
      { texto: 'También hay clavadas contra la dama. En ese caso la pieza sí se puede mover, pero sale caro.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['clavada'], consigna: 'Buscá piezas que no se puedan mover.' },
  },
  {
    id: 'descubierta', grupo: 3, titulo: 'El ataque a la descubierta', idea: 'Una pieza se corre y la de atrás ataca.', abajo: 'w',
    pasos: [
      { fen: '4k3/pp3ppp/q7/8/4N3/8/PPP2PPP/4R1K1 w - - 0 1', marcas: ['b:e1e4'], texto: 'Tu torre de e1 apunta al rey negro, pero tu propio caballo la tapa. Si el caballo se corre, la torre da jaque.' },
      { texto: 'Y como el rey tiene que contestar el jaque, el caballo puede hacer lo que quiera. ¿Adónde lo llevarías para atacar la dama?', pregunta: { tocar: ['c5'], bien: 'Eso: caballo a c5. Ataca la dama y destapa el jaque.', mal: 'Es c5. Desde ahí el caballo ataca la dama de a6.' } },
      { jugadas: ['e4c5'], marcas: ['g:e1e8', 'g:c5a6'], texto: 'La torre da jaque y el caballo ataca la dama. El rival no puede contestar las dos cosas: la dama cae.' },
      { texto: 'Cuando tengas una torre, un alfil o la dama detrás de otra pieza tuya, fijate qué pasa si la de adelante se corre.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['descubierta'], consigna: 'Buscá la pieza que tapa a otra.' },
  },
  {
    id: 'pasillo', grupo: 4, titulo: 'El mate del pasillo', idea: 'El rey encerrado por sus propios peones.', abajo: 'w',
    pasos: [
      { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', marcas: ['r:f7', 'r:g7', 'r:h7'], texto: 'El rey negro está en su última fila. Sus propios peones no lo dejan salir. ¿Adónde va tu torre para dar mate?', pregunta: { tocar: ['d8'], bien: 'Torre a d8. Jaque mate.', mal: 'Es d8: la torre ataca toda la última fila.' } },
      { jugadas: ['d1d8'], texto: 'El rey no puede subir porque están sus peones, y toda la fila está atacada. Se llama mate del pasillo.' },
      { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', jugadas: ['h2h3'], marcas: ['g:g1h2'], texto: 'A vos te puede pasar lo mismo. Con peón a h3 le abrís una salida a tu rey. Suele valer la pena cuando las torres rivales andan cerca.' },
    ],
    practica: { tipo: 'situaciones', de: 'jugada', temas: ['pasillo'], consigna: 'Buscá reyes encerrados.' },
  },
  {
    id: 'escalera', grupo: 4, titulo: 'Mate con dos torres', idea: 'Una torre corta el paso y la otra da jaque, fila por fila.', abajo: 'w',
    pasos: [
      { fen: '8/4k3/R7/1R6/8/8/8/6K1 w - - 0 1', marcas: ['g:a6h6'], texto: 'La torre de a6 corta la fila 6: el rey negro no puede bajar. Ahora la otra torre lo empuja.' },
      { jugadas: ['b5b7', 'e7d8'], marcas: ['g:b7h7'], texto: 'Torre a b7, jaque. El rey sube a la última fila. Ahora la torre de b7 corta la fila 7.' },
      { texto: '¿Con qué jugada termina? Tocá la casilla adonde va la torre.', pregunta: { tocar: ['a8'], bien: 'Torre a a8: jaque mate.', mal: 'Es a8. La torre de a6 sube y ataca toda la última fila.' } },
      { jugadas: ['a6a8'], texto: 'Como una escalera: una corta, la otra empuja. Si el rey se acerca a una torre, llevala lejos, al otro lado del tablero, sin dejar su fila.' },
    ],
    practica: { tipo: 'juego', fen: '8/8/8/3k4/8/8/8/RR4K1 w - - 0 1', yo: 'w', nivel: 5, objetivo: { tipo: 'ganar' }, consigna: 'Dale mate al rey con tus dos torres.' },
  },
  {
    id: 'dama', grupo: 4, titulo: 'Mate con dama y rey', idea: 'La dama encierra, el rey ayuda. Y cuidado con el ahogado.', abajo: 'w',
    pasos: [
      { fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', texto: 'La dama sola no puede dar mate: necesita a tu rey al lado. La idea es llevar al rey rival contra un borde y después acercar el tuyo.' },
      { fen: '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', texto: 'Así termina casi siempre: el rey rival en el borde y el tuyo cerca. ¿Adónde va la dama para dar mate?', pregunta: { tocar: ['g7'], bien: 'Dama a g7. Tu rey la defiende y no queda ninguna salida.', mal: 'Es g7: tu rey la defiende y no queda ninguna salida.' } },
      { fen: '7k/8/6Q1/8/8/8/8/K7 b - - 0 1', marcas: ['r:h8'], texto: 'El peligro es este. Le toca al negro, no está en jaque, pero no tiene ninguna jugada. Eso es ahogado: empate. Antes de cada jugada, fijate que al rey le quede algún lugar, o que sea jaque.' },
    ],
    practica: { tipo: 'juego', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', yo: 'w', nivel: 5, objetivo: { tipo: 'ganar' }, consigna: 'Dale mate con dama y rey. Tenés 50 jugadas.' },
  },
  {
    id: 'torre', grupo: 4, titulo: 'Mate con torre y rey', idea: 'Los dos reyes frente a frente, y la torre da jaque.', abajo: 'w',
    pasos: [
      { fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1', marcas: ['b:e6e8'], texto: 'Es más lento que con la dama. La posición que buscás es esta: los reyes enfrentados, con una fila en el medio. Tu rey le quita las tres casillas de adelante.' },
      { texto: '¿Dónde da mate la torre?', pregunta: { tocar: ['a8'], bien: 'Torre a a8: jaque mate.', mal: 'Es a8: la torre ataca toda la última fila.' } },
      { jugadas: ['a1a8'], texto: 'Para llegar hasta acá, usá la torre como una pared que el rey no puede cruzar, y acercá tu rey. Cuando los reyes quedan enfrentados, un jaque de la torre lo obliga a retroceder una fila.' },
    ],
    practica: { tipo: 'juego', fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', yo: 'w', nivel: 5, objetivo: { tipo: 'ganar' }, consigna: 'Dale mate con torre y rey. Tenés 50 jugadas: sin apuro.' },
  },
  {
    id: 'cerrar', grupo: 4, titulo: 'Cerrar una partida ganada', idea: 'Con ventaja, cambiá piezas. No cambies peones de más.', abajo: 'w',
    pasos: [
      { fen: '3r4/pp2kpp1/7p/8/8/8/PP3PPP/1R1R2K1 w - - 0 1', texto: 'Tenés dos torres contra una. Vas ganando por 5 puntos. ¿Qué te conviene hacer con las torres?', pregunta: { opciones: [{ texto: 'Cambiar una torre por la de él', bien: true }, { texto: 'Evitar los cambios', bien: false }], bien: 'Sí. Si cambiás una, te queda una torre contra nada.', mal: 'Al revés: si cambiás una por una, a él no le queda ninguna y a vos sí.' } },
      { jugadas: ['d1d8', 'e7d8'], texto: 'Antes tenías dos contra una. Ahora tenés una contra ninguna. La ventaja es la misma, pero pesa mucho más.' },
      { texto: 'Lo que sigue: tu torre ataca peones, tu rey se acerca y un peón tuyo llega a dama. Tranquilo y sin apuro. Los peones no los cambies todos: los necesitás para coronar.' },
    ],
    practica: { tipo: 'juego', fen: '3k4/pp3pp1/7p/8/8/8/PP3PPP/1R4K1 w - - 0 1', yo: 'w', nivel: 5, objetivo: { tipo: 'ganar' }, consigna: 'Tenés una torre de más. Cerrá la partida.' },
  },
  {
    id: 'salir', grupo: 5, titulo: 'Centro, piezas y rey', idea: 'Tres cosas para las primeras diez jugadas.', abajo: 'w',
    pasos: [
      { fen: INICIO, marcas: ['b:d4', 'b:e4', 'b:d5', 'b:e5'], texto: 'En la apertura hay tres tareas: ocupar el centro con peones, sacar caballos y alfiles, y poner al rey a salvo. El centro son estas cuatro casillas.' },
      { jugadas: ['e2e4', 'e7e5'], marcas: ['g:f1a6', 'g:d1h5'], texto: 'Peón a e4: ocupa el centro y les abre el camino al alfil y a la dama.' },
      { jugadas: ['g1f3', 'b8c6'], marcas: ['g:f3e5', 'g:f3d4'], texto: 'Caballo a f3: sale una pieza, mira al centro y ataca el peón de e5. Una sola jugada, tres cosas.' },
      { jugadas: ['f1c4', 'f8c5'], marcas: ['g:c4f7'], texto: 'Alfil a c4: apunta a f7, una casilla que al principio solo defiende el rey.' },
      { jugadas: ['e1g1'], texto: 'Y el enroque: el rey se esconde detrás de sus peones y la torre entra en juego. Tres tareas en cuatro jugadas.' },
      { texto: 'Dos costumbres que ayudan: no mover dos veces la misma pieza sin motivo, y no sacar la dama muy temprano, porque el rival la ataca mientras saca las suyas.' },
    ],
    practica: { tipo: 'guiada', consigna: 'Jugá una partida guiada con esas tres tareas en la cabeza.' },
  },
  {
    id: 'pastor', grupo: 5, titulo: 'El mate pastor, y cómo frenarlo', idea: 'El truco más usado contra los que empiezan.', abajo: 'b',
    pasos: [
      { fen: INICIO, jugadas: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5'], marcas: ['r:h5f7', 'r:c4f7'], texto: 'Jugás con negras. La dama y el alfil blancos apuntan los dos a f7. ¿Qué quiere hacer?', pregunta: { opciones: [{ texto: 'Dar mate en f7', bien: true }, { texto: 'Nada serio', bien: false }], bien: 'Sí: si come en f7 con la dama, es mate.', mal: 'Quiere comer en f7 con la dama. El alfil la defiende y es mate.' } },
      { jugadas: ['g7g6'], marcas: ['g:g6h5'], texto: 'La respuesta es peón a g6. Tapa el camino de la dama y además la ataca.' },
      { jugadas: ['h5f3'], marcas: ['r:f3f7'], texto: 'Suele insistir desde f3. De nuevo apunta a f7.' },
      { jugadas: ['g8f6'], texto: 'Caballo a f6: tapa la columna y saca una pieza. Ya no hay amenaza. Vos sacaste dos caballos y él solo paseó la dama: quedaste bien.' },
    ],
    practica: { tipo: 'juego', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', yo: 'b', nivel: 5, objetivo: { tipo: 'aguantar', jugadas: 6, minimo: -120 }, consigna: 'Frená el mate y sacá tus piezas.' },
  },
  {
    id: 'cuatro', grupo: 6, titulo: 'Las cuatro cosas que mirar', idea: 'Material, reyes, piezas y peones. De ahí sale el plan.', abajo: 'w',
    pasos: [
      { fen: 'r2qk2r/pp3ppp/2n1b3/3p4/8/2PB1N2/PP3PPP/R2QR1K1 w kq - 0 14', texto: 'No hay nada urgente. Entonces mirá cuatro cosas. Primera, el material. Contá las piezas: están iguales.' },
      { texto: 'Segunda, los reyes. ¿Cuál de los dos está menos seguro?', pregunta: { tocar: ['e8'], bien: 'El negro: todavía está en el centro y la columna e no tiene peones.', mal: 'El negro, en e8. El tuyo ya enrocó y tiene tres peones adelante.' } },
      { marcas: ['g:e1e6', 'b:d5'], texto: 'Tercera, las piezas: tu torre de e1 ya trabaja, apunta al rey por la columna e, con el alfil de e6 en el medio. Cuarta, los peones: el de d5 está solo, no tiene otro peón al lado que lo defienda.' },
      { texto: 'El plan sale de lo que viste. El rey negro está en el centro: conviene jugar rápido, antes de que enroque. Y el peón de d5 es un blanco para más adelante.' },
      { texto: 'No hay un único plan correcto. Lo importante es tener uno, saber por qué lo elegiste y cambiarlo cuando la posición cambia.' },
    ],
    practica: { tipo: 'situaciones', de: 'plan', consigna: 'Elegí un plan en cada posición.' },
  },
  {
    id: 'peor', grupo: 6, titulo: 'Mejorar tu peor pieza', idea: 'Si no se te ocurre nada, buscá la que menos hace.', abajo: 'w',
    pasos: [
      { fen: 'r2q1rk1/ppp2ppp/3p4/4p3/4P3/N2P4/PPP2PPP/R2Q1RK1 w - - 0 1', texto: 'Nada urgente y ningún plan a la vista. ¿Cuál es tu pieza que menos trabaja?', pregunta: { tocar: ['a3'], bien: 'El caballo de a3. En el borde llega a pocas casillas.', mal: 'Es el caballo de a3: en el borde llega a pocas casillas.' } },
      { marcas: ['b:a3c4', 'b:c4e3', 'g:e3d5'], texto: 'Ahora preguntate dónde estaría mejor. En d5 llegaría a ocho casillas. El camino es c4, e3, d5.' },
      { jugadas: ['a3c4'], texto: 'Son varias jugadas, pero cada una tiene un sentido. Eso ya es un plan. Y en cada paso, la rutina: ¿qué cambió? ¿Hay algo urgente?' },
    ],
    practica: { tipo: 'situaciones', de: 'plan', consigna: 'Elegí un plan en cada posición.' },
  },
  {
    id: 'columna', grupo: 6, titulo: 'Torres en columnas abiertas', idea: 'Una torre necesita un camino sin peones.', abajo: 'w',
    pasos: [
      { fen: 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1', marcas: ['b:d1d8', 'b:e1e8'], texto: 'Una columna está abierta cuando no tiene ningún peón. Acá hay dos: la d y la e.' },
      { jugadas: ['a1d1'], marcas: ['g:d1d7', 'g:d7b7'], texto: 'Desde d1 la torre llega hasta el otro lado. Si algún día entra en d7, ataca los peones que todavía no se movieron.' },
      { texto: 'El rival va a querer lo mismo. Por eso conviene llegar primero, y si se puede, poner las dos torres en la misma columna.' },
    ],
    practica: { tipo: 'situaciones', de: 'plan', consigna: 'Elegí un plan en cada posición.' },
  },
  {
    id: 'pasado', grupo: 7, titulo: 'El peón pasado', idea: 'Un peón sin peones rivales que lo frenen puede llegar a dama.', abajo: 'w',
    pasos: [
      { fen: '8/8/8/5k2/P7/8/8/6K1 w - - 0 1', marcas: ['g:a4a8'], texto: 'Tu peón de a4 no tiene ningún peón rival adelante. Eso es un peón pasado. ¿El rey negro llega a frenarlo?', pregunta: { opciones: [{ texto: 'Sí, llega', bien: false }, { texto: 'No, queda lejos', bien: true }], bien: 'No llega. Al peón le faltan 4 pasos y al rey 5.', mal: 'Contá: al peón le faltan 4 pasos, y al rey 5 para llegar a a8.' } },
      { jugadas: ['a4a5', 'f5e6', 'a5a6', 'e6d7', 'a6a7', 'd7c7', 'a7a8q'], texto: 'Corona y es dama. En vez de contar jugadas, podés contar pasos: los del peón y los del rey.' },
      { fen: '8/8/8/3k4/P7/8/8/6K1 w - - 0 1', marcas: ['r:d5a8'], texto: 'Con el rey negro en d5 cambia todo: le faltan 3 pasos. Llega a tiempo y lo come. Dos casillas de diferencia, otra historia.' },
    ],
    practica: { tipo: 'juego', fen: '8/8/1p3k2/8/PP6/8/8/6K1 w - - 0 1', yo: 'w', nivel: 6, objetivo: { tipo: 'coronar' }, consigna: 'Hacete un peón pasado y coroná.' },
  },
  {
    id: 'reypeon', grupo: 7, titulo: 'Rey y peón contra rey', idea: 'El rey va adelante del peón, no atrás.', abajo: 'w',
    pasos: [
      { fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', texto: 'En el final el rey pelea. Acá tu rey está adelante del peón y le quita casillas al otro. Así se gana.' },
      { jugadas: ['e6d6', 'e8d8', 'e5e6', 'd8e8', 'e6e7'], marcas: ['g:d6d7'], texto: 'El peón avanza cuando el rey ya le abrió paso. El rey negro tiene que correrse y el tuyo entra en d7.' },
      { jugadas: ['e8f7', 'd6d7'], marcas: ['g:e7e8'], texto: 'Ahora el peón corona y nadie lo puede frenar.' },
      { fen: '8/8/8/4k3/8/4K3/4P3/8 b - - 0 1', marcas: ['b:e3e5'], texto: 'Cuando los reyes quedan enfrentados con una casilla en el medio, el que tiene que mover pierde terreno. Acá le toca al negro: se corre, y tu rey avanza por el otro lado.' },
    ],
    practica: { tipo: 'juego', fen: '8/8/8/4k3/8/4K3/4P3/8 b - - 0 1', yo: 'w', nivel: 6, objetivo: { tipo: 'coronar' }, consigna: 'Primero avanzá con el rey. Después, el peón.' },
  },
]
export const leccionDe = (id: string) => LECCIONES.find((l) => l.id === id)
