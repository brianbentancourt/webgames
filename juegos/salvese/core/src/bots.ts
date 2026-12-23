/**
 * Los bots completan la mesa. No son genios a propósito: van al oro, lo guardan
 * cuando llevan bastante, a veces tiran una bomba donde creen que va a estar el que
 * más lleva, y se equivocan.
 */

import type { EstadoPartida, Jugada, Jugador, Pos } from './estado.js';
import { adentro, casillasAlcanzables, distancia, explosion, igual } from './mapa.js';
import { subeElAgua } from './maquina.js';
import type { Rng } from './rng.js';

function atractivo(estado: EstadoPartida, p: Pos, lleva: number): number {
  const pila = estado.oro.find((o) => igual(o, p))?.v ?? 0;
  let v = pila;
  if (estado.cofre) v += estado.cofre.v / (1 + distancia(p, estado.cofre) * 1.5);
  if (estado.carpa) v += (lleva * 0.8) / (1 + distancia(p, estado.carpa));
  // Las pilas cercanas también tiran: evita quedarse quieto en un desierto.
  for (const o of estado.oro) v += o.v / (6 * (1 + distancia(p, o)) ** 2);
  if (subeElAgua(estado.turno) && !adentro(estado, p, estado.nivel + 1)) v -= 3 + (lleva + pila) / 2;
  return v;
}

function mejorCasilla(estado: EstadoPartida, casillas: Pos[], lleva: number, rng: Rng, evitar: Pos[] = []): Pos {
  let mejor = casillas[0]!;
  let puntaje = -Infinity;
  for (const c of casillas) {
    const castigo = evitar.some((e) => igual(e, c)) ? 20 : 0;
    const n = atractivo(estado, c, lleva) + rng.siguiente() * 4 - castigo;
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
    const destino = mejorCasilla(estado, casillasAlcanzables(estado, victima.pos, false), victima.oro, rng);
    const pisa = explosion(estado, destino);
    const ir = mejorCasilla(estado, casillasAlcanzables(estado, yo.pos, true), yo.oro, rng, pisa);
    return { ir, bomba: destino };
  }
  return { ir: mejorCasilla(estado, casillasAlcanzables(estado, yo.pos, false), yo.oro, rng), bomba: null };
}
