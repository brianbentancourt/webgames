/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { JugadorId } from './ids.js';

export interface Pos {
  x: number;
  y: number;
}

export interface Pila extends Pos {
  v: number;
}

export interface Jugada {
  ir: Pos;
  /** Dónde tirar la bomba. `null` = sin bomba, se puede correr. */
  bomba: Pos | null;
}

export interface Estadisticas {
  /** Veces que una bomba tuya agarró a otro. */
  golpes: number;
  /** Oro que te quedaste chocando. */
  robado: number;
  /** Oro que soltaste por bombas. */
  volado: number;
  /** Veces que te explotó tu propia bomba. */
  autogoles: number;
  bombas: number;
}

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  oro: number;
  pos: Pos;
  /** Primer turno en el que puede volver a tirar una bomba. */
  bombaDesde: number;
  /** Solo durante `elegir`. */
  jugada: Jugada | null;
  stats: Estadisticas;
}

export interface Movimiento {
  jugador: JugadorId;
  /** Casillas por las que pasa, incluida la de salida. */
  ruta: Pos[];
  oroAntes: number;
  /** Después de levantar y chocar, antes de las bombas. */
  oroTrasMover: number;
}

export interface Choque {
  pos: Pos;
  jugadores: JugadorId[];
  robo: { victima: JugadorId; cuanto: number } | null;
}

export interface Resolucion {
  movimientos: Movimiento[];
  choques: Choque[];
  bombas: { de: JugadorId; pos: Pos }[];
  golpeados: { jugador: JugadorId; cuanto: number }[];
  /** El oro tal como estaba antes de que nadie levante (con el cofre ya caído). */
  oroPrevio: Pila[];
  cofre: Pila | null;
}

export type Fase = 'intro' | 'elegir' | 'resolver' | 'final';

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite mapa. */
  ronda: number;
  fase: Fase;
  /** Sube en cada transición; los clientes lo usan para animar. */
  paso: number;
  turno: number;
  ancho: number;
  alto: number;
  rocas: Pos[];
  oro: Pila[];
  /** Anunciado: cae al final de este turno. */
  cofre: Pila | null;
  jugadores: Jugador[];
  resolucion: Resolucion | null;
}
