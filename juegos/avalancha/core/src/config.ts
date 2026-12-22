/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Con una persona alcanza: la máquina hace de rival. */
  jugadoresMin: 1,
  jugadoresMax: 2,
  mesaConBots: 2,
} as const;

export const TIEMPOS = {
  intro: 12_000,
  /** El pulso de la ronda: descuenta el reloj y mueve al bot. */
  pulso: 1_000,
  resumen: 7_000,
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  lado: 4,
  /** Nivel de la bola que gana la ronda en el acto (cada fusión sube uno). */
  meta: 9,
  /** Pasado este tiempo gana la bola más grande. */
  segundosRonda: 150,
  rondasParaGanar: 2,
  /** Con empates, nunca más rondas que estas. */
  rondasMax: 5,
  /** Cada cuántas fichas nuevas, en promedio, una nace ya en nivel 2. */
  probNivel2: 0.1,
  /** Rocas como mucho en un tablero: apretar sí, sepultar no. */
  rocasMax: 5,
} as const;

/** Cuántas rocas le manda al rival armar una bola de este nivel. */
export const rocasPorFusion = (nivel: number): number => (nivel >= 8 ? 3 : nivel === 7 ? 2 : nivel >= 5 ? 1 : 0);
