/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  /** Una persona sola juega contra un bot. */
  jugadoresMin: 1,
  jugadoresMax: 10,
  mesaConBots: 2,
} as const;

export const TIEMPOS = {
  /** Cambiarse de equipo y sortear la flota. Se cierra antes si están todos listos. */
  armar: 60_000,
  /** Lo que tiene un equipo para ponerse de acuerdo y tirar. */
  turno: 30_000,
  turnoBot: 1_500,
  /** Para ver dónde cayó. */
  disparo: 2_800,
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  /** El tablero es de lado × lado. */
  lado: 8,
  /** Largo de cada barco. */
  flota: [4, 3, 3, 2, 2],
  /** Turnos seguidos sin tocar el celu para que su equipo no lo espere más. */
  dormidoTras: 2,
} as const;
