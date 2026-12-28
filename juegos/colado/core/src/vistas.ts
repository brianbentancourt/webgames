/**
 * Lo que ve cada pantalla. Los secretos son tres: la palabra, quién es el colado y
 * a quién votó cada uno. La tele no muestra ninguno antes de tiempo.
 */

import { REGLAS } from './config.js';
import type { Desenlace, EstadoPartida, Fase, JugadorId, Trazo } from './estado.js';
import { dibuja, faltanVotar, turnos } from './maquina.js';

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

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

export interface JugadorVista {
  id: JugadorId;
  nombre: string;
  asiento: number;
  total: number;
  /** En `ver` ya miró su palabra; en `votar` ya votó. No dice a quién. */
  listo: boolean;
  conectado: boolean;
  /** Abandonó la partida. */
  seFue: boolean;
}

export interface Puesto {
  jugador: JugadorId;
  total: number;
  /** Los empates comparten puesto. */
  puesto: number;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  ronda: number;
  rondas: number;
  repetida: boolean;
  restanteMs: number | null;
  jugadores: JugadorVista[];
  categoria: string;
  orden: JugadorId[];
  turno: number;
  turnos: number;
  dibuja: JugadorId | null;
  trazos: Trazo[];
  /** Las palabras entre las que elige el colado, desde `adivinar`. */
  opciones: string[];
  /** Solo desde `adivinar`. */
  colado: JugadorId | null;
  /** Solo en `revelar` y `final`. */
  resultado: (Desenlace & { palabra: string; votos: Record<JugadorId, JugadorId>; elegida: string | null }) | null;
  /** Solo en `final`. */
  final: { ranking: Puesto[]; otraVez: JugadorId[]; faltan: JugadorId[]; sinEsperar: boolean; quedan: number } | null;
}

export type VistaTV = VistaComun;

export interface VistaJugador extends VistaComun {
  yo: {
    id: JugadorId;
    soyColado: boolean;
    /** `null` para el colado, y cuando no hay ronda en curso. */
    palabra: string | null;
    voto: JugadorId | null;
  };
}

export function ranking(e: EstadoPartida): Puesto[] {
  return [...e.jugadores]
    .sort((a, b) => b.total - a.total)
    .map((j) => ({
      jugador: j.id,
      total: j.total,
      puesto: 1 + e.jugadores.filter((o) => o.total > j.total).length,
    }));
}

function comun(e: EstadoPartida, ctx: Contexto): VistaComun {
  const revelado = e.fase === 'revelar' || e.fase === 'final';
  return {
    fase: e.fase,
    paso: e.paso,
    ronda: e.ronda,
    rondas: REGLAS.rondas,
    repetida: e.repetida,
    restanteMs: ctx.restanteMs,
    jugadores: e.jugadores.map((j, asiento) => ({
      id: j.id,
      nombre: j.nombre,
      asiento,
      total: j.total,
      listo: e.fase === 'ver' ? e.vistos.includes(j.id) : e.fase === 'votar' && j.id in e.votos,
      conectado: !e.idos.includes(j.id) && (ctx.conectados?.has(j.id) ?? true),
      seFue: e.idos.includes(j.id),
    })),
    categoria: e.categoria,
    orden: e.orden,
    turno: e.turno,
    turnos: turnos(e),
    dibuja: dibuja(e),
    trazos: e.trazos,
    opciones: e.opciones,
    colado: revelado || e.fase === 'adivinar' ? e.colado : null,
    resultado:
      revelado && e.desenlace !== null
        ? { ...e.desenlace, palabra: e.palabra, votos: e.votos, elegida: e.elegida }
        : null,
    final:
      e.fase === 'final'
        ? { ranking: ranking(e), otraVez: e.otraVez, faltan: faltanVotar(e).map((j) => j.id), sinEsperar: e.sinEsperar, quedan: e.jugadores.length - e.idos.length }
        : null,
  };
}

export const proyectarTV = (e: EstadoPartida, ctx: Contexto): VistaTV => comun(e, ctx);

export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  if (!e.jugadores.some((j) => j.id === id)) return null;
  const soyColado = e.colado === id;
  return {
    ...comun(e, ctx),
    yo: {
      id,
      soyColado,
      palabra: soyColado || e.palabra === '' ? null : e.palabra,
      voto: e.votos[id] ?? null,
    },
  };
}
