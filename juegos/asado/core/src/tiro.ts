/** La empanada que vuela. Se apunta sola: jugando con los ojos en la tele, nadie va a embocar un ángulo. */

import { ALTO_REJA, DT, PULSOS, REGLAS, palomaEn, type Escena } from './fisica.js';
import type { Punto } from './terraza.js';

export const TIRO = {
  velocidad: 13,
  peso: 18,
  /** Hasta dónde busca a quién darle. */
  alcance: 9,
  /** A qué distancia del centro pega. */
  toca: 0.95,
  /** Pulsos entre un tiro y el que sigue: lo que tarda en llegar, para no gastar dos en lo mismo. */
  cada: 30,
  /** Pulsos hasta que se pierde sola. */
  dura: 90,
} as const;

export interface Tiro {
  id: number;
  /** Quién la tiró. */
  n: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  /** Si iba a una paloma o a una burbuja, a los compañeros del medio los pasa de largo. */
  paraCompa: boolean;
  /** A cuál paloma o a quién: otro que tira busca algo distinto. */
  a: string;
}

export type Vuelo = Pick<Tiro, 'x' | 'y' | 'vx' | 'vy'>;

/** Dónde va a estar en `s` segundos. La tele lo usa para dibujar el presente. */
export const vueloEn = (t: Vuelo, s: number): Punto => ({ x: t.x + t.vx * s, y: t.y + t.vy * s - (TIRO.peso * s * s) / 2 });

export function volar(t: Vuelo): void {
  Object.assign(t, vueloEn(t, DT));
  t.vy -= TIRO.peso * DT;
}

/** Pega en las terrazas y en la reja cerrada. A los toldos, las chapas y los andamios los atraviesa. */
export const choca = (e: Escena, { x, y }: Punto): boolean =>
  y < 0 ||
  e.terrazas.some((t) => x > t.desde && x < t.hasta && y < t.techo) ||
  (e.reja !== null && e.reja.queda === 0 && Math.abs(x - e.reja.x) < 0.3 && y < e.reja.piso + ALTO_REJA);

export const centroPaloma = (e: Escena, i: number, tick = e.tick): Punto => ({ x: palomaEn(e.palomas[i]!, tick), y: e.palomas[i]!.y + 0.45 });

/** Con qué envión llega de un punto al otro, o `null` si hay algo en el medio. `donde` dice por dónde va a andar para entonces. */
function apuntar(e: Escena, desde: Punto, donde: (s: number) => Punto): Vuelo | null {
  const ya = donde(0);
  const s = Math.max(0.15, Math.hypot(ya.x - desde.x, ya.y - desde.y) / TIRO.velocidad);
  const a = donde(s);
  const v: Vuelo = { ...desde, vx: (a.x - desde.x) / s, vy: (a.y - desde.y) / s + (TIRO.peso * s) / 2 };
  // El último pedacito no se mira: ya pegó.
  for (let i = 1; i / PULSOS < s - 0.05; i++) if (choca(e, vueloEn(v, i / PULSOS))) return null;
  return v;
}

export interface Blanco {
  que: 'paloma' | 'burbuja' | 'compa';
  /** `paloma2`, `burbuja0`. */
  id: string;
  donde: (s: number) => Punto;
}

/** Primero lo que tiene adelante, lo más cercano; después una burbuja atrás; y si no, un compañero adelante. */
export function elegir(e: Escena, desde: Punto, mira: 1 | -1, blancos: readonly Blanco[]): { vuelo: Vuelo; blanco: Blanco | null } {
  const orden = blancos
    .map((b) => {
      const p = b.donde(0);
      const dx = (p.x - desde.x) * mira;
      const lejos = Math.hypot(p.x - desde.x, p.y - desde.y);
      const adelante = dx > (b.que === 'compa' ? 1.2 : -0.2);
      const clase = b.que === 'compa' ? (adelante ? 2 : -1) : adelante ? 0 : b.que === 'burbuja' ? 1 : -1;
      return { b, lejos, clase };
    })
    .filter((o) => o.clase >= 0 && o.lejos <= TIRO.alcance)
    .sort((p, q) => p.clase - q.clase || p.lejos - q.lejos);
  for (const { b } of orden) {
    const vuelo = apuntar(e, desde, b.donde);
    if (vuelo !== null) return { vuelo, blanco: b };
  }
  return { vuelo: { ...desde, vx: mira * 11, vy: 4 }, blanco: null };
}

export const pega = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y) < TIRO.toca;
