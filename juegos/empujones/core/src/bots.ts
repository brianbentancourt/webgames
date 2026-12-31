/** Los bots. Juegan con el mismo mando que las personas, miran cada tanto y le pifian: arrancan flojos. */

import { ALTO, ANCHO, REGLAS, pulsos } from './config.js';
import { elMinijuego, jugando, tieneCarpincho, tienePapa, type MinijuegoId, type EstadoPartida, type Jugador, type Punto } from './estado.js';
import { adentro, centroDe, distancia } from './fisica.js';
import { sinBorde } from './mundo.js';
import { pasajeros, seVen } from './prestados.js';
import type { Rng } from './rng.js';

const ALCANCE = 2.1;

const hacia = (a: Punto, b: Punto): Punto => {
  const d = distancia(a, b) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};
function cerca<T extends Punto>(p: Punto, lista: readonly T[]): T | null {
  let mejor: T | null = null;
  for (const x of lista) if (mejor === null || distancia(p, x) < distancia(p, mejor)) mejor = x;
  return mejor;
}

/** Decide qué hace el bot y lo deja en su mando. */
export function pensar(e: EstadoPartida, i: number, rng: Rng): void {
  const j = e.jugadores[i]!;
  const { mando, mente } = j;
  if (e.tick >= mente.repiensa) {
    mente.repiensa = e.tick + pulsos(0.2 + rng.siguiente() * 0.3);
    const m = elMinijuego(e);
    const { va, blanco } = j.en === 'paloma' ? volando(e, j) : IDEAS[m](e, j, i);
    const pifia = (rng.siguiente() - 0.5) * 0.7;
    const [c, s] = [Math.cos(pifia), Math.sin(pifia)];
    mente.x = va.x * c - va.y * s;
    mente.y = va.x * s + va.y * c;
    if (blanco && e.tick >= mente.empuja && j.recarga <= 0) {
      mando.toque = e.tick + 1;
      // Con la papa en la mano se apura.
      mente.empuja = e.tick + pulsos((tienePapa(e, i) ? 0.5 : m === 'pelotazo' ? 0.9 : 1.8) + rng.siguiente() * 2.2);
    }
  }
  mando.x = mente.x;
  mando.y = mente.y;
}

interface Idea {
  va: Punto;
  /** Tiene a quién empujar. */
  blanco: boolean;
}

const rivales = (e: EstadoPartida, i: number) => e.jugadores.filter((o, k) => k !== i && jugando(o));

function enSumo(e: EstadoPartida, j: Jugador, i: number): Idea {
  // Al borde que titila lo ve cuando ya le queda la mitad del aviso.
  const visto = e.borde !== null && e.borde.falta < pulsos(REGLAS.sumo.avisa * 0.6) ? e.borde.rect : undefined;
  const firme = sinBorde(e.suelo, visto);
  if (!adentro(firme, j, 1)) return { va: hacia(j, centroDe(firme)), blanco: false };
  const o = cerca(j, rivales(e, i));
  if (o === null) return { va: { x: 0, y: 0 }, blanco: false };
  const va = hacia(j, o);
  // No se tira al vacío a propósito.
  const llega = { x: j.x + va.x * 2, y: j.y + va.y * 2 };
  return { va, blanco: distancia(j, o) < ALCANCE && adentro(firme, llega) };
}

function conPapa(e: EstadoPartida, j: Jugador, i: number): Idea {
  const papa = e.papas.find((p) => p.quien === i);
  if (papa !== undefined) {
    const o = cerca(j, e.jugadores.filter((x, k) => k !== i && jugando(x) && !tienePapa(e, k) && !(papa.veda?.quien === k && papa.veda.hasta >= e.tick)));
    return o === null ? { va: { x: 0, y: 0 }, blanco: false } : { va: hacia(j, o), blanco: distancia(j, o) < ALCANCE };
  }
  const o = cerca(j, e.papas.map((p) => e.jugadores[p.quien]!));
  if (o === null || distancia(j, o) > 5) return { va: hacia(j, centroDe(e.suelo)), blanco: false };
  const huye = hacia(o, j);
  // Contra la pared se escapa de costado y no se queda empujándola.
  const m = 1.3;
  if ((j.x < e.suelo.x0 + m && huye.x < 0) || (j.x > e.suelo.x1 - m && huye.x > 0)) Object.assign(huye, { x: 0, y: j.y > ALTO / 2 ? -1 : 1 });
  if ((j.y < e.suelo.y0 + m && huye.y < 0) || (j.y > e.suelo.y1 - m && huye.y > 0)) Object.assign(huye, { x: j.x > ANCHO / 2 ? -1 : 1, y: 0 });
  return { va: huye, blanco: false };
}

