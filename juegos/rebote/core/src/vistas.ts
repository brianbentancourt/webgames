/**
 * Lo que ve cada pantalla. La tele recibe un `cuadro` por pulso (lo que se mueve)
 * y, solo cuando cambió algo más, la `mesa` (el mapa, las cajas y los puntos). Los
 * celulares reciben lo suyo cuando les pasa algo.
 */

import { PULSOS, REGLAS, RONDAS } from './config.js';
import { PODERES, type Aviso, type EstadoPartida, type Fase, type JugadorId, type Poder, type Suceso } from './estado.js';
import { MAPAS, type Mapa } from './mapas.js';
import { faltanVotar } from './maquina.js';
import { vuelveContra } from './mundo.js';
import { premios, ranking, type Premio, type Puesto } from './premios.js';
import { vivo } from './bots.js';

const PERSONAJES = [
  { emoji: '🦊', color: '#ff7a3c' },
  { emoji: '🐸', color: '#5fc45a' },
  { emoji: '🐙', color: '#e0559b' },
  { emoji: '🐧', color: '#3fa9f5' },
  { emoji: '🐷', color: '#ff9fb0' },
  { emoji: '🦁', color: '#f2c233' },
  { emoji: '🐵', color: '#b9855a' },
  { emoji: '🐼', color: '#d8dee9' },
  { emoji: '🦄', color: '#a877f0' },
  { emoji: '🐢', color: '#2fbfa7' },
] as const;

export const personaje = (asiento: number) => PERSONAJES[asiento % PERSONAJES.length]!;

export const NOMBRE_PODER: Record<Poder, { emoji: string; nombre: string; que: string }> = {
  triple: { emoji: '🔱', nombre: 'Triple', que: 'tirás de a tres' },
  metralla: { emoji: '💥', nombre: 'Metralla', que: 'dejá apretado' },
  turbo: { emoji: '⚡', nombre: 'Turbo', que: 'vas más rápido' },
  escudo: { emoji: '🛡️', nombre: 'Escudo', que: 'aguantás un tiro' },
};

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

export interface JugadorVista {
  id: JugadorId;
  nombre: string;
  asiento: number;
  bot: boolean;
  puntos: number;
  enRonda: number;
  vivo: boolean;
  dormido: boolean;
  poder: Poder | null;
  corona: boolean;
  conectado: boolean;
}

/**
 * Lo que se mueve. Sale en cada pulso: viaja en números pelados, en centésimas. Van
 * también las velocidades, para que la tele siga sola hasta el cuadro que viene.
 */
export interface Cuadro {
  tick: number;
  /** [asiento, x, y, ángulo, marcas, vx, vy]. Los que no están en la pista no vienen. */
  tanques: [number, number, number, number, number, number, number][];
  /** [id, x, y, de, si ya le pega también al que la tiró, hacia dónde va] */
  balas: [number, number, number, number, 0 | 1, number][];
  sucesos: Suceso[];
}

/** Las marcas de un tanque: un bit para "no le entra nada" y el poder más arriba. */
export const leerMarcas = (m: number): { inmune: boolean; poder: Poder | null } => ({
  inmune: (m & 1) === 1,
  poder: PODERES[(m >> 1) - 1] ?? null,
});

export interface MesaTV {
  mapa: Mapa;
  nombreMapa: string;
  /** Qué mapa es: la tele elige los colores con esto. */
  numeroMapa: number;
  /** [id, x, y, poder] */
  cajas: [number, number, number, Poder][];
  jugadores: JugadorVista[];
}

/** Cómo viene el voto de la revancha. */
export interface Voto {
  otraVez: JugadorId[];
  faltan: JugadorId[];
  sinEsperar: boolean;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  ronda: number;
  rondas: number;
  titulo: string;
  detalle: string;
  /** Lo que le queda a la fase; mientras se juega, a la ronda. */
  restanteMs: number | null;
}

export interface VistaConMesa extends VistaComun {
  cuadro: Cuadro;
  mesa: MesaTV;
  final: { ranking: Puesto[]; premios: Premio[]; voto: Voto } | null;
}

/** Sin mesa es un pulso más: solo se movieron los tanques y las balas. */
export type VistaTV = VistaConMesa | { paso: number; cuadro: Cuadro; mesa: null };

