/**
 * Lo que ve cada pantalla. El servidor proyecta el estado y lo manda entero en
 * cada transición. Todo es público menos una cosa: qué está eligiendo cada uno.
 */

import type { Carpincho } from './carpinchos.js';
import type { Decision, EstadoPartida, Fase, Ficha, JugadorId } from './estado.js';
import { estaDormido, faltanVotar, fichasDe } from './maquina.js';
import { casillasLibres, definida, orden, terminada, type Movida, type Pista, type Trampa } from './pista.js';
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
  monedas: number;
  favorito: Carpincho | null;
  /** Las que puso en esta vuelta. Se ven recién cuando se cierra la ventana. */
  fichas: Ficha[];
  quedan: number;
  /** Ya decidió. No dice qué. */
  eligio: boolean;
  /** Dejó el celu: no se lo espera. */
  dormido: boolean;
  trampa: boolean;
  aliento: number;
  cobro: { fichas: number; favorito: number };
  conectado: boolean;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  vuelta: number;
  restanteMs: number | null;
  pista: Pista;
  antes: Pista;
  movidas: Movida[];
  /** Del primero al último. */
  orden: Carpincho[];
  dados: (number | null)[];
  pagos: number[];
  /** Se puede apostar. No, si uno solo puede ganar la vuelta. */
  abierta: boolean;
  trampas: Trampa[];
  /** Alguien ya cruzó la meta. */
  llego: boolean;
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
    decision: Decision;
    /** Dónde puedo tirar mi trampa. Vacío: no me queda, o no es momento. */
    casillas: number[];
  };
  final: { puesto: number; de: number; premios: string[]; ranking: Puesto[]; todos: Premio[]; voto: Voto } | null;
}

const comun = (estado: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: estado.fase,
  paso: estado.paso,
  vuelta: estado.vuelta,
  restanteMs: ctx.restanteMs,
  pista: estado.pista,
  antes: estado.antes,
  movidas: estado.movidas,
  orden: orden(estado.pista),
  dados: estado.dados,
  pagos: estado.pagos,
  abierta: estado.fase === 'apostar' && !definida(estado.pagos),
  trampas: estado.trampas,
  llego: terminada(estado.pista),
  jugadores: estado.jugadores.map((j, asiento) => ({
    id: j.id,
    nombre: j.nombre,
    asiento,
    bot: j.bot,
    monedas: j.monedas,
    favorito: j.favorito,
    fichas: j.fichas,
    quedan: fichasDe(j),
    eligio: estado.fase === 'favorito' ? j.bot || j.favorito !== null : j.bot || j.decision !== null,
    dormido: estaDormido(j),
    trampa: j.trampa,
    aliento: j.aliento,
    cobro: j.cobro,
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
  })),
});

/** Mientras se elige, nadie ve por quién hincha el otro. */
const tapado = (v: VistaComun, menos?: JugadorId): VistaComun =>
  v.fase === 'favorito'
    ? { ...v, jugadores: v.jugadores.map((j) => (j.id === menos ? j : { ...j, favorito: null })) }
    : v;

export function proyectarTV(estado: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    ...tapado(comun(estado, ctx)),
    final: estado.fase === 'final' ? { ranking: ranking(estado), premios: premios(estado), voto: voto(estado) } : null,
  };
}

export function proyectarJugador(estado: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const yo = estado.jugadores.find((j) => j.id === id);
  if (yo === undefined) return null;

  let final: VistaJugador['final'] = null;
  if (estado.fase === 'final') {
    const puestos = ranking(estado);
    final = {
      puesto: puestos.find((p) => p.jugador === id)?.puesto ?? puestos.length,
      de: puestos.length,
      ranking: puestos,
      todos: premios(estado),
      voto: voto(estado),
      premios: premios(estado)
        .filter((p) => p.jugadores.includes(id))
        .map((p) => p.titulo),
    };
  }

  const enCarrera = estado.fase === 'apostar' || estado.fase === 'mover';
  return {
    ...tapado(comun(estado, ctx), id),
    yo: {
      id,
      decision: yo.decision,
      casillas: enCarrera && yo.trampa ? casillasLibres(estado.pista, estado.trampas) : [],
    },
    final,
  };
}
