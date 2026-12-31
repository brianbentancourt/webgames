/**
 * El tablero de la partida larga: una vuelta de 24 casilleros y una cruz por el medio.
 * Acá está todo lo que pasa entre un minijuego y otro. `resolver` deja el estado como
 * termina y devuelve la película, que la tele reproduce con `fotoEn`.
 */

import { TABLERO, TIEMPOS } from './config.js';
import { MALDADES, OBJETOS, type EstadoPartida, type Jugada, type Jugador, type Maldad, type ObjetoId } from './estado.js';
import type { Rng } from './rng.js';

/** Del 0 al 23, la vuelta desde el medio de arriba. 24 es el centro y del 25 al 28, los brazos. */
export const CASILLEROS = 29;
const CENTRO = 24;
const VUELTA = 24;

/** En qué columna (0 a 8) y fila (0 a 4) va cada uno. */
export const LUGAR: readonly { x: number; y: number }[] = [
  ...Array.from({ length: VUELTA }, (_, i) => {
    if (i <= 4) return { x: 4 + i, y: 0 };
    if (i <= 8) return { x: 8, y: i - 4 };
    if (i <= 16) return { x: 16 - i, y: 4 };
    if (i <= 20) return { x: 0, y: 20 - i };
    return { x: i - 20, y: 0 };
  }),
  { x: 4, y: 2 }, { x: 4, y: 1 }, { x: 6, y: 2 }, { x: 4, y: 3 }, { x: 2, y: 2 },
];

export const UNIONES: readonly [number, number][] = [
  ...Array.from({ length: VUELTA }, (_, i): [number, number] => [i, (i + 1) % VUELTA]),
  ...[0, 6, 12, 18].flatMap((i, k): [number, number][] => [[i, 25 + k], [25 + k, CENTRO]]),
];
const VECINOS: number[][] = Array.from({ length: CASILLEROS }, (_, i) => UNIONES.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));

const CAJAS: readonly number[] = [2, 4, 8, 10, 14, 16, 20, 22];
const MALDADOSOS: readonly number[] = [25, 26, 27, 28];
export type Clase = 'liso' | 'caja' | 'maldad';
export const claseDe = (i: number): Clase => (CAJAS.includes(i) ? 'caja' : MALDADOSOS.includes(i) ? 'maldad' : 'liso');

const LEJOS: number[][] = VECINOS.map((_, desde) => {
  const d = Array<number>(CASILLEROS).fill(Infinity);
  d[desde] = 0;
  const cola = [desde];
  for (const x of cola) {
    for (const y of VECINOS[x]!) {
      if (d[y] !== Infinity) continue;
      d[y] = d[x]! + 1;
      cola.push(y);
    }
  }
  return d;
});
/** Pasos por el camino más corto. */
export const pasosEntre = (a: number, b: number): number => LEJOS[a]![b]!;

export const alcanza = (desde: number, pasos: number): number[] =>
  LEJOS[desde]!.flatMap((d, i) => (d >= 1 && d <= pasos ? [i] : []));

/** El más corto. Entre dos iguales, el que junta más copas y pisa menos bananas. */
export function camino(a: number, b: number, copas: readonly number[], bananas: readonly number[]): number[] {
  if (a === b) return [];
  let mejor: number[] = [];
  let vale = -Infinity;
  for (const x of VECINOS[a]!) {
    if (pasosEntre(x, b) >= pasosEntre(a, b)) continue;
    const c = [x, ...camino(x, b, copas, bananas)];
    const v = c.reduce((s, y) => s + (copas.includes(y) ? 10 : 0) - (bananas.includes(y) ? 3 : 0), 0);
    if (v > vale) [mejor, vale] = [c, v];
  }
  return mejor;
}

export const copaMasCerca = (desde: number, copas: readonly number[]): number =>
  [...copas].sort((a, b) => pasosEntre(desde, a) - pasosEntre(desde, b) || a - b)[0]!;

/** Para atrás: de todos los caminos de ese largo, sin dar la vuelta, el que más aleja de la copa que tenía cerca. */
export function haciaAtras(desde: number, copas: readonly number[], cuantos: number): number[] {
  const copa = copaMasCerca(desde, copas);
  let mejor: number[] = [];
  const seguir = (van: number[], p: number, vengo: number) => {
    if (van.length > mejor.length || (van.length === mejor.length && van.length > 0 && pasosEntre(p, copa) > pasosEntre(mejor.at(-1)!, copa))) mejor = van;
    if (van.length === cuantos) return;
    // Por arriba de una copa no: sería un premio.
    for (const x of VECINOS[p]!) if (x !== vengo && !copas.includes(x)) seguir([...van, x], x, p);
  };
  seguir([], desde, -1);
  return mejor;
}

