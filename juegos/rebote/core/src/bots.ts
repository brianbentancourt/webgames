/** Los bots. Juegan con el mismo joystick que las personas, y pifian como ellas. */

import { REGLAS, pulsos } from './config.js';
import type { EstadoPartida, Jugador, Mente, Punto } from './estado.js';
import { distancia, lineaLibre, normal } from './fisica.js';
import { ALTO, ANCHO, centro, indiceDe, pisos, type Mapa } from './mapas.js';
import type { Rng } from './rng.js';

const ALCANCE = 10;
/** Cuántos segundos sostiene un bot el lado que eligió para esquivar: si no, tiembla. */
const ESQUIVA = 0.2;

export const menteNueva = (): Mente => ({
  camino: [],
  repiensa: 0,
  blanco: null,
  reaccion: 0,
  pifia: 0,
  corrida: null,
  correHasta: 0,
});

export const vivo = (j: Jugador) => !j.dormido && j.tanque.vuelve === null;

/** Las casillas para ir de una a otra, sin contar la de salida. Vacío si no se puede. */
export function camino(m: Mapa, desde: number, hasta: number): number[] {
  if (desde === hasta) return [];
  // Se busca de atrás para adelante: así cada casilla sabe cuál sigue.
  const sigue = new Map<number, number>([[hasta, hasta]]);
  const cola = [hasta];
  for (let i = 0; i < cola.length; i++) {
    const c = cola[i]!;
    if (c === desde) break;
    const cx = c % ANCHO;
    const cy = Math.floor(c / ANCHO);
    for (const [x, y] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]] as const) {
      const v = y * ANCHO + x;
      if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO || m[v] !== '.' || sigue.has(v)) continue;
      sigue.set(v, c);
      cola.push(v);
    }
  }
  if (!sigue.has(desde)) return [];
  const res: number[] = [];
  for (let c = desde; c !== hasta; ) {
    c = sigue.get(c)!;
    res.push(c);
  }
  return res;
}

/** Para dónde correrse si viene una bala. */
function esquivar(e: EstadoPartida, i: number): Punto | null {
  const t = e.jugadores[i]!.tanque;
  const v = REGLAS.bala.velocidad;
  for (const b of e.balas) {
    if (b.de === i && b.rebotes === 0) continue;
    // A una de cada tres ni la ve venir.
    if ((b.id * 7 + i) % 3 === 0) continue;
    const dx = t.x - b.x;
    const dy = t.y - b.y;
    const falta = (dx * b.vx + dy * b.vy) / v;
    if (falta < 0 || falta > 3.2) continue;
    const lado = (dx * b.vy - dy * b.vx) / v;
    if (Math.abs(lado) > 0.6) continue;
    const s = lado >= 0 ? 1 : -1;
    return { x: (b.vy / v) * s, y: (-b.vx / v) * s };
  }
  return null;
}

function masCerca<T extends Punto>(p: Punto, lista: readonly T[]): T | null {
  let mejor: T | null = null;
  for (const x of lista) if (mejor === null || distancia(p, x) < distancia(p, mejor)) mejor = x;
  return mejor;
}

function destino(e: EstadoPartida, i: number, rng: Rng): Punto {
  const t = e.jugadores[i]!.tanque;
  const caja = masCerca(t, e.cajas);
  if (caja !== null && t.poder === null && distancia(t, caja) < 12 && rng.suerte(0.6)) return caja;
  const rey = e.corona !== null && e.corona !== i ? e.jugadores[e.corona]! : null;
  if (rey !== null && vivo(rey) && rng.suerte(0.35)) return rey.tanque;
  const rival = masCerca(t, e.jugadores.filter((j, k) => k !== i && vivo(j)).map((j) => j.tanque));
  return rival !== null && rng.suerte(0.85) ? rival : centro(rng.elegir(pisos(e.mapa)));
}

const pifia = (rng: Rng) => (rng.siguiente() - 0.5) * 0.42;

/** Decide qué hace el bot en este pulso y lo deja en su mando. */
export function pensar(e: EstadoPartida, i: number, rng: Rng): void {
  const { mente, mando, tanque: t } = e.jugadores[i]!;
  Object.assign(mando, { x: 0, y: 0, gatillo: false, toque: false });

  const alaVista = e.jugadores.filter(
    (j, k) => k !== i && vivo(j) && j.tanque.inmune === 0 && distancia(t, j.tanque) < ALCANCE && lineaLibre(e.mapa, t, j.tanque),
  );
  const o = masCerca(t, alaVista.map((j) => j.tanque));

  if (o === null) {
    mente.blanco = null;
    if (e.tick >= mente.repiensa || mente.camino.length === 0) {
      mente.camino = camino(e.mapa, indiceDe(t), indiceDe(destino(e, i, rng)));
      mente.repiensa = e.tick + pulsos(0.8 + rng.siguiente());
    }
    while (mente.camino.length > 0 && distancia(t, centro(mente.camino[0]!)) < 0.3) mente.camino.shift();
    const sigue = mente.camino[0];
    if (sigue !== undefined) {
      const p = centro(sigue);
      const a = Math.atan2(p.y - t.y, p.x - t.x);
      mando.x = Math.cos(a);
      mando.y = Math.sin(a);
    }
  } else {
    const blanco = e.jugadores.findIndex((j) => j.tanque === o);
    if (mente.blanco !== blanco) {
      mente.blanco = blanco;
      mente.reaccion = pulsos(0.35 + rng.siguiente() * 0.5);
      mente.pifia = pifia(rng);
    }
    const d = distancia(t, o);
    // Le tira un poco adelante, como cualquiera.
    const vuelo = (d / REGLAS.bala.velocidad) * 0.6;
    const a = Math.atan2(o.y + o.vy * vuelo - t.y, o.x + o.vx * vuelo - t.x) + mente.pifia;
    const empuje = d > 4.5 ? 1 : 0.25;
    mando.x = Math.cos(a) * empuje;
    mando.y = Math.sin(a) * empuje;
    mente.reaccion -= 1;
    if (mente.reaccion <= 0 && t.recarga <= 0 && Math.abs(normal(a - t.a)) < 0.15) {
      mando.toque = true;
      mente.reaccion = pulsos(t.poder === 'metralla' ? 0.1 : 0.45 + rng.siguiente() * 0.6);
      mente.pifia = pifia(rng);
    }
  }

  if (e.tick >= mente.correHasta) {
    mente.corrida = esquivar(e, i);
    if (mente.corrida !== null) mente.correHasta = e.tick + pulsos(ESQUIVA);
  }
  if (mente.corrida !== null) Object.assign(mando, mente.corrida);
}
