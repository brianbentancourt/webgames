/**
 * Los minijuegos que salen de otros juegos de la casa. Rebote presta los mapas y cómo
 * pican las pelotas; el bondi, los lugares contados; el Gran Premio, el carpincho.
 */

import { ANCHO as ANCHO_MAPA, MAPAS, avanzarBala, conCelda, esPiso, lineaLibre, sacarDeParedes } from '@rebote/core';
import { ALTO, ANCHO, PULSOS, REGLAS, pulsos } from './config.js';
import { jugando, tieneCarpincho, type EstadoPartida, type Pelota, type Punto, type Rect } from './estado.js';
import { adentro, aturdir, centroDe, distancia, entre, normal, radio } from './fisica.js';
import { avisar, cambio, enPractica, pasa } from './mundo.js';
import type { Rng } from './rng.js';

const { pelotazo: PELOTAZO, bondi: BONDI, carpincho: CARPINCHO } = REGLAS;

/* Rebote ------------------------------------------------------------------- */

/** El mapa de Rebote es una casilla más ancho por lado: ese borde y la primera fila son pared. */
const CORRE = { x: 1, y: -0.25 };
export const SUELO_PELOTAZO: Rect = { x0: 0, y0: 1.25, x1: ANCHO, y1: ALTO - 0.25 };
export const aMapa = (p: Punto): Punto => ({ x: p.x + CORRE.x, y: p.y + CORRE.y });
export const deMapa = (p: Punto): Punto => ({ x: p.x - CORRE.x, y: p.y - CORRE.y });

/** Los más abiertos: acá los que corren son más gordos que un tanque. */
export const MAPAS_PELOTAZO = [0, 3, 4].map((i) =>
  [...MAPAS[i]!.mapa]
    .map((c, k) => {
      const x = k % ANCHO_MAPA;
      if (x === 0 || x === ANCHO_MAPA - 1 || k < ANCHO_MAPA) return '#';
      return c === 'o' ? '+' : c;
    })
    .join(''),
);

/** Un lugar al azar en el que se puede estar parado, lejos de los demás. */
function lugarLibre(mapa: string, otros: Punto[], rng: Rng): Punto {
  let mejor: Punto = { x: ANCHO / 2, y: ALTO / 2 };
  let lejos = -1;
  const libres = [...mapa].flatMap((c, k) => (c === '.' ? [k] : []));
  for (let n = 0; n < 24; n++) {
    const k = rng.elegir(libres);
    const p = deMapa({ x: (k % ANCHO_MAPA) + 0.5, y: Math.floor(k / ANCHO_MAPA) + 0.5 });
    const d = Math.min(99, ...otros.map((o) => distancia(o, p)));
    if (d > lejos) [mejor, lejos] = [p, d];
  }
  return mejor;
}

export function armarPelotazo(e: EstadoPartida, rng: Rng): void {
  // En la práctica y en el de verdad, el mismo.
  e.mapa = MAPAS_PELOTAZO[(e.semilla.length + e.revancha + e.semilla.charCodeAt(0)) % MAPAS_PELOTAZO.length]!;
  const puestos: Punto[] = [];
  for (const j of e.jugadores) {
    const p = lugarLibre(e.mapa, puestos, rng);
    puestos.push(p);
    Object.assign(j, p, { a: Math.atan2(ALTO / 2 - p.y, ANCHO / 2 - p.x) });
  }
}

export function contraMapa(e: EstadoPartida, j: Punto & { vx: number; vy: number }): void {
  const p = aMapa(j);
  sacarDeParedes(e.mapa, p, REGLAS.radio - 0.04);
  const q = deMapa(p);
  // Lo que iba contra la pared se pierde: si no, el que voló se queda pegado.
  if (Math.abs(q.x - j.x) > 1e-4) j.vx *= 0.4;
  if (Math.abs(q.y - j.y) > 1e-4) j.vy *= 0.4;
  Object.assign(j, q);
}

export const seVen = (e: EstadoPartida, a: Punto, b: Punto) => lineaLibre(e.mapa, aMapa(a), aMapa(b));

