/** Los bots completan la mesa. Cada uno apuesta a su manera, para que no jueguen todos igual. */

import { REGLAS } from './config.js';
import { TODOS, type Carpincho } from './carpinchos.js';
import type { EstadoPartida, Jugador } from './estado.js';
import { casillasLibres, orden, type Trampa } from './pista.js';
import type { Rng } from './rng.js';

/** Prudente, arriesgado o indeciso, según el lugar en la mesa. */
const estilo = (e: EstadoPartida, j: Jugador) => e.jugadores.filter((x) => x.bot).indexOf(j) % 3;

export function apuestaBot(e: EstadoPartida, j: Jugador, rng: Rng): Carpincho | null {
  const ventanas = e.bolsa.length;
  const quedan = REGLAS.fichas - j.fichas.length;
  if (quedan === 0) return null;
  const posibles = TODOS.filter((c) => e.pagos[c]! > 0);
  // Si sobran dados, a veces espera a ver cómo viene.
  if (quedan < ventanas && rng.suerte(0.4)) return null;

  const modo = estilo(e, j);
  const peso = (c: Carpincho) => {
    const chance = REGLAS.base / e.pagos[c]!;
    const cariño = j.favorito === c ? 1.6 : 1;
    if (modo === 0) return chance ** 2 * cariño;
    if (modo === 1) return Math.sqrt(chance) * (e.pagos[c]! >= REGLAS.pagaMax ? 0.4 : 1) * cariño;
    return chance * cariño;
  };
  const total = posibles.reduce((a, c) => a + peso(c), 0);
  let tiro = rng.siguiente() * total;
  for (const c of posibles) if ((tiro -= peso(c)) <= 0) return c;
  return posibles.at(-1) ?? null;
}

export const favoritoBot = (rng: Rng): Carpincho => rng.elegir(TODOS);

/** De vez en cuando tira algo cerca del que va primero: barro si no le conviene, pasto si sí. */
export function trampaBot(e: EstadoPartida, j: Jugador, rng: Rng): Trampa | null {
  if (!j.trampa || !rng.suerte(0.22)) return null;
  const primero = orden(e.pista)[0]!;
  const donde = e.pista.findIndex((pila) => pila.includes(primero));
  const cerca = casillasLibres(e.pista, e.trampas).filter((c) => c > donde - 2 && c <= donde + REGLAS.carasDado);
  if (cerca.length === 0) return null;
  const leConviene = j.favorito === primero || j.fichas.some((f) => f.carpincho === primero);
  return { casilla: rng.elegir(cerca), tipo: leConviene ? 'pasto' : 'barro', de: j.id };
}
