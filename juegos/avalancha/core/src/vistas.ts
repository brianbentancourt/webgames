/** Lo que ve cada pantalla. No hay nada secreto: los dos tableros son públicos. */

import { REGLAS } from './config.js';
import type { EstadoPartida, Fase, Jugador, JugadorId } from './estado.js';
import { faltanVotar } from './maquina.js';
import type { Celdas, Esquina } from './tablero.js';

const PERSONAJES = [
  { emoji: '🐻‍❄️', color: '#3fa9f5' },
  { emoji: '🦊', color: '#ff7a3c' },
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
  bot: boolean;
  celdas: Celdas;
  puntos: number;
  rondas: number;
  enEspera: number;
  esquina: Esquina | null;
  movidas: number;
  golpes: number;
  stats: Jugador['stats'];
  conectado: boolean;
}

export interface Voto {
  otraVez: JugadorId[];
  faltan: JugadorId[];
  sinEsperar: boolean;
}

export interface VistaTV {
  fase: Fase;
  paso: number;
  ronda: number;
  /** Segundos de la ronda. */
  quedan: number;
  jugadores: JugadorVista[];
  avalancha: EstadoPartida['avalancha'];
  cierre: EstadoPartida['cierre'];
  /** Al final: quién ganó la partida (null si empataron) y cómo viene la revancha. */
  final: { campeon: JugadorId | null; voto: Voto } | null;
}

export interface VistaJugador extends VistaTV {
  yo: JugadorId;
}

/** Más rondas; si empatan, más puntos. */
export function campeon(e: EstadoPartida): JugadorId | null {
  const [a, b] = [...e.jugadores].sort((x, y) => y.rondas - x.rondas || y.puntos - x.puntos);
  if (!a || !b) return a?.id ?? null;
  return a.rondas === b.rondas && a.puntos === b.puntos ? null : a.id;
}

export function proyectarTV(e: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    fase: e.fase,
    paso: e.paso,
    ronda: e.ronda,
    quedan: e.fase === 'jugando' ? e.quedan : REGLAS.segundosRonda,
    cierre: e.cierre,
    avalancha: e.avalancha,
    jugadores: e.jugadores.map((j, asiento) => ({
      id: j.id,
      nombre: j.nombre,
      asiento,
      bot: j.bot,
      celdas: j.celdas,
      puntos: j.puntos,
      rondas: j.rondas,
      enEspera: j.enEspera,
      esquina: j.esquina,
      movidas: j.movidas,
      golpes: j.golpes,
      stats: j.stats,
      conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
    })),
    final:
      e.fase === 'final'
        ? {
            campeon: campeon(e),
            voto: { otraVez: e.otraVez, faltan: faltanVotar(e).map((j) => j.id), sinEsperar: e.sinEsperar },
          }
        : null,
  };
}

export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  if (!e.jugadores.some((j) => j.id === id)) return null;
  return { ...proyectarTV(e, ctx), yo: id };
}
