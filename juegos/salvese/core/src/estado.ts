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
  /** Oro ajeno que te quedaste volando a otros. */
  botin: number;
  /** Oro que se llevó el agua. */
  mojado: number;
}

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  /** El que lleva encima: es el que se puede perder. */
  oro: number;
  /** El que dejó en la carpa: no se lo saca nadie. */
  guardado: number;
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
  /** Después de las bombas (con el botín), antes de guardar y del agua. */
  oroTrasBombas: number;
}

export interface Golpe {
  jugador: JugadorId;
  cuanto: number;
  /** De quién eran las bombas que lo agarraron. Puede estar él mismo. */
  por: JugadorId[];
  /** Lo que se quedó cada uno de los otros que lo volaron. */
  botin: number;
}

export interface Agua {
  /** El nivel al que llegó. */
  nivel: number;
  /** A los que agarró, y a qué casilla seca volvieron. */
  mojados: { jugador: JugadorId; cuanto: number; hasta: Pos }[];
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
  golpeados: Golpe[];
  guardados: { jugador: JugadorId; cuanto: number }[];
  agua: Agua | null;
  /** El oro tal como estaba antes de que nadie levante (con el cofre ya caído). */
  oroPrevio: Pila[];
  /** El oro del piso después de las bombas y antes del agua. */
  oroTrasBombas: Pila[];
  cofre: Pila | null;
  carpa: Pos | null;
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
  /** Cuántos anillos del borde ya están bajo el agua. */
  nivel: number;
  oro: Pila[];
  /** Anunciado: cae al final de este turno. */
  cofre: Pila | null;
  /** Dónde se guarda el oro. Se muda cuando alguien la usa o cuando la alcanza el agua. */
  carpa: Pos | null;
  jugadores: Jugador[];
  resolucion: Resolucion | null;
}
