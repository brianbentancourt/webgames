/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una sola persona alcanza: los bots completan la mesa. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 4,
} as const;

export const TIEMPOS = {
  /** Alcanza para leer las reglas y las cuatro cartas de ataque. La revancha no la repite. */
  intro: 18_000,
  /** La ventana para pedir o plantarse. Se cierra antes si ya eligieron todos. */
  elegir: 12_000,
  /** Cuando solo quedan bots jugando: que las personas no esperen de más. */
  soloBots: 1_200,
  apuntar: 10_000,
  /** Reparto: un fijo más un rato por cada cosa que pasa, para que se vea. */
  repartir: 1_400,
  porEvento: 450,
  /** Una carta común o alguien que se planta: van casi juntas, porque de a muchos son la mayoría. */
  porCarta: 150,
  resumen: 9_000,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  /** Se juega hasta que alguien llega. Con mosquitos y robos se junta menos: 100 dura lo que antes 120. */
  meta: 100,
  /** Red de seguridad: nunca más rondas que estas. */
  rondasMax: 12,
  /** Del 1 al este, y de cada número hay tantas cartas como dice. */
  mayorNumero: 10,
  /** Juntar estos números distintos te planta solo, con premio. */
  distintos: 6,
  premioCompleto: 15,
  /** Cartas que come el del remolino. */
  remolino: 3,
  /** Puntos de la ronda que saca el mosquito. Nunca deja a nadie en menos de 0. */
  mosquito: 5,
  /** Lo que gana quien quedó afuera si acierta quién se quema. */
  apuesta: 3,
  /** Cuántas hay en el mazo de cada una. */
  especiales: { trebol: 3, hielo: 3, remolino: 3, mosquito: 3, mapache: 3 },
} as const;