export function tirarPelota(e: EstadoPartida, i: number): void {
  const j = e.jugadores[i]!;
  if (!j.bot) {
    let menor: number = PELOTAZO.ayuda.angulo;
    let mejor = j.a;
    e.jugadores.forEach((o, k) => {
      if (k === i || !jugando(o) || distancia(j, o) > PELOTAZO.ayuda.alcance || !seVen(e, j, o)) return;
      const vuelo = (distancia(j, o) / PELOTAZO.velocidad) * 0.6;
      const a = Math.atan2(o.y + o.vy * vuelo - j.y, o.x + o.vx * vuelo - j.x);
      const dif = Math.abs(normal(a - j.a));
      if (dif < menor) [menor, mejor] = [dif, a];
    });
    j.a = mejor;
  }
  j.recarga = pulsos(PELOTAZO.recarga);
  const punta = { x: j.x + Math.cos(j.a) * 0.55, y: j.y + Math.sin(j.a) * 0.55 };
  const m = aMapa(punta);
  const sale = esPiso(e.mapa, Math.floor(m.x), Math.floor(m.y)) ? punta : j;
  e.pelotas.push({
    id: e.serie++, de: i, x: sale.x, y: sale.y,
    vx: Math.cos(j.a) * PELOTAZO.velocidad * (j.maldad === 'fideo' ? 0.6 : 1), vy: Math.sin(j.a) * PELOTAZO.velocidad * (j.maldad === 'fideo' ? 0.6 : 1),
    rebotes: 0, edad: 0,
  });
  pasa(e, { t: 'tira', x: sale.x, y: sale.y, de: i });
}

export function pelotazo(e: EstadoPartida): void {
  for (const j of e.jugadores) {
    j.inmune = Math.max(0, j.inmune - 1);
    if (jugando(j)) contraMapa(e, j);
  }
  e.pelotas = e.pelotas.filter((b) => vuela(e, b));
}

/** `false` es que ya no está. */
function vuela(e: EstadoPartida, b: Pelota): boolean {
  if (++b.edad > pulsos(PELOTAZO.vida)) return false;
  const m = { ...b, ...aMapa(b) };
  const golpe = avanzarBala(e.mapa, m, 1 / PULSOS);
  Object.assign(b, m, deMapa(m));
  if (golpe !== null) {
    if (golpe.que === '+') {
      e.mapa = conCelda(e.mapa, golpe.cx, golpe.cy, '.');
      pasa(e, { t: 'rompe', ...deMapa({ x: golpe.cx + 0.5, y: golpe.cy + 0.5 }) });
      cambio(e, 'tele');
      return false;
    }
    if (b.rebotes > PELOTAZO.rebotes) return false;
    pasa(e, { t: 'pica', x: b.x, y: b.y });
  }
  const i = e.jugadores.findIndex((j, k) => {
    if (!jugando(j) || j.inmune > 0 || distancia(b, j) > radio(j) + PELOTAZO.radio) return false;
    return k !== b.de || (b.rebotes > 0 && b.edad > pulsos(PELOTAZO.propia));
  });
  if (i < 0) return true;

  const [j, de] = [e.jugadores[i]!, e.jugadores[b.de]!];
  const propia = i === b.de;
  const vale = propia ? Math.max(-j.guardados, PELOTAZO.vale.propia) : b.rebotes > 0 ? PELOTAZO.vale.rebote : PELOTAZO.vale.directo;
  de.guardados += vale;
  if (e.fase === 'jugando' && !propia) de.stats.pelotazos += 1;
  const v = Math.hypot(b.vx, b.vy) || 1;
  aturdir(j, { x: (b.vx / v) * 7, y: (b.vy / v) * 7 });
  j.inmune = pulsos(PELOTAZO.inmune);
  pasa(e, { t: 'pelotazo', x: j.x, y: j.y, quien: i, de: b.de, vale });
  if (propia) avisar(e, i, 'me_pegaron', '🤦 Era tu pelota');
  else {
    avisar(e, i, 'me_pegaron', `🥎 Pelotazo de ${de.nombre}`);
    avisar(e, b.de, 'pelotazo', `🥎 ¡Le diste a ${j.nombre}! +${vale}`);
  }
  return false;
}