export const pasosCon = (pasos: number, objeto: ObjetoId | null) => pasos + (objeto === 'zapatillas' ? TABLERO.zapatillas : 0);

/** Una copa nueva, bien lejos de todos: nadie la tiene regalada. */
export function nacerCopas(e: EstadoPartida, rng: Rng): number[] {
  const nuevas: number[] = [];
  const cuantas = e.jugadores.length >= TABLERO.mesaGrande ? 3 : 2;
  while (e.copas.length < cuantas) {
    const libres = Array.from({ length: VUELTA }, (_, i) => i).filter(
      (i) => !e.copas.includes(i) && !e.bananas.includes(i) && !e.jugadores.some((j) => j.pos === i),
    );
    // Lejos de la gente y también de la otra copa: dos juntas serían una sola carrera.
    const lejos = (i: number) => Math.min(...e.jugadores.map((j) => pasosEntre(j.pos, i)), ...e.copas.map((c) => pasosEntre(c, i)));
    const max = Math.max(...libres.map(lejos));
    const c = rng.elegir(libres.filter((i) => lejos(i) === max));
    e.copas.push(c);
    nuevas.push(c);
  }
  return nuevas;
}

export function darObjeto(j: Jugador, rng: Rng): ObjetoId | null {
  if (j.objetos.length >= TABLERO.mochila) return null;
  const o = rng.elegir(Object.keys(OBJETOS) as ObjetoId[]);
  j.objetos.push(o);
  return o;
}

/** Con el gancho se sale desde el lugar del otro. */
export const origenDe = (pos: readonly number[], i: number, objeto: ObjetoId | null, a: number | null): number =>
  objeto === 'gancho' && a !== null ? pos[a]! : pos[i]!;

/* Elegir ------------------------------------------------------------------- */

export function sirveJugada(e: EstadoPartida, i: number, g: Jugada): boolean {
  const j = e.jugadores[i]!;
  const otro = (k: number | null) => k !== null && k !== i && e.jugadores[k] !== undefined;
  if (g.objeto !== null && !j.objetos.includes(g.objeto)) return false;
  if (g.objeto !== null && OBJETOS[g.objeto].aAlguien && !otro(g.a)) return false;
  if (claseDe(g.destino) === 'maldad' && !otro(g.para)) return false;
  return alcanza(origenDe(e.jugadores.map((x) => x.pos), i, g.objeto, g.a), pasosCon(j.pasos, g.objeto)).includes(g.destino);
}

/** Para quien no eligió: camina a la copa más cercana y no gasta nada. */
export function jugadaSola(e: EstadoPartida, i: number): Jugada {
  const j = e.jugadores[i]!;
  const copa = copaMasCerca(j.pos, e.copas);
  const llega = camino(j.pos, copa, e.copas, e.bananas).slice(0, j.pasos);
  return { destino: llega.at(-1)!, objeto: null, a: null, para: rival(e, i, null) };
}

/** Uno de los tres que mejor vienen: que no parezca que se ensañan siempre con el mismo. */
function rival(e: EstadoPartida, i: number, rng: Rng | null): number {
  const otros = e.jugadores.map((_, k) => k).filter((k) => k !== i).sort((a, b) => e.jugadores[b]!.puntos - e.jugadores[a]!.puntos);
  return rng === null ? otros[0]! : rng.elegir(otros.slice(0, 3));
}

export function jugadaDeBot(e: EstadoPartida, i: number, rng: Rng): Jugada {
  const j = e.jugadores[i]!;
  const copa = copaMasCerca(j.pos, e.copas);
  const falta = pasosEntre(j.pos, copa);
  const tiene = (o: ObjetoId) => j.objetos.includes(o);
  const a = rival(e, i, rng);
  const suya = e.jugadores[a]!.pos;
  let objeto: ObjetoId | null = null;
  if (tiene('zapatillas') && falta > j.pasos && falta <= j.pasos + TABLERO.zapatillas) objeto = 'zapatillas';
  else if (tiene('gancho') && pasosEntre(suya, copaMasCerca(suya, e.copas)) + 1 < falta) objeto = 'gancho';
  else if (tiene('escudo') && falta <= j.pasos && rng.suerte(0.6)) objeto = 'escudo';
  else if (tiene('guante') && rng.suerte(0.75)) objeto = 'guante';
  else if (tiene('banana') && rng.suerte(0.75)) objeto = 'banana';

  const pasos = pasosCon(j.pasos, objeto);
  const desde = objeto === 'gancho' ? suya : j.pos;
  const copaDesde = copaMasCerca(desde, e.copas);
  let destino = camino(desde, copaDesde, e.copas, e.bananas).slice(0, pasos).at(-1)!;
  if (pasosEntre(desde, copaDesde) > pasos && rng.suerte(0.65)) {
    // No llega: que al menos el viaje deje algo.
    const algo = alcanza(desde, pasos).filter((x) => claseDe(x) === 'maldad' || (claseDe(x) === 'caja' && j.objetos.length < TABLERO.mochila));
    if (algo.length > 0) destino = algo.sort((x, y) => pasosEntre(x, copaDesde) - pasosEntre(y, copaDesde))[0]!;
  }
  return { destino, objeto, a, para: rival(e, i, rng) };
}

