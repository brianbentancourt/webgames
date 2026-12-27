/**
 * Lo que ve cada pantalla. El servidor proyecta el estado y lo manda entero en
 * cada transición. Todo es público menos una cosa: qué eligió cada uno.
 */

import type { Ataque, Carta } from './cartas.js';
import { REGLAS } from './config.js';
import type { EstadoPartida, Evento, Fase, Golpe, JugadorId, Situacion } from './estado.js';
import { acerto, apostables, blancosDe, faltanVotar } from './maquina.js';
import { premios, ranking, type Premio, type Puesto } from './premios.js';
import { puntosDe } from './puntos.js';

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
  total: number;
  mano: Carta[];
  /** Lo que sumaría si guarda ahora (0 si se quemó). */
  puntos: number;
  situacion: Situacion;
  golpe: Golpe | null;
  /** Ya tocó algo. No dice qué. */
  eligio: boolean;
  conectado: boolean;
  /** A quién le apostó. `acerto` se sabe recién en el resumen. */
  apuesta: { a: JugadorId | null; acerto: boolean | null } | null;
}

interface VistaComun {
  fase: Fase;
  paso: number;
  ronda: number;
  meta: number;
  restanteMs: number | null;
  jugadores: JugadorVista[];
  eventos: Evento[];
  /** Quién está eligiendo a quién tirarle. */
  apuntando: { de: JugadorId; tipo: Ataque }[];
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
  quedan: number;
  final: { ranking: Puesto[]; premios: Premio[]; voto: Voto } | null;
}

export interface VistaJugador extends VistaComun {
  yo: {
    id: JugadorId;
    pide: boolean | null;
    /** La carta que tengo que tirar ahora, y a quién puedo. */
    apuntar: { tipo: Ataque; opciones: JugadorId[] } | null;
    /** Quedé afuera y todavía puedo apostar a uno de estos. Vacío si no. */
    apostar: JugadorId[];
  };
  final: { puesto: number; de: number; premios: string[]; ranking: Puesto[]; todos: Premio[]; voto: Voto } | null;
}

const comun = (estado: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: estado.fase,
  paso: estado.paso,
  ronda: estado.ronda,
  meta: REGLAS.meta,
  restanteMs: ctx.restanteMs,
  eventos: estado.fase === 'repartir' ? estado.eventos : [],
  apuntando:
    estado.fase === 'apuntar'
      ? estado.pendientes.filter((p) => p.a === null).map(({ de, carta }) => ({ de, tipo: carta.tipo }))
      : [],
  jugadores: estado.jugadores.map((j, asiento) => ({
    id: j.id,
    nombre: j.nombre,
    asiento,
    bot: j.bot,
    total: j.total,
    mano: j.mano,
    puntos: j.situacion === 'quemado' ? 0 : puntosDe(j.mano),
    situacion: j.situacion,
    golpe: j.golpe,
    eligio: estado.fase === 'elegir' && j.situacion === 'jugando' && (j.bot || j.pide !== null),
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
    apuesta: j.apuesta && { a: j.apuesta.a, acerto: estado.fase === 'resumen' ? acerto(estado, j.apuesta) : null },
  })),
});

export function proyectarTV(estado: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    ...comun(estado, ctx),
    quedan: estado.mazo.length,
    final: estado.fase === 'final' ? { ranking: ranking(estado), premios: premios(estado), voto: voto(estado) } : null,
  };
}

export function proyectarJugador(estado: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const yo = estado.jugadores.find((j) => j.id === id);
  if (yo === undefined) return null;
  const tengo = estado.fase === 'apuntar' ? estado.pendientes.find((p) => p.de === id && p.a === null) : undefined;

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

  return {
    ...comun(estado, ctx),
    yo: {
      id,
      pide: yo.pide,
      apuntar: tengo ? { tipo: tengo.carta.tipo, opciones: blancosDe(estado, tengo).map((j) => j.id) } : null,
      apostar: apostables(estado, yo).map((j) => j.id),
    },
    final,
  };
}
