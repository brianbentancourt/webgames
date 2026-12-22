/**
 * Registro de salas y partidas: una línea por cosa que pasa, para reconstruir
 * una noche después. Se lee con `docker compose logs -t juegos` (la hora la
 * pone Docker).
 */

import type { Sala } from './salas.js';

export function registrar(sala: Pick<Sala, 'juego' | 'codigo'>, texto: string): void {
  console.log(`[${sala.juego} ${sala.codigo}] ${texto}`);
}

/** Los nombres los escribe cualquiera: entre comillas no pueden partir la línea. */
export const comillas = (nombre: string): string => JSON.stringify(nombre);
