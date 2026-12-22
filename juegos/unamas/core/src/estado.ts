/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Carta } from './cartas.js';

export type JugadorId = string;

export type Situacion = 'jugando' | 'plantado' | 'quemado';

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  total: number;
  /** Lo que tiene sobre la mesa en esta ronda. */
  mano: Carta[];
  situacion: Situacion;
  /** El hielo o remolino que le cayó en esta ronda, para que no pase sin rastro. */
  golpe: Golpe | null;
  /** Solo durante `elegir`: `true` pide otra, `false` se planta. */
  pide: boolean | null;
  stats: { quemadas: number; completas: number; maldades: number };
}

export interface Golpe {
  tipo: 'hielo' | 'remolino';
  de: JugadorId;
}

/** Una carta de hielo o remolino esperando a quién caerle. */
export interface Pendiente {
  de: JugadorId;
  tipo: 'hielo' | 'remolino';
  a: JugadorId | null;
}

/** Lo que pasó en un reparto, en orden. La tele lo cuenta de a uno. */
export type Evento =
  | { t: 'planta' | 'quemado' | 'salvado' | 'completo'; jugador: JugadorId }
  | { t: 'carta'; jugador: JugadorId; carta: Carta }
  | { t: 'hielo' | 'remolino'; jugador: JugadorId; de: JugadorId };

export type Fase = 'intro' | 'repartir' | 'apuntar' | 'elegir' | 'resumen' | 'final';

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite mazo. */
  revancha: number;
  fase: Fase;
  /** Sube en cada transición; los clientes lo usan para animar. */
  paso: number;
  ronda: number;
  mazo: Carta[];
  descarte: Carta[];
  jugadores: Jugador[];
  pendientes: Pendiente[];
  eventos: Evento[];
  /** Al final: quiénes ya pidieron otra. */
  otraVez: JugadorId[];
  /** Los que se fueron de la sala al terminar: la revancha no los espera. */
  idos: JugadorId[];
  /** Ya pasó la espera: cualquiera que haya votado puede arrancar. */
  sinEsperar: boolean;
}
