/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  intro: 15_000,
  /** Elegir por quién se hincha toda la carrera. */
  favorito: 16_000,
  /** La ventana antes de cada dado. Se cierra antes si ya decidieron todos. */
  apuesta: 11_000,
  /** La primera de la vuelta es más larga: hay más para mirar. */
  primeraApuesta: 16_000,
  /** Cuando a las personas no les quedan fichas: la carrera sigue de largo. */
  sinFichas: 1_500,
  /** Nadie alcanza al puntero: se avisa y corren los que faltan, sin apuestas. */
  definida: 2_000,
  /** Lo que tarda en verse un dado: rodar, cada casilla, la trampa y acomodarse. */
  dado: 1_300,
  salto: 380,
  trampa: 1_000,
  acomodo: 1_100,
  /** Cruzar la meta merece un respiro. */
  llegada: 1_800,
  /** Cada carpincho que entra a la pista en la largada. */
  entrada: 700,
  cobrar: 7_500,
  /** La última cobranza trae además a los hinchas del ganador. */
  cobrarFinal: 11_000,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  casillas: 16,
  carasDado: 3,
  /** Fichas para apostar en cada vuelta. Las que no se usan se pierden. */
  fichas: 3,
  /** Tras estas ventanas seguidas sin tocar el celu, la mesa no lo espera más. */
  dormidoTras: 3,
  /**
   * Lo que vale una ficha en promedio. De acá sale lo que paga cada carpincho:
   * base ÷ probabilidad. Así ninguna apuesta es mejor que otra: solo más arriesgada.
   */
  base: 2,
  pagaMax: 15,
  favoritoPrimero: 15,
  favoritoSegundo: 5,
  /** Lo que cobra el dueño de una trampa cada vez que la pisan. */
  peaje: 2,
} as const;