export interface VistaJugador extends VistaComun {
  jugadores: JugadorVista[];
  yo: {
    id: JugadorId;
    /** Cuánto falta para que vuelva mi tanque. `null`: está en la pista. */
    vuelveMs: number | null;
    dormido: boolean;
    poder: Poder | null;
    poderMs: number;
    puesto: number;
    aviso: Aviso | null;
  };
  final: { puesto: number; de: number; premios: string[]; ranking: Puesto[]; todos: Premio[]; voto: Voto } | null;
}

const voto = (e: EstadoPartida): Voto => ({
  otraVez: e.otraVez,
  faltan: faltanVotar(e).map((j) => j.id),
  sinEsperar: e.sinEsperar,
});

const enMs = (pulsos: number) => Math.round((pulsos * 1000) / PULSOS);
const cien = (n: number) => Math.round(n * 100);

const comun = (e: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: e.fase,
  paso: e.paso,
  ronda: e.ronda,
  rondas: REGLAS.rondas,
  titulo: RONDAS[e.ronda - 1]!.titulo,
  detalle: RONDAS[e.ronda - 1]!.detalle,
  // El reloj del servidor marca el próximo pulso; el de la ronda lo lleva el motor.
  restanteMs: e.fase === 'jugando' ? enMs(e.quedan) : ctx.restanteMs,
});

const jugadores = (e: EstadoPartida, ctx: Contexto): JugadorVista[] =>
  e.jugadores.map((j, asiento) => ({
    id: j.id,
    nombre: j.nombre,
    asiento,
    bot: j.bot,
    puntos: j.puntos,
    enRonda: j.enRonda,
    vivo: vivo(j),
    dormido: j.dormido,
    poder: j.tanque.poder,
    corona: e.corona === asiento,
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
  }));

function cuadro(e: EstadoPartida): Cuadro {
  return {
    tick: e.tick,
    tanques: e.jugadores.flatMap((j, i): Cuadro['tanques'] => {
      const t = j.tanque;
      if (!vivo(j)) return [];
      const marcas = (t.inmune > 0 ? 1 : 0) | ((t.poder === null ? 0 : PODERES.indexOf(t.poder) + 1) << 1);
      return [[i, cien(t.x), cien(t.y), cien(t.a), marcas, cien(t.vx), cien(t.vy)]];
    }),
    balas: e.balas.map((b) => [b.id, cien(b.x), cien(b.y), b.de, vuelveContra(b) ? 1 : 0, cien(Math.atan2(b.vy, b.vx))]),
    sucesos: e.sucesos.map((s) => ({ ...s, x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100 })),
  };
}

export function proyectarTV(e: EstadoPartida, ctx: Contexto): VistaTV {
  // Cada tanto va igual aunque no haya cambiado: ahí se entera de los que se desconectan.
  const conMesa = e.fase !== 'jugando' || e.cambio !== 'nada' || e.tick % (PULSOS / 2) === 0;
  if (!conMesa) return { paso: e.paso, cuadro: cuadro(e), mesa: null };
  return {
    ...comun(e, ctx),
    cuadro: cuadro(e),
    mesa: {
      mapa: e.mapa,
      nombreMapa: MAPAS[e.mapas[e.ronda - 1]!]!.nombre,
      numeroMapa: e.mapas[e.ronda - 1]!,
      cajas: e.cajas.map((c) => [c.id, cien(c.x), cien(c.y), c.poder]),
      jugadores: jugadores(e, ctx),
    },
    final: e.fase === 'final' ? { ranking: ranking(e), premios: premios(e), voto: voto(e) } : null,
  };
}

export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const yo = e.jugadores.find((j) => j.id === id);
  if (yo === undefined) return null;
  const puestos = ranking(e);
  const puesto = puestos.find((p) => p.jugador === id)!.puesto;

  let final: VistaJugador['final'] = null;
  if (e.fase === 'final') {
    const todos = premios(e);
    final = {
      puesto,
      de: puestos.length,
      ranking: puestos,
      todos,
      voto: voto(e),
      premios: todos.filter((p) => p.jugadores.includes(id)).map((p) => p.titulo),
    };
  }

  return {
    ...comun(e, ctx),
    jugadores: jugadores(e, ctx),
    yo: {
      id,
      vuelveMs: yo.tanque.vuelve === null ? null : enMs(yo.tanque.vuelve),
      dormido: yo.dormido,
      poder: yo.tanque.poder,
      poderMs: enMs(yo.tanque.dura),
      puesto,
      aviso: yo.aviso,
    },
    final,
  };
}
