/** Un pulso del mundo. Recibe una copia del estado y la modifica. */

import { pensar, vivo } from './bots.js';
import { PULSOS, REGLAS, RONDAS, pulsos } from './config.js';
import { PODERES, type Bala, type EstadoPartida, type Jugador, type Punto } from './estado.js';
import { avanzarBala, distancia, girar, lineaLibre, normal, rebotarEn, sacarDeParedes, separar } from './fisica.js';
import { ALTO, ANCHO, celda, centro, conCelda, esPiso, pisos } from './mapas.js';
import { crearRng, type Rng } from './rng.js';

const { tanque: TANQUE, bala: BALA } = REGLAS;

/** Cada pulso de una bala se hace en dos: más rápido que esto atravesaría un tanque. */
const PEDAZOS = 2;

const laRonda = (e: EstadoPartida) => RONDAS[e.ronda - 1]!;

function avisar(e: EstadoPartida, a: 'tele' | 'todos'): void {
  if (e.cambio !== 'todos') e.cambio = a;
}

export function pulsoDelMundo(e: EstadoPartida): void {
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.tick}`);
  e.tick += 1;
  e.quedan -= 1;
  e.sucesos = [];
  e.cambio = 'nada';

  e.jugadores.forEach((j, i) => manejar(e, j, i, rng));
  const enPista = e.jugadores.filter(vivo).map((j) => j.tanque);
  enPista.forEach((a, i) => enPista.slice(i + 1).forEach((b) => separar(a, b, TANQUE.radio * 2)));
  for (const t of enPista) sacarDeParedes(e.mapa, t, TANQUE.radio);

  e.balas = e.balas.filter((b) => volar(e, b));
  chocarBalas(e);
  repartirCajas(e, rng);
  coronar(e);
}

/* Tanques ------------------------------------------------------------------ */

function manejar(e: EstadoPartida, j: Jugador, i: number, rng: Rng): void {
  const { tanque: t, mando } = j;

  if (!j.bot) {
    const callado = e.tick - mando.ultimo;
    if (callado > pulsos(REGLAS.mandoVence)) Object.assign(mando, { x: 0, y: 0, gatillo: false });
    const dormido = callado > pulsos(REGLAS.dormirse);
    if (dormido !== j.dormido) {
      j.dormido = dormido;
      if (!dormido) t.vuelve = 0;
      avisar(e, 'todos');
    }
  }
  if (j.dormido) return;

  if (t.vuelve !== null) {
    t.vuelve -= 1;
    if (t.vuelve <= 0) aparecer(e, i, elegirLugar(e, enPistaSin(e, i), rng));
    return;
  }

  t.inmune = Math.max(0, t.inmune - 1);
  t.recarga -= 1;
  if (t.poder !== null && --t.dura <= 0) {
    t.poder = null;
    avisar(e, 'todos');
  }

  if (j.bot) pensar(e, i, rng);

  const empuje = Math.hypot(mando.x, mando.y);
  const antes = { x: t.x, y: t.y };
  if (empuje > 0.12) {
    const rumbo = Math.atan2(mando.y, mando.x);
    t.a = girar(t.a, rumbo, TANQUE.giro / PULSOS);
    if (empuje >= REGLAS.soloApunta) {
      const v = TANQUE.velocidad * Math.min(1, Math.max(0.6, empuje)) * (t.poder === 'turbo' ? REGLAS.turbo : 1);
      t.x += (Math.cos(rumbo) * v) / PULSOS;
      t.y += (Math.sin(rumbo) * v) / PULSOS;
      sacarDeParedes(e.mapa, t, TANQUE.radio);
    }
  }
  t.vx = (t.x - antes.x) * PULSOS;
  t.vy = (t.y - antes.y) * PULSOS;

  if ((mando.gatillo || mando.toque) && t.recarga <= 0) disparar(e, j, i);
}

const enPistaSin = (e: EstadoPartida, i: number): Punto[] =>
  e.jugadores.filter((j, k) => k !== i && vivo(j)).map((j) => j.tanque);

/** De varios lugares al azar, el que queda más lejos de todos. */
export function elegirLugar(e: EstadoPartida, lejosDe: readonly Punto[], rng: Rng): Punto {
  const libres = pisos(e.mapa);
  let mejor: Punto = centro(rng.elegir(libres));
  let mejorLejos = -1;
  for (let n = 0; n < 16; n++) {
    const p = centro(rng.elegir(libres));
    const lejos = Math.min(99, ...lejosDe.map((o) => distancia(p, o)));
    if (lejos > mejorLejos) {
      mejorLejos = lejos;
      mejor = p;
    }
  }
  return mejor;
}

export function aparecer(e: EstadoPartida, i: number, p: Punto): void {
  const j = e.jugadores[i]!;
  j.tanque = {
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    // Mirando al medio, que es donde pasa todo.
    a: Math.atan2(ALTO / 2 - p.y, ANCHO / 2 - p.x),
    vuelve: null,
    inmune: pulsos(REGLAS.inmune),
    recarga: 0,
    poder: null,
    dura: 0,
  };
  j.mente = { camino: [], repiensa: 0, blanco: null, reaccion: 0, pifia: 0 };
  e.sucesos.push({ t: 'vuelve', x: p.x, y: p.y, quien: i });
  avisar(e, 'todos');
}

/* Balas -------------------------------------------------------------------- */

/** Hacia dónde sale el tiro. A las personas se les perdona un poco de puntería. */
export function apuntar(e: EstadoPartida, i: number): number {
  const { tanque: t, bot } = e.jugadores[i]!;
  let mejor = t.a;
  if (bot) return mejor;
  let menor: number = REGLAS.ayuda.angulo;
  e.jugadores.forEach((j, k) => {
    const o = j.tanque;
    const d = distancia(t, o);
    if (k === i || !vivo(j) || d > REGLAS.ayuda.alcance || !lineaLibre(e.mapa, t, o)) return;
    const vuelo = (d / BALA.velocidad) * 0.6;
    const a = Math.atan2(o.y + o.vy * vuelo - t.y, o.x + o.vx * vuelo - t.x);
    const dif = Math.abs(normal(a - t.a));
    if (dif < menor) {
      menor = dif;
      mejor = a;
    }
  });
  return mejor;
}

function disparar(e: EstadoPartida, j: Jugador, i: number): void {
  const { tanque: t, mando } = j;
  const abanico = t.poder === 'triple' ? [-REGLAS.abanico, 0, REGLAS.abanico] : [0];
  const metralla = t.poder === 'metralla';
  const enElAire = e.balas.filter((b) => b.de === i).length;
  const cargador = (metralla ? REGLAS.metralla.cargador : REGLAS.cargador) * abanico.length;
  if (enElAire + abanico.length > cargador) return;

  const rumbo = apuntar(e, i);
  for (const corrido of abanico) {
    const a = rumbo + corrido;
    // Sale de la punta del caño, salvo que el caño esté apoyado en una pared.
    const punta = { x: t.x + Math.cos(a) * 0.45, y: t.y + Math.sin(a) * 0.45 };
    const { x, y } = esPiso(e.mapa, Math.floor(punta.x), Math.floor(punta.y)) ? punta : t;
    e.balas.push({
      id: e.serie++,
      de: i,
      x,
      y,
      vx: Math.cos(a) * BALA.velocidad,
      vy: Math.sin(a) * BALA.velocidad,
      rebotes: 0,
      edad: 0,
    });
  }
  t.a = rumbo;
  t.recarga = pulsos(metralla ? REGLAS.metralla.recarga : REGLAS.recarga);
  // El que tira ya está jugando: se le termina la ventaja.
  t.inmune = 0;
  mando.toque = false;
  j.stats.tiros += abanico.length;
  e.sucesos.push({ t: 'tiro', x: t.x + Math.cos(rumbo) * 0.5, y: t.y + Math.sin(rumbo) * 0.5, de: i });
}

/** ¿Ya le puede pegar al mismo que la tiró? */
export const vuelveContra = (b: Bala) => b.rebotes > 0 && b.edad >= pulsos(REGLAS.propia);

/** Mueve una bala y resuelve lo que toca. `false` es que ya no está. */
function volar(e: EstadoPartida, b: Bala): boolean {
  b.edad += 1;
  if (b.edad > pulsos(BALA.vida)) return false;

  for (let n = 0; n < PEDAZOS; n++) {
    const golpe = avanzarBala(e.mapa, b, 1 / PEDAZOS);
    if (golpe !== null) {
      if (golpe.que === '+') {
        e.mapa = conCelda(e.mapa, golpe.cx, golpe.cy, '.');
        e.sucesos.push({ t: 'ladrillo', x: golpe.cx + 0.5, y: golpe.cy + 0.5 });
        avisar(e, 'tele');
        return false;
      }
      if (golpe.que === 'o') {
        explotar(e, golpe.cx, golpe.cy, b.de);
        return false;
      }
      if (b.rebotes > BALA.rebotes) {
        e.sucesos.push({ t: 'choque', x: b.x, y: b.y });
        return false;
      }
      e.sucesos.push({ t: 'pica', x: b.x, y: b.y });
    }

    for (const [i, j] of e.jugadores.entries()) {
      const t = j.tanque;
      if (!vivo(j) || distancia(b, t) > TANQUE.radio + BALA.radio) continue;
      if (i === b.de && !vuelveContra(b)) continue;
      if (t.inmune === 0 && t.poder !== 'escudo') {
        romper(e, i, b.de, b.rebotes > 0 ? 'rebote' : 'directo');
        return false;
      }
      if (t.inmune === 0) {
        t.poder = null;
        avisar(e, 'todos');
      }
      e.sucesos.push({ t: 'escudo', x: t.x, y: t.y });
      rebotarEn(b, t);
      if (b.rebotes > BALA.rebotes || !esPiso(e.mapa, Math.floor(b.x), Math.floor(b.y))) return false;
    }
  }
  return true;
}

/** Dos balas que se cruzan se anulan: también se puede defender tirando. */
function chocarBalas(e: EstadoPartida): void {
  const fuera = new Set<number>();
  e.balas.forEach((a, i) => {
    for (const b of e.balas.slice(i + 1)) {
      if (a.de === b.de || fuera.has(a.id) || fuera.has(b.id) || distancia(a, b) > BALA.radio * 2.4) continue;
      fuera.add(a.id).add(b.id);
      e.sucesos.push({ t: 'choque', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  });
  if (fuera.size > 0) e.balas = e.balas.filter((b) => !fuera.has(b.id));
}

/** Un barril: rompe todo lo que tiene cerca, y si hay otro barril, sigue la fiesta. */
function explotar(e: EstadoPartida, cx: number, cy: number, de: number): void {
  const cola = [{ cx, cy }];
  for (let n = 0; n < cola.length; n++) {
    const b = cola[n]!;
    if (celda(e.mapa, b.cx, b.cy) !== 'o') continue;
    e.mapa = conCelda(e.mapa, b.cx, b.cy, '.');
    const p = { x: b.cx + 0.5, y: b.cy + 0.5 };
    e.sucesos.push({ t: 'barril', ...p });
    for (let y = b.cy - 1; y <= b.cy + 1; y++) {
      for (let x = b.cx - 1; x <= b.cx + 1; x++) {
        if (celda(e.mapa, x, y) === '+') e.mapa = conCelda(e.mapa, x, y, '.');
        if (celda(e.mapa, x, y) === 'o') cola.push({ cx: x, cy: y });
      }
    }
    for (const [i, j] of e.jugadores.entries()) {
      const t = j.tanque;
      if (!vivo(j) || t.inmune > 0 || distancia(p, t) > REGLAS.barril) continue;
      if (t.poder === 'escudo') {
        t.poder = null;
        e.sucesos.push({ t: 'escudo', x: t.x, y: t.y });
      } else romper(e, i, de, 'barril');
    }
  }
  avisar(e, 'todos');
}

/* Puntos ------------------------------------------------------------------- */

function romper(e: EstadoPartida, i: number, de: number, como: 'directo' | 'rebote' | 'barril'): void {
  const victima = e.jugadores[i]!;
  const autor = e.jugadores[de]!;
  const solo = i === de;
  const corona = e.corona === i && !solo;
  const { vale } = laRonda(e);
  const puntos = solo
    ? // Nadie queda en negativo.
      Math.max(-victima.puntos, REGLAS.puntos.solo * vale)
    : ((como === 'directo' ? REGLAS.puntos.directo : REGLAS.puntos.rebote) + (corona ? REGLAS.puntos.corona : 0)) * vale;
  autor.puntos += puntos;
  autor.enRonda += puntos;

  victima.racha = 0;
  victima.stats.roto += 1;
  victima.aviso = { n: e.serie++, t: solo ? 'solo' : 'me_rompieron', quien: autor.nombre, puntos };
  if (solo) victima.stats.solo += 1;
  else {
    autor.racha += 1;
    autor.aviso = { n: e.serie++, t: 'rompi', quien: victima.nombre, puntos };
    autor.stats.aciertos += 1;
    autor.stats.racha = Math.max(autor.stats.racha, autor.racha);
    if (como === 'rebote') autor.stats.rebotes += 1;
    if (corona) autor.stats.coronas += 1;
  }

  const t = victima.tanque;
  e.sucesos.push({ t: 'roto', x: t.x, y: t.y, quien: i, de, puntos, como, corona, racha: solo ? 0 : autor.racha });
  Object.assign(t, { vuelve: pulsos(REGLAS.reaparece), poder: null, dura: 0, inmune: 0, vx: 0, vy: 0 });
  avisar(e, 'todos');
}

/** La corona es del que va primero solo. En un empate la conserva el que la tenía. */
export function coronar(e: EstadoPartida): void {
  const max = Math.max(...e.jugadores.map((j) => j.puntos));
  const primeros = e.jugadores.flatMap((j, i) => (max > 0 && j.puntos === max ? [i] : []));
  const corona =
    e.corona !== null && primeros.includes(e.corona) ? e.corona : primeros.length === 1 ? primeros[0]! : null;
  if (corona === e.corona) return;
  e.corona = corona;
  avisar(e, 'todos');
}

/* Cajas -------------------------------------------------------------------- */

function repartirCajas(e: EstadoPartida, rng: Rng): void {
  for (const [i, j] of e.jugadores.entries()) {
    const t = j.tanque;
    const caja = vivo(j) ? e.cajas.find((c) => distancia(c, t) < 0.75) : undefined;
    if (caja === undefined) continue;
    t.poder = caja.poder;
    t.dura = pulsos(REGLAS.poderes[caja.poder]);
    t.recarga = 0;
    j.stats.cajas += 1;
    e.cajas = e.cajas.filter((c) => c !== caja);
    e.sucesos.push({ t: 'caja', x: caja.x, y: caja.y, quien: i, poder: caja.poder });
    avisar(e, 'todos');
  }

  if (--e.proximaCaja > 0) return;
  const { cajas } = laRonda(e);
  e.proximaCaja = pulsos(REGLAS.cajas.cada / cajas);
  if (e.cajas.length >= REGLAS.cajas.maximo * cajas) return;
  const lugar = elegirLugar(e, [...e.cajas, ...e.jugadores.filter(vivo).map((j) => j.tanque)], rng);
  e.cajas.push({ id: e.serie++, ...lugar, poder: rng.elegir(PODERES) });
  avisar(e, 'tele');
}
