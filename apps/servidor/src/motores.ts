/**
 * Lo que el servidor necesita saber de un juego para correr sus salas. Cada juego
 * pone sus reglas en su `core`; acá solo se enchufan a la misma forma.
 */

import * as avalancha from '@avalancha/core';
import * as colado from '@colado/core';
import * as naval from '@naval/core';
import * as salvese from '@salvese/core';
import * as unamas from '@unamas/core';

export interface Participante {
  id: string;
  nombre: string;
  bot: boolean;
}

/** Los mensajes de sala, iguales en todos los juegos, más las jugadas de cada uno. */
export type Entrante =
  | Exclude<salvese.MensajeEntrante, { t: 'jugar' }>
  | salvese.MensajeEntrante
  | unamas.MensajeEntrante
  | avalancha.MensajeEntrante
  | colado.MensajeEntrante
  | naval.MensajeEntrante;

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'revancha'; jugador: string; jugadores: Participante[] }
  | { t: string; jugador: string };

export type Efecto = { t: 'agendar'; enMs: number } | { t: 'publicar' };

/** El estado de la partida es cosa del motor: para el servidor es una caja cerrada. */
export type Estado = unknown;

export type Resultado = { ok: true; estado: Estado; efectos: Efecto[] } | { ok: false; motivo: string };

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<string>;
}

/** Lo poco del estado que el servidor mira, para anotarlo en el registro. */
export interface Marcador {
  fase: string;
  puntos: { nombre: string; puntos: number }[];
}

export interface Motor {
  /** La ruta del socket de este juego. */
  ruta: string;
  version: number;
  limites: { jugadoresMin: number; jugadoresMax: number; mesaConBots: number };
  nombresBot: readonly string[];
  leer(crudo: string): { ok: true; mensaje: Entrante } | { ok: false; codigo: salvese.CodigoError };
  /** El comando que corresponde a un mensaje de un celular en partida, o `null` si no es una jugada. */
  jugada(mensaje: Entrante, jugador: string): Comando | null;
  reducir(estado: Estado | null, comando: Comando): Resultado;
  marcador(estado: Estado): Marcador;
  proyectarTV(estado: Estado, ctx: Contexto): unknown;
  proyectarJugador(estado: Estado, jugador: string, ctx: Contexto): unknown;
}

// Los casts viven todos acá: cada motor solo recibe estados y comandos que salieron de él.
export const MOTORES = {
  salvese: {
    ruta: '/ws',
    version: salvese.VERSION_PROTOCOLO,
    limites: salvese.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: salvese.leerEntrante,
    jugada: (m, jugador) => (m.t === 'jugar' ? ({ t: 'jugar', jugador, ir: m.ir, bomba: m.bomba } as Comando) : null),
    reducir: (e, c) => salvese.reducir(e as salvese.EstadoPartida | null, c as salvese.Comando),
    marcador: (e) => {
      const p = e as salvese.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ nombre: j.nombre, puntos: j.oro })) };
    },
    proyectarTV: (e, ctx) => salvese.proyectarTV(e as salvese.EstadoPartida, ctx as salvese.Contexto),
    proyectarJugador: (e, id, ctx) =>
      salvese.proyectarJugador(e as salvese.EstadoPartida, salvese.jugadorId(id), ctx as salvese.Contexto),
  },
  unamas: {
    ruta: '/ws/unamas',
    version: unamas.VERSION_PROTOCOLO,
    limites: unamas.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: unamas.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'pedir') return { t: 'pedir', jugador, otra: m.otra } as Comando;
      if (m.t === 'apuntar') return { t: 'apuntar', jugador, a: m.a } as Comando;
      return null;
    },
    reducir: (e, c) => unamas.reducir(e as unamas.EstadoPartida | null, c as unamas.Comando),
    marcador: (e) => {
      const p = e as unamas.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ nombre: j.nombre, puntos: j.total })) };
    },
    proyectarTV: (e, ctx) => unamas.proyectarTV(e as unamas.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => unamas.proyectarJugador(e as unamas.EstadoPartida, id, ctx),
  },
  colado: {
    ruta: '/ws/colado',
    version: colado.VERSION_PROTOCOLO,
    limites: colado.LIMITES,
    // Sin bots: no saben dibujar ni disimular.
    nombresBot: [],
    leer: colado.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'visto') return { t: 'visto', jugador } as Comando;
      if (m.t === 'trazo') return { t: 'trazo', jugador, puntos: m.puntos } as Comando;
      // `votar` y `adivinar` solo existen en este juego.
      if (m.t === 'votar') return { t: 'votar', jugador, a: m.a } as Comando;
      if (m.t === 'adivinar') return { t: 'adivinar', jugador, palabra: m.palabra } as Comando;
      return null;
    },
    reducir: (e, c) => colado.reducir(e as colado.EstadoPartida | null, c as colado.Comando),
    marcador: (e) => {
      const p = e as colado.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ nombre: j.nombre, puntos: j.total })) };
    },
    proyectarTV: (e, ctx) => colado.proyectarTV(e as colado.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => colado.proyectarJugador(e as colado.EstadoPartida, id, ctx),
  },
  avalancha: {
    ruta: '/ws/avalancha',
    version: avalancha.VERSION_PROTOCOLO,
    limites: avalancha.LIMITES,
    nombresBot: ['Tuerca'],
    leer: avalancha.leerEntrante,
    jugada: (m, jugador) => (m.t === 'mover' ? ({ t: 'mover', jugador, dir: m.dir } as Comando) : null),
    reducir: (e, c) => avalancha.reducir(e as avalancha.EstadoPartida | null, c as avalancha.Comando),
    marcador: (e) => {
      const p = e as avalancha.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ nombre: j.nombre, puntos: j.puntos })) };
    },
    proyectarTV: (e, ctx) => avalancha.proyectarTV(e as avalancha.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => avalancha.proyectarJugador(e as avalancha.EstadoPartida, id, ctx),
  },
  naval: {
    ruta: '/ws/naval',
    version: naval.VERSION_PROTOCOLO,
    limites: naval.LIMITES,
    nombresBot: ['Almirante Tuerca'],
    leer: naval.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'cambiar_equipo' || m.t === 'sortear' || m.t === 'zarpar' || m.t === 'volvi') return { t: m.t, jugador } as Comando;
      if (m.t === 'mira' || m.t === 'fuego') return { t: m.t, jugador, celda: m.celda } as Comando;
      return null;
    },
    reducir: (e, c) => naval.reducir(e as naval.EstadoPartida | null, c as naval.Comando),
    marcador: (e) => {
      const p = e as naval.EstadoPartida;
      // El puntaje es del equipo: las casillas de barco que acertó.
      const aciertos = ([0, 1] as const).map((i) => {
        const rival = new Set(p.equipos[i === 0 ? 1 : 0].barcos.flat());
        return p.equipos[i].tiros.filter((c) => rival.has(c)).length;
      });
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ nombre: j.nombre, puntos: aciertos[j.equipo]! })) };
    },
    proyectarTV: (e, ctx) => naval.proyectarTV(e as naval.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => naval.proyectarJugador(e as naval.EstadoPartida, id, ctx),
  },
} satisfies Record<string, Motor>;

export type IdMotor = keyof typeof MOTORES;