/* Resolver ----------------------------------------------------------------- */

export interface Caminata {
  quien: number;
  camino: number[];
  /** En qué pasos levantó una copa. */
  copas: number[];
  /** Lo frenó una banana. */
  freno: boolean;
}
export type Escena = { dura: number } & (
  | { t: 'preparan'; escudos: number[]; zapatillas: number[] }
  | { t: 'guante'; de: number; a: number; paro: boolean; camino: number[] }
  | { t: 'gancho'; de: number; a: number; paro: boolean }
  | { t: 'caminan'; bananas: { quien: number; en: number }[]; caminatas: Caminata[]; vale: number }
  | { t: 'cobran'; cajas: { quien: number; objeto: ObjetoId | null }[]; maldades: { de: number; para: number; cual: Maldad }[] }
  | { t: 'nacen'; copas: number[] }
);

/** Todo lo que cambia en el tablero, en un momento. */
export interface Foto {
  pos: number[];
  puntos: number[];
  objetos: ObjetoId[][];
  copas: number[];
  bananas: number[];
}
export interface Pelicula {
  antes: Foto;
  escenas: Escena[];
  dura: number;
}

export const foto = (e: EstadoPartida): Foto => ({
  pos: e.jugadores.map((j) => j.pos),
  puntos: e.jugadores.map((j) => j.puntos),
  objetos: e.jugadores.map((j) => [...j.objetos]),
  copas: [...e.copas],
  bananas: [...e.bananas],
});

const copia = (f: Foto): Foto => ({ pos: [...f.pos], puntos: [...f.puntos], objetos: f.objetos.map((o) => [...o]), copas: [...f.copas], bananas: [...f.bananas] });
const sacar = <T,>(lista: T[], que: T): void => {
  const k = lista.indexOf(que);
  if (k >= 0) lista.splice(k, 1);
};

/** Cómo queda la foto después de una escena, o a los `pasos` si están caminando. */
export function aplicar(f: Foto, s: Escena, pasos = Infinity): Foto {
  const r = copia(f);
  switch (s.t) {
    case 'preparan':
      for (const i of s.escudos) sacar(r.objetos[i]!, 'escudo');
      for (const i of s.zapatillas) sacar(r.objetos[i]!, 'zapatillas');
      break;
    case 'guante':
      sacar(r.objetos[s.de]!, 'guante');
      if (s.camino.length > 0) r.pos[s.a] = s.camino.at(-1)!;
      break;
    case 'gancho':
      sacar(r.objetos[s.de]!, 'gancho');
      if (!s.paro) [r.pos[s.de], r.pos[s.a]] = [r.pos[s.a]!, r.pos[s.de]!];
      break;
    case 'caminan':
      for (const b of s.bananas) {
        sacar(r.objetos[b.quien]!, 'banana');
        r.bananas.push(b.en);
      }
      for (const c of s.caminatas) {
        const van = Math.min(pasos, c.camino.length);
        if (van > 0) r.pos[c.quien] = c.camino[van - 1]!;
        for (const k of c.copas) {
          if (k >= van) continue;
          sacar(r.copas, c.camino[k]!);
          r.puntos[c.quien]! += s.vale;
        }
        if (c.freno && van === c.camino.length) sacar(r.bananas, c.camino.at(-1)!);
      }
      break;
    case 'cobran':
      for (const c of s.cajas) if (c.objeto !== null) r.objetos[c.quien]!.push(c.objeto);
      break;
    case 'nacen':
      r.copas.push(...s.copas);
      break;
  }
  return r;
}

/** Qué escena va a los `ms` de empezar, desde qué foto arranca y cuánto lleva. */
export function escenaEn(p: Pelicula, ms: number): { escena: Escena | null; foto: Foto; va: number } {
  let f = p.antes;
  let queda = ms;
  for (const escena of p.escenas) {
    if (queda < escena.dura) return { escena, foto: f, va: Math.max(0, queda) };
    queda -= escena.dura;
    f = aplicar(f, escena);
  }
  return { escena: null, foto: f, va: queda };
}

