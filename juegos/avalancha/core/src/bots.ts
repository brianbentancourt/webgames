/** El rival de la casa: mira un movimiento adelante y a veces duda. A propósito, ganable. */

import type { Rng } from './rng.js';
import { REGLAS } from './config.js';
import { DIRECCIONES, ESQUINAS, deslizar, lejania, libres, mayor, type Celdas, type Direccion, type Esquina } from './tablero.js';

/** Apunta a la esquina más cercana a la bola más grande del otro. */
export function apuntaBot(rival: Celdas): Esquina {
  const celda = rival.findIndex((f) => f !== null && f.nivel === mayor(rival));
  return ESQUINAS.reduce((a, b) => (lejania(celda, b) < lejania(celda, a) ? b : a));
}

/** `amenaza`: le viene una avalancha, y conviene juntar para frenarla. */
export function mueveBot(celdas: Celdas, rng: Rng, amenaza = false): Direccion | null {
  // Duda: deja pasar el pulso sin mover.
  if (rng.suerte(0.2)) return null;
  let mejor: { dir: Direccion; valor: number } | null = null;
  for (const dir of DIRECCIONES) {
    const m = deslizar(celdas, dir);
    if (!m.cambio) continue;
    const enEsquina = m.celdas[12]?.nivel === mayor(m.celdas) ? 3 : 0;
    const defensa = amenaza ? m.fusiones.filter((f) => f.nivel >= REGLAS.nivelFreno).length * 4 : 0;
    const valor = defensa + libres(m.celdas).length * 2 + m.rotas * 2 + enEsquina + rng.siguiente() * 4;
    if (!mejor || valor > mejor.valor) mejor = { dir, valor };
  }
  return mejor?.dir ?? null;
}
