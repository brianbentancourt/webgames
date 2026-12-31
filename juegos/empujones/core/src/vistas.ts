/**
 * Lo que ve cada pantalla. La tele recibe un `cuadro` por pulso (lo que se mueve) y, solo
 * cuando cambió algo más, la `mesa`. Los celulares reciben lo suyo cuando les pasa algo.
 */

import type { Aspecto } from '@asado/core';
import { PULSOS } from './config.js';
import { elMinijuego, esUltimo, tienePapa, type Aviso, type EstadoPartida, type Fase, type JugadorId, type Maldad, type MinijuegoId, type Punto, type Rect, type Suceso } from './estado.js';
import { faltanVotar } from './maquina.js';
import { premios, ranking, type Premio, type Puesto } from './premios.js';

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

export interface JugadorVista {
  id: JugadorId;
  nombre: string;
  asiento: number;
  aspecto: Aspecto;
  bot: boolean;
  puntos: number;
  /** Los del último minijuego, y en qué puesto salió. */
  enRonda: number;
  puesto: number;
  /** Chorizos en el plato. */
  guardados: number;
  en: 'pista' | 'cayendo' | 'paloma' | 'fuera';
  dormido: boolean;
  maldad: Maldad | null;
  conectado: boolean;
}

/** Lo que se mueve. Sale en cada pulso: viaja en números pelados, en centésimas. */
export interface Cuadro {
  tick: number;
  /** [asiento, x, y, ángulo, marcas, vx, vy, chorizos encima]. Los que no se ven no vienen. */
  gente: [number, number, number, number, number, number, number, number][];
  /** Qué tan cerca está de explotar la papa, de 0 a 100. */
  mecha: number;
  sucesos: Suceso[];
}

export interface Marcas {
  paloma: boolean;
  papa: boolean;
  arranque: boolean;
  aturdido: boolean;
  patina: boolean;
  /** Ya puede volver a empujar. */
  cargado: boolean;
}
export const leerMarcas = (m: number): Marcas => ({
  paloma: (m & 1) > 0, papa: (m & 2) > 0, arranque: (m & 4) > 0, aturdido: (m & 8) > 0, patina: (m & 16) > 0, cargado: (m & 32) > 0,
});

export interface MesaTV {
  suelo: Rect;
  borde: Rect | null;
  /** [id, x, y] */
  charcos: [number, number, number][];
  /** [id, x, y, vale] */
  chorizos: [number, number, number, number][];
  platos: Punto[];
  jugadores: JugadorVista[];
}

export interface Voto {
  otraVez: JugadorId[];
  faltan: JugadorId[];
  sinEsperar: boolean;
}
export interface MaldadVista {
  de: number;
  para: number;
  opciones: Maldad[];
  elegida: Maldad | null;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  /** De 1 a `rondas`. */
  ronda: number;
  rondas: number;
  minijuego: MinijuegoId;
  /** El que viene, si hay. */
  sigue: MinijuegoId | null;
  doble: boolean;
  maldad: MaldadVista | null;
  restanteMs: number | null;
}

export interface VistaConMesa extends VistaComun {
  cuadro: Cuadro;
  mesa: MesaTV;
  final: { ranking: Puesto[]; premios: Premio[]; voto: Voto } | null;
}
/** Sin mesa es un pulso más. */
export type VistaTV = VistaConMesa | { paso: number; cuadro: Cuadro; mesa: null };

export interface VistaJugador extends VistaComun {
  jugadores: JugadorVista[];
  yo: { id: JugadorId; asiento: number; papa: boolean; carga: number; puesto: number; aviso: Aviso | null };
  final: { puesto: number; de: number; ranking: Puesto[]; todos: Premio[]; voto: Voto } | null;
}

const enMs = (p: number) => Math.round((p * 1000) / PULSOS);
const cien = (n: number) => Math.round(n * 100);
const voto = (e: EstadoPartida): Voto => ({ otraVez: e.otraVez, faltan: faltanVotar(e).map((j) => j.id), sinEsperar: e.sinEsperar });

const comun = (e: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: e.fase,
  paso: e.paso,
  ronda: e.ronda + 1,
  rondas: e.orden.length,
  minijuego: elMinijuego(e),
  sigue: e.orden[e.ronda + 1] ?? null,
  doble: esUltimo(e),
  maldad: e.maldad,
  // El reloj del servidor marca el próximo pulso; el del minijuego lo lleva el motor.
  restanteMs: e.fase === 'jugando' || e.fase === 'practica' ? enMs(e.quedan) : ctx.restanteMs,
});

const jugadores = (e: EstadoPartida, ctx: Contexto): JugadorVista[] =>
  e.jugadores.map((j, asiento) => ({
    id: j.id, nombre: j.nombre, asiento, aspecto: j.aspecto, bot: j.bot,
    puntos: j.puntos, enRonda: j.enRonda, puesto: j.puesto, guardados: j.guardados,
    en: j.en, dormido: j.dormido, maldad: j.maldad,
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
  }));

function cuadro(e: EstadoPartida): Cuadro {
  return {
    tick: e.tick,
    gente: e.jugadores.flatMap((j, i): Cuadro['gente'] => {
      if (j.en === 'cayendo' || j.en === 'fuera') return [];
      const marcas =
        (j.en === 'paloma' ? 1 : 0) | (tienePapa(e, i) ? 2 : 0) | (j.arranque > 0 ? 4 : 0) |
        (j.aturdido > 0 ? 8 : 0) | (j.patina > 0 ? 16 : 0) | (j.recarga <= 0 ? 32 : 0);
      return [[i, cien(j.x), cien(j.y), cien(j.a), marcas, cien(j.vx), cien(j.vy), j.carga.length]];
    }),
    mecha: e.papas.length > 0 && e.fase === 'jugando' ? Math.round(100 * (1 - e.mecha / e.mechaEntera)) : 0,
    sucesos: e.sucesos.map((s) => ({ ...s, x: cien(s.x) / 100, y: cien(s.y) / 100 })),
  };
}

export function proyectarTV(e: EstadoPartida, ctx: Contexto): VistaTV {
  const corre = e.fase === 'jugando' || e.fase === 'practica';
  // Cada tanto va igual aunque no haya cambiado: ahí se entera de los que se desconectan.
  if (corre && e.cambio === 'nada' && e.tick % (PULSOS / 2) !== 0) return { paso: e.paso, cuadro: cuadro(e), mesa: null };
  return {
    ...comun(e, ctx),
    cuadro: cuadro(e),
    mesa: {
      suelo: e.suelo,
      borde: e.borde?.rect ?? null,
      charcos: e.charcos.map((c) => [c.id, cien(c.x), cien(c.y)]),
      chorizos: e.chorizos.map((c) => [c.id, cien(c.x), cien(c.y), c.vale]),
      platos: e.platos,
      jugadores: jugadores(e, ctx),
    },
    final: e.fase === 'final' ? { ranking: ranking(e), premios: premios(e), voto: voto(e) } : null,
  };
}

export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const asiento = e.jugadores.findIndex((j) => j.id === id);
  if (asiento < 0) return null;
  const yo = e.jugadores[asiento]!;
  const orden = ranking(e);
  const { puesto } = orden.find((p) => p.jugador === id)!;
  return {
    ...comun(e, ctx),
    jugadores: jugadores(e, ctx),
    yo: { id, asiento, papa: tienePapa(e, asiento), carga: yo.carga.length, puesto, aviso: yo.aviso },
    final: e.fase === 'final' ? { puesto, de: orden.length, ranking: orden, todos: premios(e), voto: voto(e) } : null,
  };
}

