/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  /** Con bots activados, la mesa se completa hasta acá. */
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  intro: 9_000,
  /** La ventana para elegir. Se cierra antes si ya eligieron todas las personas. */
  elegir: 15_000,
} as const;

export const REGLAS = {
  turnos: 12,
  /** En los últimos turnos sube el agua: un anillo del tablero por turno. */
  turnosAgua: 3,
  /** Desde qué turno hay carpa: antes no hay nada que guardar. */
  primeraCarpa: 2,
  pasosCorriendo: 3,
  /** El que tira bomba se mueve poco: es la decisión del turno. */
  pasosConBomba: 1,
  /** En un choque, lo que suelta el más rico. */
  robo: 4,
  /** Cada cuántos turnos cae un cofre (se anuncia antes). */
  cadaCofre: 3,
  valorCofre: 10,
} as const;
