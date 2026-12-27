/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

/**
 * Cuántas veces por segundo se mueve el mundo. Lo que se aprieta en el celu espera
 * hasta el pulso que sigue, así que con menos se siente más lag.
 */
export const PULSOS = 60;
export const PULSO_MS = 1000 / PULSOS;

/** Adentro de una ronda el tiempo se cuenta en pulsos: así el motor no necesita reloj. */
export const pulsos = (segundos: number) => Math.round(segundos * PULSOS);

export const TIEMPOS = {
  intro: 15_000,
  /** Se ve el mapa y cada uno encuentra su tanque. */
  listos: 5_200,
  tabla: 8_500,
  /** La última ronda no muestra tabla: un respiro y el podio. */
  ultima: 2_600,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

/** Distancias en casillas, tiempos en segundos. */
export const REGLAS = {
  rondas: 3,
  segundosRonda: 70,

  tanque: { radio: 0.36, velocidad: 3.5, giro: 20 },
  bala: { radio: 0.11, velocidad: 7.2, rebotes: 2, vida: 2.8 },
  /** La propia lastima si ya picó y pasó este rato: tirarle a la pared de al lado no es un suicidio. */
  propia: 0.6,
  /** Con menos empuje que esto el pulgar está quieto. */
  quieto: 0.12,
  /** Y con menos que esto, apunta sin moverse. */
  soloApunta: 0.35,
  recarga: 0.42,
  /** Cuántas balas propias puede haber en el aire. */
  cargador: 4,

  /** Si el tiro salía casi derecho a alguien, sale derecho a alguien: el pulgar no es un mouse. */
  ayuda: { angulo: 0.23, alcance: 10 },

  reaparece: 2.2,
  /** Recién vuelto no le entra nada. */
  inmune: 1.6,
  /** Sin tocar el celu tanto tiempo, el tanque se guarda: nadie suma con un ausente. */
  dormirse: 10,
  /** Si el celu se corta con el dedo apoyado, el tanque no sigue solo. */
  mandoVence: 2.5,

  puntos: { directo: 1, rebote: 2, corona: 1, solo: -1 },

  cajas: { cada: 5, maximo: 3 },
  poderes: { triple: 9, metralla: 6, turbo: 9, escudo: 14 },
  abanico: 0.2,
  metralla: { recarga: 0.14, cargador: 10 },
  turbo: 1.5,
  barril: 1.75,
  /** Seguidos sin morir, para que lo cante la tele. */
  racha: 3,
} as const;

/** Lo que cambia en cada ronda. */
export const RONDAS = [
  { titulo: 'A calentar', detalle: 'Cada tanque roto suma 1. De rebote, 2.', cajas: 1, vale: 1 },
  { titulo: 'Lluvia de cajas', detalle: 'Hay poderes por todos lados.', cajas: 3, vale: 1 },
  { titulo: '¡Vale doble!', detalle: 'Todos los puntos se cuentan dos veces.', cajas: 1.6, vale: 2 },
] as const;
