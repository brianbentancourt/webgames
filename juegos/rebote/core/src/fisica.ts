/** Movimiento y choques. Círculos contra casillas: nada más que eso. */

import { REGLAS } from './config.js';
import type { Bala, Punto } from './estado.js';
import { celda, esPiso, type Mapa } from './mapas.js';

/** Un ángulo entre -π y π. */
export const normal = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);

/** Gira `de` hacia `a` sin pasarse de `maximo`, por el lado corto. */
export function girar(de: number, a: number, maximo: number): number {
  const falta = normal(a - de);
  return normal(de + Math.max(-maximo, Math.min(maximo, falta)));
}

const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Saca un círculo de adentro de las paredes. Primero las caras y después las
 * esquinas: al revés, dos casillas pegadas frenan al que se desliza por la pared.
 */
export function sacarDeParedes(m: Mapa, p: Punto, radio: number): void {
  for (const esquinas of [false, true]) {
    for (let cy = Math.floor(p.y - radio); cy <= Math.floor(p.y + radio); cy++) {
      for (let cx = Math.floor(p.x - radio); cx <= Math.floor(p.x + radio); cx++) {
        if (esPiso(m, cx, cy)) continue;
        const dx = p.x - entre(p.x, cx, cx + 1);
        const dy = p.y - entre(p.y, cy, cy + 1);
        if ((dx !== 0 && dy !== 0) !== esquinas) continue;
        const d = Math.hypot(dx, dy);
        if (d >= radio) continue;
        if (d > 1e-6) {
          p.x += (dx / d) * (radio - d);
          p.y += (dy / d) * (radio - d);
        } else {
          // El centro quedó adentro: afuera por el lado más cercano.
          const lados = [p.x - cx, cx + 1 - p.x, p.y - cy, cy + 1 - p.y];
          const cual = lados.indexOf(Math.min(...lados));
          if (cual === 0) p.x = cx - radio;
          else if (cual === 1) p.x = cx + 1 + radio;
          else if (cual === 2) p.y = cy - radio;
          else p.y = cy + 1 + radio;
        }
      }
    }
  }
}

/** Separa dos tanques encimados, mitad y mitad. */
export function separar(a: Punto, b: Punto, minimo: number): void {
  const d = distancia(a, b);
  if (d >= minimo) return;
  const [nx, ny] = d > 1e-6 ? [(a.x - b.x) / d, (a.y - b.y) / d] : [1, 0];
  const empuje = (minimo - d) / 2;
  a.x += nx * empuje;
  a.y += ny * empuje;
  b.x -= nx * empuje;
  b.y -= ny * empuje;
}

/** ¿Una bala llega derecho de un punto al otro? */
export function lineaLibre(m: Mapa, a: Punto, b: Punto): boolean {
  const pasos = Math.ceil(distancia(a, b) / 0.2);
  for (let i = 1; i < pasos; i++) {
    const x = a.x + ((b.x - a.x) * i) / pasos;
    const y = a.y + ((b.y - a.y) * i) / pasos;
    if (!esPiso(m, Math.floor(x), Math.floor(y))) return false;
  }
  return true;
}

export type Golpe = { que: string; cx: number; cy: number };

/**
 * Mueve una bala `dt` segundos, un pulso como mucho: con más atravesaría una esquina.
 * Cada eje por separado: así rebota en la cara que tocó. Devuelve lo que golpeó, si
 * golpeó algo.
 */
export function avanzarBala(m: Mapa, b: Pick<Bala, 'x' | 'y' | 'vx' | 'vy' | 'rebotes'>, dt: number): Golpe | null {
  let golpe: Golpe | null = null;
  const x = b.x + b.vx * dt;
  if (esPiso(m, Math.floor(x), Math.floor(b.y))) b.x = x;
  else {
    golpe = { que: celda(m, Math.floor(x), Math.floor(b.y)), cx: Math.floor(x), cy: Math.floor(b.y) };
    b.vx = -b.vx;
  }
  const y = b.y + b.vy * dt;
  if (esPiso(m, Math.floor(b.x), Math.floor(y))) b.y = y;
  else {
    golpe ??= { que: celda(m, Math.floor(b.x), Math.floor(y)), cx: Math.floor(b.x), cy: Math.floor(y) };
    b.vy = -b.vy;
  }
  if (golpe !== null) b.rebotes += 1;
  return golpe;
}

/** El rebote contra un tanque con escudo: sale para el lado del que vino. */
export function rebotarEn(b: Bala, p: Punto): void {
  const d = distancia(b, p) || 1;
  const nx = (b.x - p.x) / d;
  const ny = (b.y - p.y) / d;
  const v = b.vx * nx + b.vy * ny;
  if (v < 0) {
    b.vx -= 2 * v * nx;
    b.vy -= 2 * v * ny;
  }
  const afuera = REGLAS.tanque.radio + REGLAS.bala.radio + 0.02;
  b.x = p.x + nx * afuera;
  b.y = p.y + ny * afuera;
  b.rebotes += 1;
}
