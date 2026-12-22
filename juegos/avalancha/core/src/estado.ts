/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Celdas } from './tablero.js';

export type JugadorId = string;

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  celdas: Celdas;
  /** Puntos de toda la partida: la suma de lo que valió cada fusión. */
  puntos: number;
  /** Rondas ganadas. */
  rondas: number;
  /** Fichas nuevas que ya salieron en esta ronda: indexa la secuencia común. */
  nacidas: number;
  /** Rocas recibidas que todavía no entraron por falta de lugar. */
  enEspera: number;
  /** Suben con cada movimiento y cada avalancha recibida; las pantallas animan con esto. */
  movidas: number;
  golpes: number;
  stats: { rocasTiradas: number; rocasRotas: number; mayor: number };
}

export type Fase = 'intro' | 'jugando' | 'resumen' | 'final';

export type Motivo = 'meta' | 'trabado' | 'tiempo';

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite la secuencia. */
  revancha: number;
  fase: Fase;
  paso: number;
  ronda: number;
  /** Segundos que le quedan a la ronda. */
  quedan: number;
  jugadores: Jugador[];
  /** Cómo terminó la última ronda; `ganador` null es empate. */
  cierre: { ganador: JugadorId | null; motivo: Motivo } | null;
  /** El próximo id de ficha. */
  proximaFicha: number;
  otraVez: JugadorId[];
  idos: JugadorId[];
  sinEsperar: boolean;
}
