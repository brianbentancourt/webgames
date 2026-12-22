/** El rival de la casa: mira un movimiento adelante y a veces duda. A propósito, ganable. */

import type { Rng } from './rng.js';
import { DIRECCIONES, deslizar, libres, mayor, type Celdas, type Direccion } from './tablero.js';

export function mueveBot(celdas: Celdas, rng: Rng): Direccion | null {
  // Duda: deja pasar el pulso sin mover.
  if (rng.suerte(0.2)) return null;
  let mejor: { dir: Direccion; valor: number } | null = null;
  for (const dir of DIRECCIONES) {
    const m = deslizar(celdas, dir);
    if (!m.cambio) continue;
    const enEsquina = m.celdas[12]?.nivel === mayor(m.celdas) ? 3 : 0;
    const valor = libres(m.celdas).length * 2 + m.rotas * 2 + enEsquina + rng.siguiente() * 4;
    if (!mejor || valor > mejor.valor) mejor = { dir, valor };
  }
  return mejor?.dir ?? null;
}
