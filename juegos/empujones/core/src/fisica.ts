/** Movimiento, empujones y bordes: igual en todos los minijuegos. */

import { REGLAS, PULSOS, pulsos } from './config.js';
import { jugando, type EstadoPartida, type Jugador, type Punto, type Rect } from './estado.js';

export const normal = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);
export const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const centroDe = (r: Rect): Punto => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
export const adentro = (r: Rect, p: Punto, margen = 0) =>
  p.x >= r.x0 + margen && p.x <= r.x1 - margen && p.y >= r.y0 + margen && p.y <= r.y1 - margen;

export const radio = (j: Pick<Jugador, 'maldad'>) => REGLAS.radio * (j.maldad === 'cabezon' ? REGLAS.maldades.cabezon : 1);

/** Lleva la velocidad hacia la que pide el pulgar. */
export function acelerar(j: Jugador, quiere: Punto, agarre: number): void {
  const k = 1 - Math.exp(-agarre / PULSOS);
  j.vx += (quiere.x - j.vx) * k;
  j.vy += (quiere.y - j.vy) * k;
}

/** Para dónde sale el empujón: si iba casi derecho a alguien, va derecho a alguien. */
export function apuntar(e: EstadoPartida, i: number, rumbo: number): number {
  const yo = e.jugadores[i]!;
  let mejor = rumbo;
  let menor: number = REGLAS.empujon.ayuda.angulo;
  if (yo.bot) return rumbo;
  e.jugadores.forEach((o, k) => {
    if (k === i || !jugando(o) || distancia(yo, o) > REGLAS.empujon.ayuda.alcance) return;
    const a = Math.atan2(o.y - yo.y, o.x - yo.x);
    const dif = Math.abs(normal(a - rumbo));
    if (dif < menor) {
      menor = dif;
      mejor = a;
    }
  });
  return mejor;
}

/** Quién le pega a quién en este pulso. Se mira todo antes de mover a nadie: de frente, vuelan los dos. */
export function golpes(e: EstadoPartida): { de: number; a: number }[] {
  const res: { de: number; a: number }[] = [];
  e.jugadores.forEach((j, i) => {
    if (!jugando(j) || j.arranque <= 0) return;
    let cerca = -1;
    e.jugadores.forEach((o, k) => {
      if (k === i || !jugando(o) || distancia(j, o) > radio(j) + radio(o) + 0.14) return;
      if ((o.x - j.x) * j.vx + (o.y - j.y) * j.vy <= 0) return;
      if (cerca < 0 || distancia(j, o) < distancia(j, e.jugadores[cerca]!)) cerca = k;
    });
    if (cerca >= 0) res.push({ de: i, a: cerca });
  });
  return res;
}

export function volar(j: Jugador, o: Jugador): Punto {
  const v = Math.hypot(j.vx, j.vy) || 1;
  const d = distancia(j, o) || 1;
  // Mitad para donde iba y mitad para donde estaba el otro: se puede apuntar, sin que sea billar.
  const x = j.vx / v + (o.x - j.x) / d;
  const y = j.vy / v + (o.y - j.y) / d;
  const largo = Math.hypot(x, y) || 1;
  const fuerza = REGLAS.empujon.golpe * (j.maldad === 'fideo' ? REGLAS.maldades.fideo : 1);
  return { x: (x / largo) * fuerza, y: (y / largo) * fuerza };
}

/** Separa dos encimados, mitad y mitad. */
export function separar(a: Punto, b: Punto, minimo: number): void {
  const d = distancia(a, b);
  if (d >= minimo) return;
  const [nx, ny] = d > 1e-6 ? [(a.x - b.x) / d, (a.y - b.y) / d] : [1, 0];
  const cuanto = (minimo - d) / 2;
  a.x += nx * cuanto;
  a.y += ny * cuanto;
  b.x -= nx * cuanto;
  b.y -= ny * cuanto;
}

/** Contra la pared se rebota con la mitad. */
export function contraParedes(j: Jugador, r: Rect): void {
  const m = radio(j);
  if (j.x < r.x0 + m || j.x > r.x1 - m) {
    j.x = entre(j.x, r.x0 + m, r.x1 - m);
    j.vx *= -0.5;
  }
  if (j.y < r.y0 + m || j.y > r.y1 - m) {
    j.y = entre(j.y, r.y0 + m, r.y1 - m);
    j.vy *= -0.5;
  }
}

/** La parrilla quema: no se camina por arriba. */
export function contraParrilla(j: Jugador, c: Punto): void {
  const minimo = REGLAS.manotazo.parrilla + radio(j);
  const d = distancia(j, c);
  if (d >= minimo) return;
  const [nx, ny] = d > 1e-6 ? [(j.x - c.x) / d, (j.y - c.y) / d] : [1, 0];
  j.x = c.x + nx * minimo;
  j.y = c.y + ny * minimo;
  const v = j.vx * nx + j.vy * ny;
  if (v < 0) {
    j.vx -= 1.4 * v * nx;
    j.vy -= 1.4 * v * ny;
  }
}

export const avanzar = (p: Punto & { vx: number; vy: number }): void => {
  p.x += p.vx / PULSOS;
  p.y += p.vy / PULSOS;
};

export const aturdir = (o: Jugador, v: Punto): void => {
  Object.assign(o, { vx: v.x, vy: v.y, arranque: 0, aturdido: pulsos(REGLAS.empujon.aturde) });
};