/* El bondi ----------------------------------------------------------------- */

const cuantosEntran = (e: EstadoPartida, ultimo: boolean) => {
  const gente = Math.max(2, e.jugadores.filter(jugando).length);
  // Siempre queda alguien abajo: si entran todos, no hay por qué empujar.
  return entre(Math.round(gente * (ultimo ? BONDI.entranUltimo : BONDI.entran)), 1, gente - 1);
};

function llegan(e: EstadoPartida, rng: Rng): void {
  const total = cuantosEntran(e, e.viaje === BONDI.viajes - 1);
  const cuantos = Math.min(total, e.jugadores.length <= 4 ? 1 : e.jugadores.length <= 7 ? 2 : 3);
  const s = e.suelo;
  const [w, h] = [(s.x1 - s.x0) / 3, (s.y1 - s.y0) / 2];
  const paradas = rng.barajar([0, 1, 2, 3, 4, 5]).slice(0, cuantos);
  e.bondis = paradas.map((p, k) => {
    const c = { x: s.x0 + w * ((p % 3) + 0.5), y: s.y0 + h * (Math.floor(p / 3) + 0.5) };
    return {
      id: e.serie++,
      entran: Math.floor(total / cuantos) + (k < total % cuantos ? 1 : 0),
      rect: { x0: c.x - BONDI.ancho / 2, x1: c.x + BONDI.ancho / 2, y0: c.y - BONDI.alto / 2, y1: c.y + BONDI.alto / 2 },
    };
  });
  e.salen = pulsos(BONDI.espera);
  pasa(e, { t: 'bondi', ...centroDe(e.bondis[0]!.rect) });
  cambio(e, 'todos');
}

/** Los que viajan en ese bondi: los primeros que subieron y no se bajaron. */
export const pasajeros = (e: EstadoPartida, k: number): number[] =>
  e.jugadores
    .flatMap((j, i) => (jugando(j) && j.arriba?.cual === k ? [i] : []))
    .sort((a, b) => e.jugadores[a]!.arriba!.desde - e.jugadores[b]!.arriba!.desde || a - b)
    .slice(0, e.bondis[k]?.entran ?? 0);

export function bondi(e: EstadoPartida, rng: Rng): void {
  if (e.bondis.length === 0) {
    if (--e.salen <= 0 && e.viaje < BONDI.viajes) llegan(e, rng);
    return;
  }
  for (const j of e.jugadores) {
    const cual = jugando(j) ? e.bondis.findIndex((b) => adentro(b.rect, j)) : -1;
    if (cual === (j.arriba?.cual ?? -1)) continue;
    j.arriba = cual < 0 ? null : { cual, desde: e.tick };
    cambio(e, 'todos');
  }
  if (--e.salen > 0) return;
  // En el último viaje hay menos lugar y vale por dos.
  const vale = e.viaje === BONDI.viajes - 1 ? 2 : 1;
  e.bondis.forEach((b, k) => {
    for (const i of pasajeros(e, k)) {
      const j = e.jugadores[i]!;
      j.guardados += vale;
      if (e.fase === 'jugando') j.stats.viajes += 1;
      pasa(e, { t: 'viaja', x: j.x, y: j.y, quien: i, vale });
      avisar(e, i, 'subi', `🚌 ¡Viajaste! +${vale}`);
    }
    pasa(e, { t: 'arranco', ...centroDe(b.rect), bondi: b.rect, id: b.id });
  });
  e.jugadores.forEach((j, i) => {
    if (jugando(j) && !e.sucesos.some((s) => s.t === 'viaja' && s.quien === i)) avisar(e, i, 'perdi', '😩 Te quedaste abajo');
    j.arriba = null;
  });
  e.bondis = [];
  e.viaje += 1;
  e.salen = pulsos(BONDI.pausa);
  cambio(e, 'todos');
}

/* El carpincho ------------------------------------------------------------- */

