/**
 * Lo que ve cada pantalla. Lo secreto es la flota: la de un equipo solo la ve ese
 * equipo, y las miras de un turno solo las ven los que están apuntando.
 */

import type { Barco, Celda, Disparo, EquipoId, EstadoPartida, Fase, JugadorId } from './estado.js';
import { estaDormido, faltanVotar, otroEquipo } from './maquina.js';
import { hundido } from './tablero.js';

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

export interface JugadorVista {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  equipo: EquipoId;
  listo: boolean;
  /** Ya confirmó el tiro. No dice dónde. */
  fuego: boolean;
  /** Dejó el celu: su equipo no lo espera. */
  dormido: boolean;
  conectado: boolean;
}

/** El mar de un equipo, visto por cualquiera. */
export interface MarVista {
  agua: Celda[];
  tocadas: Celda[];
  /** Barcos ya hundidos, enteros. */
  hundidos: Barco[];
  /** Los largos que siguen a flote. */
  aflote: number[];
}

export interface VistaTV {
  fase: Fase;
  paso: number;
  turno: EquipoId;
  restanteMs: number | null;
  jugadores: JugadorVista[];
  /** `mares[0]` es el mar del equipo Rojo: donde tira el Azul. */
  mares: [MarVista, MarVista];
  ultimo: Disparo | null;
  ganador: EquipoId | null;
  /** Las dos flotas, recién al final. */
  flotas: [Barco[], Barco[]] | null;
  final: { otraVez: JugadorId[]; faltan: JugadorId[]; sinEsperar: boolean } | null;
}

export interface VistaJugador extends VistaTV {
  yo: {
    id: JugadorId;
    equipo: EquipoId;
    barcos: Barco[];
    /** Las miras del propio equipo en su turno. */
    miras: { jugador: JugadorId; celda: Celda; fuego: boolean }[];
  };
}

function mar(e: EstadoPartida, equipo: EquipoId): MarVista {
  const { barcos } = e.equipos[equipo];
  const { tiros } = e.equipos[otroEquipo(equipo)];
  const hundidos = barcos.filter((b) => hundido(b, tiros));
  return {
    agua: tiros.filter((c) => !barcos.some((b) => b.includes(c))),
    tocadas: tiros.filter((c) => barcos.some((b) => b.includes(c))),
    hundidos,
    aflote: barcos.filter((b) => !hundido(b, tiros)).map((b) => b.length),
  };
}

export function proyectarTV(e: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    fase: e.fase,
    paso: e.paso,
    turno: e.turno,
    restanteMs: ctx.restanteMs,
    jugadores: e.jugadores.map((j) => ({
      id: j.id,
      nombre: j.nombre,
      bot: j.bot,
      equipo: j.equipo,
      listo: j.listo,
      fuego: j.fuego,
      dormido: estaDormido(j),
      conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
    })),
    mares: [mar(e, 0), mar(e, 1)],
    ultimo: e.ultimo,
    ganador: e.ganador,
    flotas: e.fase === 'final' ? [e.equipos[0].barcos, e.equipos[1].barcos] : null,
    final:
      e.fase === 'final'
        ? { otraVez: e.otraVez, faltan: faltanVotar(e).map((j) => j.id), sinEsperar: e.sinEsperar }
        : null,
  };
}

/** `null` si no está en esta partida (llegó tarde). */
export function proyectarJugador(e: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const yo = e.jugadores.find((j) => j.id === id);
  if (yo === undefined) return null;
  return {
    ...proyectarTV(e, ctx),
    yo: {
      id,
      equipo: yo.equipo,
      barcos: e.equipos[yo.equipo].barcos,
      miras:
        e.fase === 'turno' && yo.equipo === e.turno
          ? e.jugadores.flatMap((j) =>
              j.equipo === yo.equipo && j.mira !== null ? [{ jugador: j.id, celda: j.mira, fuego: j.fuego }] : [],
            )
          : [],
    },
  };
}
