/** Geometría del tablero: vecinos, alcance y explosiones. */

import { REGLAS } from './config.js';
import type { Pos } from './estado.js';

export interface Mapa {
  ancho: number;
  alto: number;
  rocas: Pos[];
  /** Anillos del borde bajo el agua. */
  nivel: number;
}

export const clave = (p: Pos) => `${p.x},${p.y}`;
export const igual = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const distancia = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * Tierra firme del tablero: lo que está bajo el agua no se pisa ni se bombardea.
 * El último anillo come solo los costados, así queda una isla donde entran todos.
 */
export const adentro = (m: Mapa, p: Pos, nivel = m.nivel) => {
  const mx = nivel;
  const my = Math.min(nivel, 2);
  return p.x >= mx && p.y >= my && p.x < m.ancho - mx && p.y < m.alto - my;
};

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

/** Todas las casillas secas y sin roca. */
export function pisables(m: Mapa, nivel = m.nivel): Pos[] {
  const rocas = new Set(m.rocas.map(clave));
  const lista: Pos[] = [];
  for (let y = 0; y < m.alto; y++) {
    for (let x = 0; x < m.ancho; x++) if (adentro(m, { x, y }, nivel) && !rocas.has(clave({ x, y }))) lista.push({ x, y });
  }
  return lista;
}

/**
 * Que las rocas no arruinen el final: en cada nivel la tierra queda unida y,
 * desde cualquier casilla que se va a inundar, corriendo se llega a una seca.
 */
export function seSalvaDelAgua(m: Mapa): boolean {
  for (let nivel = 0; nivel <= REGLAS.turnosAgua; nivel++) {
    const seco = { ...m, nivel };
    const tierra = pisables(seco);
    if (alcance(seco, tierra[0]!, tierra.length).size !== tierra.length) return false;
    if (nivel === REGLAS.turnosAgua) break;
    for (const p of tierra) {
      if (!casillasAlcanzables(seco, p, false).some((q) => adentro(m, q, nivel + 1))) return false;
    }
  }
  return true;
}

/** La bomba agarra la casilla y las cuatro de al lado. */
export const explosion = (m: Mapa, p: Pos): Pos[] => [p, ...vecinos(m, p)];
