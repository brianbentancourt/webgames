/** Los bots completan la mesa. Calculan el riesgo a ojo y a veces se tientan. */

import { REGLAS } from './config.js';
import type { EstadoPartida, Jugador, JugadorId, Pendiente } from './estado.js';
import { numeros, puntosDe } from './puntos.js';
import type { Rng } from './rng.js';

export function pideBot(estado: EstadoPartida, yo: Jugador, rng: Rng): boolean {
  if (yo.mano.some((c) => c.tipo === 'trebol')) return true;
  const mios = new Set(numeros(yo.mano));
  // Cuenta las cartas que quedan, como haría alguien atento.
  const repetidas = estado.mazo.filter((c) => c.tipo === 'numero' && mios.has(c.n)).length;
  const riesgo = repetidas / Math.max(1, estado.mazo.length);
  const aguante = 0.22 + rng.siguiente() * 0.2;
  return puntosDe(yo.mano) < 12 || riesgo < aguante || yo.total + puntosDe(yo.mano) < REGLAS.meta / 6;
}

export function apuntaBot(estado: EstadoPartida, p: Pendiente, rng: Rng): JugadorId {
  const rivales = estado.jugadores.filter((j) => j.situacion === 'jugando' && j.id !== p.de);
  if (rivales.length === 0) return p.de;
  // El remolino, al que más números tiene; el hielo, al que menos juntó.
  const valor = (j: Jugador) =>
    p.tipo === 'remolino' ? numeros(j.mano).length * 10 + j.total / 100 : j.total / 4 - puntosDe(j.mano);
  return [...rivales].sort((a, b) => valor(b) - valor(a) || rng.siguiente() - 0.5)[0]!.id;
}
