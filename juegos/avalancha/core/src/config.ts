/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una persona alcanza: la máquina hace de rival. */
  jugadoresMin: 1,
  jugadoresMax: 2,
  mesaConBots: 2,
} as const;

export const TIEMPOS = {
  intro: 15_000,
  /** El pulso de la ronda: descuenta el reloj y mueve al bot. */
  pulso: 1_000,
  resumen: 7_000,
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  lado: 4,
  /** Nivel de la bola que gana la ronda en el acto (cada fusión sube uno). */
  meta: 8,
  /** Pasado este tiempo gana la bola más grande. */
  segundosRonda: 150,
  rondasParaGanar: 2,
  /** Con empates, nunca más rondas que estas. */
  rondasMax: 5,
  /** Cada cuántas fichas nuevas, en promedio, una nace ya en nivel 2. */
  probNivel2: 0.1,
  /** Rocas como mucho en un tablero: apretar sí, sepultar no. */
  rocasMax: 5,
  /** Segundos que viaja una avalancha antes de caer: lo que hay para contestarla. */
  segundosVuelo: 6,
  /** Cada devolución viaja un segundo menos, hasta este piso. */
  segundosVueloMin: 3,
  /** Con una avalancha encima, armar una bola de este nivel frena una roca. */
  nivelFreno: 4,
} as const;

export const segundosDeVuelo = (vueltas: number): number =>
  Math.max(REGLAS.segundosVueloMin, REGLAS.segundosVuelo - vueltas);

/** Cuántas rocas le manda al rival armar una bola de este nivel. Con una avalancha encima, además la devuelve. */
export const rocasPorFusion = (nivel: number): number => (nivel >= 8 ? 3 : nivel === 7 ? 2 : nivel >= 5 ? 1 : 0);
