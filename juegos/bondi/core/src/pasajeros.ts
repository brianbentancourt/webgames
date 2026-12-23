/** Los pasajeros: cada carta es un número, y el número dice cuántas quejas trae. */

import { REGLAS } from './config.js';

export type Tipo = 'comun' | 'mochila' | 'parlante' | 'capicua';

export function tipoDe(n: number): Tipo {
  const s = String(n);
  if (s.length > 1 && s === [...s].reverse().join('')) return 'capicua';
  if (n % 10 === 0) return 'parlante';
  return n % 5 === 0 ? 'mochila' : 'comun';
}

export const quejasDe = (n: number): number => REGLAS.quejas[tipoDe(n)];

export const sumar = (cartas: readonly number[]): number => cartas.reduce((a, n) => a + quejasDe(n), 0);

export const mazoPara = (jugadores: number): number[] =>
  Array.from({ length: REGLAS.mazoPorJugador * jugadores + REGLAS.mazoDeMas }, (_, i) => i + 1);

const CARAS = [
  '👵', '🧔', '👩', '🤠', '👴', '🤓', '👨', '👷', '👧', '😎', '👱', '🤡', '👮', '👸', '🧙', '🧛', '🤖', '🎅', '👽', '🧟',
] as const;

/** Siempre la misma cara para el mismo número. */
export const caraDe = (n: number): string => CARAS[(n * 7) % CARAS.length]!;

/** Los cuatro bondis, siempre en el mismo lugar. */
export const BONDIS = [
  { nombre: 'Centro', color: '#e8503a', oscuro: '#a52d1c' },
  { nombre: 'Playa', color: '#2f9be0', oscuro: '#1a639a' },
  { nombre: 'Cancha', color: '#46b35a', oscuro: '#2a7539' },
  { nombre: 'Terminal', color: '#f0a92b', oscuro: '#a96f0c' },
] as const;

/** Cada bondi es la lista de los que van sentados, en orden. Nunca está vacío. */
export type Bondi = readonly number[];

export const ultimo = (b: Bondi): number => b[b.length - 1]!;

/**
 * A qué bondi sube: detrás del número más alto que sea menor que el suyo.
 * `null` si es más bajo que todos.
 */
export function destino(bondis: readonly Bondi[], carta: number): number | null {
  let mejor: number | null = null;
  bondis.forEach((b, i) => {
    if (ultimo(b) < carta && (mejor === null || ultimo(b) > ultimo(bondis[mejor]!))) mejor = i;
  });
  return mejor;
}

/** El que tiene menos quejas; si empatan, el más vacío. */
export const masLiviano = (bondis: readonly Bondi[]): number =>
  bondis.reduce((m, b, i) => {
    const dif = sumar(b) - sumar(bondis[m]!);
    return dif < 0 || (dif === 0 && b.length < bondis[m]!.length) ? i : m;
  }, 0);
