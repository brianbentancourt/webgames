/** Los bots completan la mesa. Calculan el riesgo a ojo y a veces se tientan. */

import type { Carta } from './cartas.js';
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

/** `blancos` son los que admite la carta. Un bot nunca se tira a sí mismo si hay otro. */
export function apuntaBot(yo: Jugador, p: Pendiente, blancos: readonly Jugador[], rng: Rng): JugadorId {
  const rivales = blancos.filter((j) => j.id !== yo.id);
  if (rivales.length === 0) return yo.id;
  const valor = (j: Jugador): number => {
    switch (p.carta.tipo) {
      // Al que más números tiene.
      case 'remolino':
        return numeros(j.mano).length * 10 + j.total / 100;
      // Al que menos juntó en la ronda.
      case 'hielo':
        return j.total / 4 - puntosDe(j.mano);
      // Al que va ganando.
      case 'mosquito':
        return j.total + puntosDe(j.mano);
      case 'mapache':
        return convieneRobarle(yo, j);
    }
  };
  return [...rivales].sort((a, b) => valor(b) - valor(a) || rng.siguiente() - 0.5)[0]!.id;
}

/** Como la carta sale al azar, se promedia: lo que ganaría (o perdería, si me quema) y algo por el daño. */
function convieneRobarle(yo: Jugador, otro: Jugador): number {
  const tengo = puntosDe(yo.mano);
  const mios = numeros(yo.mano);
  const trebol = yo.mano.some((c) => c.tipo === 'trebol');
  const conviene = (c: Carta): number => {
    const pierde = puntosDe(otro.mano) - puntosDe(otro.mano.filter((x) => x.id !== c.id));
    if (yo.situacion !== 'jugando') return pierde;
    if (c.tipo === 'numero' && mios.includes(c.n)) return (trebol ? 0 : -tengo) + pierde / 2;
    return puntosDe([...yo.mano, c]) - tengo + pierde / 2;
  };
  return otro.mano.reduce((a, c) => a + conviene(c), 0) / Math.max(1, otro.mano.length);
}
