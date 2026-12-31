/**
 * Protocolo entre el servidor, la TV y los celulares. Los mensajes de sala son
 * iguales en todos los juegos; las jugadas son de este.
 */

import type { Aspecto } from '@asado/core';
import type { JugadorId, Modo } from './estado.js';
import type { VistaJugador, VistaTV } from './vistas.js';

/** Se sube cuando un cliente viejo deja de funcionar contra un servidor nuevo. */
export const VERSION_PROTOCOLO = 2;

/** Para que un proxy no corte el socket en los silencios de la sala. */
export const INTERVALO_PING_MS = 25_000;

export type MensajeSaliente =
  | {
      t: 'bienvenida';
      version: number;
      sala: string;
      jugador?: JugadorId;
      sesion?: string;
      sinTele?: boolean;
      /** La página del celu desde internet, para invitar. Falta si el servidor no tiene una. */
      direccionPublica?: string;
    }
  | {
      t: 'sala';
      codigo: string;
      jugadores: { id: JugadorId; nombre: string; listo: boolean; aspecto?: Aspecto }[];
      cuentaRegresiva?: number;
      bots: boolean;
      /** Falta si nadie lo cambió: es con tablero. */
      modo?: Modo;
    }
  | { t: 'tv'; vista: VistaTV }
  | { t: 'jugador'; vista: VistaJugador }
  /** La sala tiene tele y se cortó: todo queda en pausa hasta que vuelva o se cierre la sala. */
  | { t: 'tele'; estado: 'cortada' | 'volvio' | 'cerrada' }
  /** La sala pasó a otro juego: hay que ir a su página. Con `sesion` se entra solo. */
  | { t: 'mudar'; juego: string; sala: string; sesion?: string; sinTele?: boolean }
  | { t: 'en_espera' }
  | { t: 'error'; codigo: CodigoError; mensaje: string }
  | { t: 'pong' };

export type CodigoError =
  | 'sala_inexistente'
  | 'sala_llena'
  | 'sesion_invalida'
  | 'fuera_de_fase'
  | 'jugada_invalida'
  | 'mensaje_ilegible';

export const CLAVE_REINTENTO_VERSION = 'empujones.recargado-por-version';

/** Ante una versión distinta se recarga una sola vez; si no alcanza, se avisa. */
export function decidirPorVersion(versionServidor: number, yaSeRecargo: boolean): 'seguir' | 'recargar' | 'rendirse' {
  if (versionServidor === VERSION_PROTOCOLO) return 'seguir';
  return yaSeRecargo ? 'rendirse' : 'recargar';
}
