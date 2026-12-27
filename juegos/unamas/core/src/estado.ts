/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Ataque, Carta, CartaAtaque } from './cartas.js';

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
  /** Lo último que le tiraron en esta ronda, para que no pase sin rastro. */
  golpe: Golpe | null;
  /** Solo durante `elegir`: `true` pide otra, `false` se planta. */
  pide: boolean | null;
  /** Solo quien ya quedó afuera: a quién le apostó que se quema. Una por ronda. */
  apuesta: Apuesta | null;
  stats: { quemadas: number; completas: number; maldades: number };
}

export interface Apuesta {
  /** `null`: nadie más se quema. */
  a: JugadorId | null;
  /** Los que seguían cuando apostó: solo ellos cuentan. */
  entre: JugadorId[];
}

export interface Golpe {
  tipo: Ataque;
  de: JugadorId;
  /** Lo que se llevó el mapache. */
  carta?: Carta;
}

/** Una carta de ataque esperando a quién caerle. No está en ninguna mano ni en el descarte. */
export interface Pendiente {
  de: JugadorId;
  carta: CartaAtaque;
  a: JugadorId | null;
}

/** Lo que pasó en un reparto, en orden. La tele lo cuenta de a uno. */
export type Evento =
  | { t: 'planta' | 'completo'; jugador: JugadorId }
  /** `robando`: se quemó con lo que trajo el mapache. */
  | { t: 'quemado'; jugador: JugadorId; robando?: true }
  /** Gastó el trébol. `lugar` es dónde lo tenía en la mano: contarlo de a poco pide poder volver atrás. */
  | { t: 'salvado'; jugador: JugadorId; carta: Carta; lugar: number }
  | { t: 'carta'; jugador: JugadorId; carta: Carta }
  | { t: 'hielo' | 'remolino'; jugador: JugadorId; de: JugadorId }
  | { t: 'mosquito'; jugador: JugadorId; de: JugadorId; carta: Carta }
  /** `jugador` pierde la carta que tenía en `lugar` y `de` se la lleva. */
  | { t: 'mapache'; jugador: JugadorId; de: JugadorId; carta: Carta; lugar: number }
  /** El ataque de `jugador` no le hizo nada a nadie. */
  | { t: 'nada'; jugador: JugadorId; tipo: Ataque };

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
