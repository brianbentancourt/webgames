/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Mapa } from './mapas.js';

export type JugadorId = string;

export type Poder = 'triple' | 'metralla' | 'turbo' | 'escudo';
export const PODERES: readonly Poder[] = ['triple', 'metralla', 'turbo', 'escudo'];

export interface Punto {
  x: number;
  y: number;
}

export interface Tanque extends Punto {
  /** Lo que se movió en el último pulso, en casillas por segundo. */
  vx: number;
  vy: number;
  /** Hacia dónde mira, en radianes. */
  a: number;
  /** Para dónde empujó el pulgar por última vez: el tanque gira hasta ahí. */
  rumbo: number;
  /** Pulsos que le faltan para volver. `null` es que está en la pista. */
  vuelve: number | null;
  /** Pulsos en los que todavía no le entra nada. */
  inmune: number;
  recarga: number;
  poder: Poder | null;
  /** Pulsos que le quedan al poder. */
  dura: number;
}

export interface Bala extends Punto {
  id: number;
  /** Asiento del que la tiró. */
  de: number;
  vx: number;
  vy: number;
  rebotes: number;
  edad: number;
}

export interface Caja extends Punto {
  id: number;
  poder: Poder;
}

/** Lo que tiene apretado cada celular. */
export interface Mando extends Punto {
  gatillo: boolean;
  /** Un toque corto puede empezar y terminar entre dos pulsos: se guarda hasta que salga. */
  toque: boolean;
  /** Pulso en el que llegó lo último. */
  ultimo: number;
}

/** En qué anda un bot. */
export interface Mente {
  camino: number[];
  /** Pulso en el que vuelve a elegir adónde ir. */
  repiensa: number;
  blanco: number | null;
  /** Pulsos hasta animarse a tirar. */
  reaccion: number;
  /** Cuánto le pifia, en radianes. */
  pifia: number;
  /** Para dónde se corre de una bala, y hasta qué pulso. */
  corrida: Punto | null;
  correHasta: number;
}

/** Lo último que le pasó, para que el celular lo diga y vibre. */
export interface Aviso {
  n: number;
  t: 'rompi' | 'me_rompieron' | 'solo';
  /** El otro. */
  quien: string;
  puntos: number;
}

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  puntos: number;
  /** Los de esta ronda. */
  enRonda: number;
  tanque: Tanque;
  mando: Mando;
  mente: Mente;
  /** Nadie toca ese celular: su tanque está guardado. */
  dormido: boolean;
  /** Tanques rotos sin que lo rompan. */
  racha: number;
  aviso: Aviso | null;
  stats: { tiros: number; aciertos: number; rebotes: number; solo: number; roto: number; cajas: number; coronas: number; racha: number };
}

/** Lo que pasó en un pulso. La tele le pone ruido y humo. */
export type Suceso =
  | { t: 'tiro'; x: number; y: number; de: number }
  | { t: 'pica'; x: number; y: number }
  | { t: 'choque'; x: number; y: number }
  | { t: 'ladrillo'; x: number; y: number }
  | { t: 'barril'; x: number; y: number }
  | { t: 'escudo'; x: number; y: number }
  | { t: 'caja'; x: number; y: number; quien: number; poder: Poder }
  | { t: 'vuelve'; x: number; y: number; quien: number }
  | {
      t: 'roto';
      x: number;
      y: number;
      quien: number;
      /** Igual a `quien`: se dio solo. */
      de: number;
      puntos: number;
      como: 'directo' | 'rebote' | 'barril';
      /** Era el de la corona. */
      corona: boolean;
      racha: number;
    };

/**
 * intro → listos → jugando ⟲ → tabla ─┬─→ listos (otra ronda)
 *                                     └─→ final
 */
export type Fase = 'intro' | 'listos' | 'jugando' | 'tabla' | 'final';

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite mapas. */
  revancha: number;
  fase: Fase;
  /** Sube en cada cambio de fase; los clientes lo usan para animar. */
  paso: number;
  /** De 1 a REGLAS.rondas. */
  ronda: number;
  /** Qué mapa toca en cada ronda. */
  mapas: number[];
  /** El de ahora, con lo que ya se rompió. */
  mapa: Mapa;
  /** Cuenta todos los pulsos de la partida. */
  tick: number;
  /** Pulsos que le quedan a la ronda. */
  quedan: number;
  jugadores: Jugador[];
  balas: Bala[];
  cajas: Caja[];
  /** Pulsos hasta la próxima caja. */
  proximaCaja: number;
  /** Los de este pulso. */
  sucesos: Suceso[];
  /** El asiento del que va primero solo. */
  corona: number | null;
  /** De acá salen los números de balas, cajas y avisos. */
  serie: number;
  /** A quién le cambió algo en este pulso, además de los tanques y las balas. */
  cambio: 'nada' | 'tele' | 'todos';
  /** Al final: quiénes ya pidieron otra. */
  otraVez: JugadorId[];
  /** Los que se fueron de la sala al terminar: la revancha no los espera. */
  idos: JugadorId[];
  /** Ya pasó la espera: cualquiera que haya votado puede arrancar. */
  sinEsperar: boolean;
}
