/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  intro: 14_000,
  /** La ventana para pedir o plantarse. Se cierra antes si ya eligieron todos. */
  elegir: 12_000,
  /** Cuando solo quedan bots jugando: que las personas no esperen de más. */
  soloBots: 1_200,
  apuntar: 10_000,
  /** Reparto: un fijo más un rato por cada cosa que pasa, para que se vea. */
  repartir: 1_400,
  porEvento: 450,
  resumen: 9_000,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  /** Se juega hasta que alguien llega. */
  meta: 120,
  /** Red de seguridad: nunca más rondas que estas. */
  rondasMax: 12,
  /** Del 1 al este, y de cada número hay tantas cartas como dice. */
  mayorNumero: 10,
  /** Juntar estos números distintos te planta solo, con premio. */
  distintos: 6,
  premioCompleto: 15,
  /** Cartas que come el del remolino. */
  remolino: 3,
} as const;