/** Juega la ronda: usa lo que eligió cada uno, deja el estado como queda y cuenta la película. */
export function resolver(e: EstadoPartida, rng: Rng, ultima: boolean): Pelicula {
  const antes = foto(e);
  const escenas: Escena[] = [];
  let f = antes;
  const sumar = (s: Escena) => {
    escenas.push(s);
    f = aplicar(f, s);
  };
  const usa = (i: number) => e.jugadores[i]!.jugada!.objeto;
  // Primero quien mejor salió en el minijuego. Los que empataron, a suerte.
  const orden = rng.barajar(e.jugadores.map((_, i) => i)).sort((a, b) => e.jugadores[a]!.puesto - e.jugadores[b]!.puesto);

  const escudos = orden.filter((i) => usa(i) === 'escudo');
  const zapatillas = orden.filter((i) => usa(i) === 'zapatillas');
  if (escudos.length + zapatillas.length > 0) sumar({ t: 'preparan', dura: TIEMPOS.escena, escudos, zapatillas });

  const atacan = orden.filter((i) => usa(i) === 'guante' || usa(i) === 'gancho');
  // Con muchos golpes seguidos, cada uno va más rápido.
  const dura = atacan.length > 3 ? TIEMPOS.escenaCorta : TIEMPOS.escena;
  for (const de of atacan) {
    const a = e.jugadores[de]!.jugada!.a!;
    const paro = escudos.includes(a);
    if (usa(de) === 'gancho') sumar({ t: 'gancho', dura, de, a, paro });
    else sumar({ t: 'guante', dura, de, a, paro, camino: paro ? [] : haciaAtras(f.pos[a]!, f.copas, TABLERO.guante) });
  }

  sumar(caminar(e, f, orden, orden.filter((i) => usa(i) === 'banana'), ultima ? 2 : 1));

  Object.assign(e, { copas: [...f.copas], bananas: [...f.bananas] });
  e.jugadores.forEach((j, i) => Object.assign(j, { pos: f.pos[i], puntos: f.puntos[i], objetos: [...f.objetos[i]!] }));

  // En la última ya no hay para qué guardar nada.
  if (!ultima) {
    const cajas = orden.filter((i) => claseDe(f.pos[i]!) === 'caja').map((quien) => ({ quien, objeto: darObjeto(e.jugadores[quien]!, rng) }));
    const maldades = orden.flatMap((de) => {
      const para = e.jugadores[de]!.jugada!.para;
      if (claseDe(f.pos[de]!) !== 'maldad' || para === null || e.jugadores[para]!.maldad !== null || escudos.includes(para)) return [];
      // Un bot con la palanca al revés no se acomoda: sería regalar el minijuego.
      const cual = rng.elegir((Object.keys(MALDADES) as Maldad[]).filter((m) => m !== 'al_reves' || !e.jugadores[para]!.bot));
      e.jugadores[para]!.maldad = cual;
      return [{ de, para, cual }];
    });
    if (cajas.length + maldades.length > 0) sumar({ t: 'cobran', dura: maldades.length > 0 ? TIEMPOS.escenaLarga : TIEMPOS.escena, cajas, maldades });
    const copas = nacerCopas(e, rng);
    if (copas.length > 0) sumar({ t: 'nacen', dura: TIEMPOS.escena, copas });
  }
  return { antes, escenas, dura: escenas.reduce((s, x) => s + x.dura, 0) + TIEMPOS.respiro };
}

/** Caminan todos a la vez, un casillero por paso. En el mismo paso, primero quien mejor salió. */
function caminar(e: EstadoPartida, f: Foto, orden: number[], tiran: number[], vale: number): Escena {
  const bananas = tiran.map((quien) => ({ quien, en: f.pos[quien]! }));
  const pisables = [...f.bananas, ...bananas.map((b) => b.en)];
  const libres = [...f.copas];
  const van = orden.map((quien) => {
    const j = e.jugadores[quien]!;
    const { destino, objeto } = j.jugada!;
    return { quien, plan: camino(f.pos[quien]!, destino, f.copas, pisables).slice(0, pasosCon(j.pasos, objeto)), camino: [] as number[], copas: [] as number[], freno: false };
  });
  const largo = Math.max(0, ...van.map((v) => v.plan.length));
  for (let k = 0; k < largo; k++) {
    for (const v of van) {
      const x = v.plan[k];
      if (v.freno || x === undefined) continue;
      v.camino.push(x);
      if (libres.includes(x)) {
        sacar(libres, x);
        v.copas.push(k);
      }
      if (pisables.includes(x) && e.jugadores[v.quien]!.jugada!.objeto !== 'escudo') {
        sacar(pisables, x);
        v.freno = true;
      }
    }
  }
  const real = Math.max(0, ...van.map((v) => v.camino.length));
  return { t: 'caminan', dura: real * TIEMPOS.paso + 700, bananas, caminatas: van.map(({ plan: _, ...v }) => v), vale };
}
