/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Carpincho } from './carpinchos.js';
import type { Movida, Pista, Trampa } from './pista.js';

export type JugadorId = string;

/** Una ficha puesta: cobra `paga` si ese carpincho termina la vuelta adelante. */
export interface Ficha {
  carpincho: Carpincho;
  paga: number;
}

/** Qué hizo en esta ventana. `null` es que todavía no decidió. */
export type Decision = { t: 'ficha'; carpincho: Carpincho } | { t: 'paso' } | null;

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  monedas: number;
  /** Por quién hincha toda la carrera. */
  favorito: Carpincho | null;
  /** Las de esta vuelta. */
  fichas: Ficha[];
  decision: Decision;
  /** Ventanas seguidas que dejó pasar sin tocar nada. */
  dormido: number;
  /** Le queda la trampa de esta vuelta. */
  trampa: boolean;
  /** Cuántas veces alentó. No cambia nada: la tele lo hace saltar. */
  aliento: number;
  /** Lo que cobró al cerrar la vuelta. */
  cobro: { fichas: number; favorito: number };
  stats: { aciertos: number; perdidas: number; batacazo: number; pisadas: number };
}

/**
 * intro → favorito → largada → apostar ⇄ mover → cobrar ─┬─→ apostar (otra vuelta)
 *                                                        └─→ final
 */
export type Fase = 'intro' | 'favorito' | 'largada' | 'apostar' | 'mover' | 'cobrar' | 'final';

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite carrera. */
  revancha: number;
  fase: Fase;
  /** Sube en cada transición; los clientes lo usan para animar. */
  paso: number;
  vuelta: number;
  pista: Pista;
  /** La pista antes de `movidas`: desde ahí arranca la animación. */
  antes: Pista;
  movidas: Movida[];
  /** Los que todavía no tiraron en esta vuelta. */
  bolsa: Carpincho[];
  /** Lo que salió en esta vuelta, por carpincho. */
  dados: (number | null)[];
  trampas: Trampa[];
  /** Lo que paga cada uno en esta ventana. Cero: ya no puede ganar la vuelta. */
  pagos: number[];
  jugadores: Jugador[];
  /** Al final: quiénes ya pidieron otra. */
  otraVez: JugadorId[];
  /** Los que se fueron de la sala al terminar: la revancha no los espera. */
  idos: JugadorId[];
  /** Ya pasó la espera: cualquiera que haya votado puede arrancar. */
  sinEsperar: boolean;
}
