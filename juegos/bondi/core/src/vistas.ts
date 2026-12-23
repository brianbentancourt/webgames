/**
 * Lo que ve cada pantalla. El servidor proyecta el estado y lo manda entero en cada
 * transición. Lo único secreto son las cartas de cada uno.
 */

import { REGLAS } from './config.js';
import type { EstadoPartida, Fase, JugadorId, Movida } from './estado.js';
import { estaDormido, faltanVotar, valeEn, yaEligio } from './maquina.js';
import type { Bondi } from './pasajeros.js';
import { premios, ranking, type Premio, type Puesto } from './premios.js';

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
  bot: boolean;
  quejas: number;
  enMano: number;
  /** Ya eligió a quién mandar. No dice a quién. */
  eligio: boolean;
  /** Dejó el celu: el juego elige por él. */
  dormido: boolean;
  conectado: boolean;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  mano: number;
  manos: number;
  /** Cuánto vale cada queja en esta mano. */
  vale: number;
  turno: number;
  turnos: number;
  restanteMs: number | null;
  bondis: Bondi[];
  /** Los de este turno, de menor a mayor. Vacía mientras se elige. */
  parada: { asiento: number; carta: number }[];
  /** Cuántos de la parada ya subieron. */
  subidos: number;
  movida: Movida | null;
  /** El asiento que tiene que elegir qué bondi vacía. */
  elige: number | null;
  jugadores: JugadorVista[];
}

/** Cómo viene el voto de la revancha. */
export interface Voto {
  otraVez: JugadorId[];
  faltan: JugadorId[];
  sinEsperar: boolean;
}

const voto = (e: EstadoPartida): Voto => ({
  otraVez: e.otraVez,
  faltan: faltanVotar(e).map((j) => j.id),
  sinEsperar: e.sinEsperar,
});

export interface VistaTV extends VistaComun {
  final: { ranking: Puesto[]; premios: Premio[]; voto: Voto } | null;
}

export interface VistaJugador extends VistaComun {
  yo: {
    id: JugadorId;
    asiento: number;
    cartas: number[];
    elegida: number | null;
    firme: boolean;
  };
  final: { puesto: number; de: number; ranking: Puesto[]; todos: Premio[]; voto: Voto } | null;
}

const comun = (e: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: e.fase,
  paso: e.paso,
  mano: e.mano,
  manos: REGLAS.vale.length,
  vale: valeEn(e.mano),
  turno: e.turno,
  turnos: REGLAS.cartas,
  restanteMs: ctx.restanteMs,
  bondis: e.bondis,
  parada: e.parada,
  subidos: e.subidos,
  movida: e.movida,
  elige: e.fase === 'bajar' ? e.parada[e.subidos]!.asiento : null,
  jugadores: e.jugadores.map((j, asiento) => ({
    id: j.id,
    nombre: j.nombre,
    asiento,
    bot: j.bot,
    quejas: j.quejas,
    enMano: j.enMano,
    eligio: yaEligio(j),
    dormido: estaDormido(j),
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
  })),
});

export function proyectarTV(e: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    ...comun(e, ctx),
    final: e.fase === 'final' ? { ranking: ranking(e), premios: premios(e), voto: voto(e) } : null,
  };
}

export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const asiento = e.jugadores.findIndex((j) => j.id === id);
  const yo = e.jugadores[asiento];
  if (yo === undefined) return null;
  const puestos = ranking(e);
  return {
    ...comun(e, ctx),
    yo: { id, asiento, cartas: yo.cartas, elegida: yo.elegida, firme: yo.firme },
    final:
      e.fase === 'final'
        ? {
            puesto: puestos.find((p) => p.jugador === id)!.puesto,
            de: puestos.length,
            ranking: puestos,
            todos: premios(e),
            voto: voto(e),
          }
        : null,
  };
}

