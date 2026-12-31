/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

export const PULSOS = 60;
export const PULSO_MS = 1000 / PULSOS;
/** Adentro de un minijuego el tiempo se cuenta en pulsos: así el motor no necesita reloj. */
export const pulsos = (segundos: number) => Math.round(segundos * PULSOS);

/** El campo entero. Cada minijuego usa un rectángulo del medio, más grande cuanta más gente. */
export const ANCHO = 24;
export const ALTO = 12.5;

export const TIEMPOS = {
  /** Se ve cómo quedó antes de la tabla. */
  fin: 2_600,
  tabla: 7_000,
  elegirMaldad: 8_000,
  /** Lo que tarda en decidirse un bot. */
  bot: 2_000,
  verMaldad: 2_800,
  /** Tres, dos, uno. */
  listos: 2_400,
  revanchaSinEsperar: 8_000,

  /* El tablero */
  /** Cuántos pasos ganó cada uno. */
  pasos: 5_000,
  /** La primera vez hay que entender el tablero. */
  primeraJugada: 25_000,
  jugada: 16_000,
  escenaCorta: 1_100,
  escena: 1_500,
  escenaLarga: 2_600,
  /** Un casillero. */
  paso: 340,
  respiro: 900,
  desempate: 4_500,
} as const;

export const TABLERO = {
  rondas: 6,
  /** En la partida corta, sin tablero. */
  minijuegosCorta: 3,
  mochila: 2,
  /** Desde cuántos hay tres copas en vez de dos. */
  mesaGrande: 8,
  guante: 3,
  zapatillas: 3,
} as const;

/** Pasos por puesto. Del cuarto en adelante, 3. */
export const PASOS = [6, 5, 4, 3] as const;
export const pasosDe = (puesto: number): number => PASOS[Math.min(puesto, PASOS.length) - 1]!;

/** Distancias en baldosas, tiempos en segundos. */
export const REGLAS = {
  /** Ya se mueven y se empujan, pero no cuenta. La primera es más larga: hay que encontrar los botones. */
  practica: 6,
  primeraPractica: 11,

  radio: 0.45,
  velocidad: 5,
  /** Con menos que esto el pulgar está quieto. */
  quieto: 0.15,
  /** Qué tan rápido la velocidad llega a lo que pide el pulgar. Menos es patinar. */
  agarre: { normal: 11, patina: 1.8, aturdido: 3.4 },

  empujon: {
    velocidad: 13,
    dura: 0.16,
    recarga: 1.2,
    /** A qué velocidad sale el que lo recibe, y cuánto tarda en volver a pisar firme. */
    golpe: 10.5,
    aturde: 0.45,
    /** Si iba casi derecho a alguien, va derecho a alguien. */
    ayuda: { angulo: 0.4, alcance: 3.2 },
    /** Un toque apenas antes de que se recargue no se pierde. */
    espera: 0.25,
    /** Hasta cuándo una caída es culpa del que empujó. */
    culpa: 2.5,
  },

  /** El celu que calla tanto sale del minijuego. */
  dormirse: 4,

  paloma: { velocidad: 6.5, vuelve: 1.2, recarga: 4, charco: 0.75, charcoDura: 5, resbala: 0.8, charcosMax: 12 },

  sumo: { primero: 6, cada: 5, avisa: 2, tope: 45, queda: 4 },
  papa: { cadaCuantos: 3, mecha: [8, 10], mechaPocos: [11, 14], respiro: 1.4, veda: 1, apuro: 1.14 },
  manotazo: {
    dura: 40,
    carga: 3,
    /** Cuánto frena cada chorizo encima. */
    peso: 0.1,
    /** Chorizos por persona y por segundo. */
    salen: 0.3,
    parrilla: 1.5,
    plato: 0.95,
    alcance: 0.75,
    dorado: { faltan: 10, vale: 5 },
  },

  /** Sale de Rebote: sus mapas y sus pelotas que pican. */
  pelotazo: {
    dura: 35,
    velocidad: 9,
    radio: 0.17,
    recarga: 0.75,
    rebotes: 2,
    vida: 2.4,
    /** La propia recién vuelve en contra después de picar y de este rato. */
    propia: 0.5,
    inmune: 1.1,
    vale: { directo: 1, rebote: 2, propia: -1 },
    ayuda: { angulo: 0.26, alcance: 10 },
  },
  /** Sale de «Se llenó el bondi». */
  bondi: {
    viajes: 5,
    espera: 5.2,
    pausa: 1.1,
    /** Qué parte de la mesa entra. En el último, menos. */
    entran: 0.6,
    entranUltimo: 0.4,
    ancho: 3.8,
    alto: 2.4,
  },
  /** Sale del Gran Premio Carpincho. */
  carpincho: {
    dura: 35,
    velocidad: 3.9,
    alcance: 0.85,
    peso: 0.9,
    /** Al que se le escapó no le vuelve enseguida. */
    veda: 1.2,
    vuela: 7,
    mesaGrande: 7,
  },

  maldades: { cabezon: 1.5, fideo: 0.5, alReves: 10, pegame: 2 },
} as const;

/** Por puesto. Del séptimo en adelante, 1. */
export const PUNTOS = [10, 7, 5, 4, 3, 2, 1] as const;
export const puntosDe = (puesto: number): number => PUNTOS[Math.min(puesto, PUNTOS.length) - 1]!;