function conChorizos(e: EstadoPartida, j: Jugador, i: number): Idea {
  const cargado = cerca(j, rivales(e, i).filter((o) => o.carga.length > 0));
  const blanco = cargado !== null && distancia(j, cargado) < ALCANCE;
  if (blanco && j.carga.length < 2 && e.tick >= j.mente.empuja) return { va: hacia(j, cargado), blanco };
  const c = cerca(j, e.chorizos);
  const volver = j.carga.length >= 2 || (j.carga.length > 0 && (c === null || distancia(j, c) > 3));
  const meta = volver ? e.platos[i]! : c;
  if (meta === null) return { va: { x: 0, y: 0 }, blanco: false };
  const va = hacia(j, meta);
  // Si la parrilla está en el medio, la rodea.
  const medio = centroDe(e.suelo);
  const d = distancia(j, medio);
  const aMedio = hacia(j, medio);
  if (d < REGLAS.manotazo.parrilla + 1.1 && va.x * aMedio.x + va.y * aMedio.y > 0.55 && distancia(j, meta) > 1) {
    const s = va.x * aMedio.y - va.y * aMedio.x > 0 ? 1 : -1;
    return { va: { x: aMedio.y * s, y: -aMedio.x * s }, blanco: false };
  }
  return { va, blanco: false };
}

const quieto: Idea = { va: { x: 0, y: 0 }, blanco: false };

/** Va hacia el que ve; si no ve a nadie, busca al más cercano y las paredes lo van acomodando. */
function aPelotazos(e: EstadoPartida, j: Jugador, i: number): Idea {
  const vistos = rivales(e, i).filter((o) => o.inmune <= 0 && seVen(e, j, o));
  const o = cerca(j, vistos);
  if (o !== null && distancia(j, o) < 9) return { va: hacia(j, o), blanco: true };
  const otro = cerca(j, rivales(e, i));
  if (otro === null) return quieto;
  const va = hacia(j, otro);
  // Contra una pared prueba de costado, cada uno para su lado y cambiando cada tanto.
  if (Math.hypot(j.vx, j.vy) > 1.2) return { va, blanco: false };
  const s = (Math.floor(e.tick / 90) + i) % 2 === 0 ? 1 : -1;
  return { va: { x: -va.y * s, y: va.x * s }, blanco: false };
}

function alBondi(e: EstadoPartida, j: Jugador, i: number): Idea {
  if (e.bondis.length === 0) return { va: distancia(j, centroDe(e.suelo)) > 2 ? hacia(j, centroDe(e.suelo)) : { x: 0, y: 0 }, blanco: false };
  const mio = e.bondis.findIndex((_, k) => pasajeros(e, k).includes(i));
  if (mio >= 0) {
    const c = centroDe(e.bondis[mio]!.rect);
    return distancia(j, c) > 0.7 ? { va: hacia(j, c), blanco: false } : quieto;
  }
  // Donde haya lugar; y si no, a sacar a alguien.
  const conLugar = e.bondis.filter((b, k) => pasajeros(e, k).length < b.entran);
  const meta = cerca(j, (conLugar.length > 0 ? conLugar : e.bondis).map((b) => centroDe(b.rect)))!;
  if (conLugar.length > 0) return { va: hacia(j, meta), blanco: false };
  const adentroDe = cerca(j, e.bondis.flatMap((_, k) => pasajeros(e, k)).map((k) => e.jugadores[k]!));
  return adentroDe === null ? { va: hacia(j, meta), blanco: false } : { va: hacia(j, adentroDe), blanco: distancia(j, adentroDe) < ALCANCE };
}

function conCarpincho(e: EstadoPartida, j: Jugador, i: number): Idea {
  if (tieneCarpincho(e, i)) {
    const o = cerca(j, rivales(e, i));
    if (o === null) return quieto;
    // Escapa, tirando para el medio para no quedar arrinconado.
    const [huye, medio] = [hacia(o, j), hacia(j, centroDe(e.suelo))];
    const k = Math.min(1, distancia(j, centroDe(e.suelo)) / 6);
    return { va: hacia({ x: 0, y: 0 }, { x: huye.x + medio.x * k, y: huye.y + medio.y * k }), blanco: false };
  }
  const c = cerca(j, e.carpinchos);
  if (c === null) return quieto;
  return { va: hacia(j, c), blanco: c.quien !== null && distancia(j, c) < ALCANCE };
}

const IDEAS: Record<MinijuegoId, (e: EstadoPartida, j: Jugador, i: number) => Idea> = {
  sumo: enSumo, papa: conPapa, manotazo: conChorizos, pelotazo: aPelotazos, bondi: alBondi, carpincho: conCarpincho,
};

function volando(e: EstadoPartida, j: Jugador): Idea {
  const o = cerca(j, e.jugadores.filter(jugando));
  return o === null ? { va: { x: 0, y: 0 }, blanco: false } : { va: hacia(j, o), blanco: distancia(j, o) < 1.5 };
}
