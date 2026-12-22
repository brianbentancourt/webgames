/** Geometría del tablero: vecinos, alcance y explosiones. */

import { REGLAS } from './config.js';
import type { Pos } from './estado.js';

export interface Mapa {
  ancho: number;
  alto: number;
  rocas: Pos[];
}

export const clave = (p: Pos) => `${p.x},${p.y}`;
export const igual = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const distancia = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export const adentro = (m: Mapa, p: Pos) => p.x >= 0 && p.y >= 0 && p.x < m.ancho && p.y < m.alto;

const DIRECCIONES = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
] as const;

export const vecinos = (m: Mapa, p: Pos): Pos[] =>
  DIRECCIONES.map((d) => ({ x: p.x + d.x, y: p.y + d.y })).filter((q) => adentro(m, q));

/** Todas las casillas a las que se llega en `pasos`, con el camino para animar. */
export function alcance(m: Mapa, desde: Pos, pasos: number): Map<string, Pos[]> {
  const rocas = new Set(m.rocas.map(clave));
  const rutas = new Map<string, Pos[]>([[clave(desde), [desde]]]);
  let frente: Pos[] = [desde];
  for (let n = 0; n < pasos; n++) {
    const siguiente: Pos[] = [];
    for (const p of frente) {
      for (const q of vecinos(m, p)) {
        const k = clave(q);
        if (rocas.has(k) || rutas.has(k)) continue;
        rutas.set(k, [...rutas.get(clave(p))!, q]);
        siguiente.push(q);
      }
    }
    frente = siguiente;
  }
  return rutas;
}

export const casillasAlcanzables = (m: Mapa, desde: Pos, conBomba: boolean): Pos[] =>
  [...alcance(m, desde, conBomba ? REGLAS.pasosConBomba : REGLAS.pasosCorriendo).values()].map((r) => r.at(-1)!);

/** La bomba agarra la casilla y las cuatro de al lado. */
export const explosion = (m: Mapa, p: Pos): Pos[] => [p, ...vecinos(m, p)];
