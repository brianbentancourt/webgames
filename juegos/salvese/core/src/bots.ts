/**
 * Los bots completan la mesa. No son genios a propósito: van al oro, a veces
 * tiran una bomba donde creen que va a estar el más rico, y se equivocan.
 */

import type { EstadoPartida, Jugada, Jugador, Pos } from './estado.js';
import { casillasAlcanzables, distancia, explosion, igual } from './mapa.js';
import type { Rng } from './rng.js';

function atractivo(estado: EstadoPartida, p: Pos): number {
  let v = estado.oro.find((o) => igual(o, p))?.v ?? 0;
  if (estado.cofre) v += estado.cofre.v / (1 + distancia(p, estado.cofre) * 1.5);
  // Las pilas cercanas también tiran: evita quedarse quieto en un desierto.
  for (const o of estado.oro) v += o.v / (6 * (1 + distancia(p, o)) ** 2);
  return v;
}

function mejorCasilla(estado: EstadoPartida, casillas: Pos[], rng: Rng, evitar: Pos[] = []): Pos {
  let mejor = casillas[0]!;
  let puntaje = -Infinity;
  for (const c of casillas) {
    const castigo = evitar.some((e) => igual(e, c)) ? 20 : 0;
    const n = atractivo(estado, c) + rng.siguiente() * 4 - castigo;
    if (n > puntaje) {
      puntaje = n;
      mejor = c;
    }
  }
  return mejor;
}

export function jugadaBot(estado: EstadoPartida, yo: Jugador, rng: Rng): Jugada {
  const rivales = estado.jugadores.filter((j) => j.id !== yo.id && j.oro >= 5);
  if (estado.turno >= yo.bombaDesde && rivales.length > 0 && rng.suerte(0.4)) {
    const victima = [...rivales].sort((a, b) => b.oro - a.oro)[0]!;
    const destino = mejorCasilla(estado, casillasAlcanzables(estado, victima.pos, false), rng);
    const pisa = explosion(estado, destino);
    const ir = mejorCasilla(estado, casillasAlcanzables(estado, yo.pos, true), rng, pisa);
    return { ir, bomba: destino };
  }
  return { ir: mejorCasilla(estado, casillasAlcanzables(estado, yo.pos, false), rng), bomba: null };
}