export function armarCarpinchos(e: EstadoPartida): void {
  const c = centroDe(e.suelo);
  const cuantos = e.jugadores.length >= CARPINCHO.mesaGrande ? 2 : 1;
  e.carpinchos = Array.from({ length: cuantos }, (_, k) => ({ id: k, x: c.x + (cuantos === 1 ? 0 : k * 3 - 1.5), y: c.y, vx: 0, vy: 0, quien: null, veda: null }));
}

export function carpincho(e: EstadoPartida): void {
  for (const c of e.carpinchos) {
    if (c.quien !== null) {
      const j = e.jugadores[c.quien]!;
      if (!jugando(j)) soltarCarpincho(e, c.quien);
      else {
        Object.assign(c, { x: j.x, y: j.y, vx: j.vx, vy: j.vy });
        j.tiempo += 1;
        if (e.fase === 'jugando') j.stats.carpincho += 1;
        const segundos = Math.floor(j.tiempo / PULSOS);
        if (segundos !== j.guardados) {
          j.guardados = segundos;
          cambio(e, 'todos');
        }
        continue;
      }
    }
    // Suelto, se escapa del que tiene más cerca. De la pared sale para el medio.
    const cerca = e.jugadores.filter(jugando).sort((a, b) => distancia(a, c) - distancia(b, c))[0];
    const medio = centroDe(e.suelo);
    let quiere = { x: 0, y: 0 };
    if (cerca !== undefined && distancia(cerca, c) < 4.5) {
      const d = distancia(cerca, c) || 1;
      const m = distancia(medio, c) || 1;
      const x = (c.x - cerca.x) / d + ((medio.x - c.x) / m) * Math.min(1, m / 5);
      const y = (c.y - cerca.y) / d + ((medio.y - c.y) / m) * Math.min(1, m / 3);
      const largo = Math.hypot(x, y) || 1;
      quiere = { x: (x / largo) * CARPINCHO.velocidad, y: (y / largo) * CARPINCHO.velocidad };
    }
    const k = 1 - Math.exp(-3.2 / PULSOS);
    c.vx += (quiere.x - c.vx) * k;
    c.vy += (quiere.y - c.vy) * k;
    c.x += c.vx / PULSOS;
    c.y += c.vy / PULSOS;
    const s = e.suelo;
    if (c.x < s.x0 + 0.5 || c.x > s.x1 - 0.5) c.vx *= -0.7;
    if (c.y < s.y0 + 0.5 || c.y > s.y1 - 0.5) c.vy *= -0.7;
    c.x = entre(c.x, s.x0 + 0.5, s.x1 - 0.5);
    c.y = entre(c.y, s.y0 + 0.5, s.y1 - 0.5);

    const quien = e.jugadores
      .map((j, i) => ({ j, i }))
      .filter(({ j, i }) => jugando(j) && j.aturdido <= 0 && !tieneCarpincho(e, i) && !(c.veda?.quien === i && c.veda.hasta >= e.tick) && distancia(j, c) < CARPINCHO.alcance)
      .sort((a, b) => distancia(a.j, c) - distancia(b.j, c))[0];
    if (quien === undefined) continue;
    c.quien = quien.i;
    pasa(e, { t: 'carpincho', x: c.x, y: c.y, quien: quien.i });
    avisar(e, quien.i, 'agarre', '🦫 ¡Lo tenés! Escapate');
  }
}

/** De un empujón se le escapa, y sale para donde lo empujaron. */
export function soltarCarpincho(e: EstadoPartida, i: number): void {
  const c = e.carpinchos.find((x) => x.quien === i);
  if (c === undefined) return;
  const j = e.jugadores[i]!;
  const v = Math.hypot(j.vx, j.vy) || 1;
  Object.assign(c, { quien: null, x: j.x, y: j.y, vx: (j.vx / v) * CARPINCHO.vuela, vy: (j.vy / v) * CARPINCHO.vuela, veda: { quien: i, hasta: e.tick + pulsos(CARPINCHO.veda) } });
  pasa(e, { t: 'escapa', x: j.x, y: j.y, quien: i });
  cambio(e, 'todos');
}
