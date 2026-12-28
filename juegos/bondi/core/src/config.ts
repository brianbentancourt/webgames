/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  /** Lo que dura la lección de la tele, y un respiro. */
  intro: 21_000,
  /** Se reparte y llegan los cuatro bondis. */
  mano: 3_200,
  /** El primer turno se piensa más: es la primera vez que se ven las cartas. */
  primero: 30_000,
  elegir: 18_000,
  /** Ya eligieron todos: un instante para arrepentirse. */
  gracia: 900,
  /** Se dan vuelta todos juntos en la parada. */
  mostrar: 1_600,
  /** Más, por cada uno que hay que leer. */
  mostrarCadaUno: 130,
  /** Uno que sube sin problemas. Con mucha gente en la parada va más rápido. */
  subir: 1_100,
  subirMinimo: 620,
  /** El sexto, o el que bajó a todos: la escena entera. */
  lio: 3_400,
  /** Elegir qué bondi se vacía. */
  bajar: 12_000,
  bajarBot: 1_400,
  tabla: 9_000,
  /** La última mano no muestra tabla: un respiro y el podio. */
  ultima: 1_500,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  /** Cuánto vale cada queja en cada mano. La última, doble: quien va perdiendo todavía llega. */
  vale: [1, 2],
  /** Cuántos pasajeros recibe cada uno por mano: es también cuántos turnos dura. */
  cartas: 8,
  bondis: 4,
  asientos: 5,
  /** Tras estos turnos seguidos sin tocar el celu no se espera más: elige el juego. */
  dormidoTras: 2,
  /** El mazo crece con la mesa. Con uno fijo, cuatro personas casi nunca se amontonan. */
  mazoPorJugador: 10,
  mazoDeMas: 5,
  quejas: {
    comun: 1,
    /** Termina en 5. */
    mochila: 2,
    /** Termina en 0. */
    parlante: 3,
    /** 11, 22, 33… y 101. Trae suerte. */
    capicua: -3,
  },
} as const;
