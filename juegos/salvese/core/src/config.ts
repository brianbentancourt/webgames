/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  /** Con bots activados, la mesa se completa hasta acá. */
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  intro: 6_000,
  /** La ventana para elegir. Se cierra antes si ya eligieron todas las personas. */
  elegir: 15_000,
  /** Se mueven y levantan. */
  resolver: 3_200,
  /** Extra si hubo bombas: la explosión tiene que respirar. */
  bombas: 2_200,
} as const;

export const REGLAS = {
  turnos: 12,
  /** Los últimos turnos el oro vale doble: nadie está perdido. */
  turnosDorados: 3,
  pasosCorriendo: 3,
  /** El que tira bomba se mueve poco: es la decisión del turno. */
  pasosConBomba: 1,
  /** En un choque, lo que suelta el más rico. */
  robo: 4,
  /** Cada cuántos turnos cae un cofre (se anuncia antes). */
  cadaCofre: 3,
  valorCofre: 10,
} as const;
