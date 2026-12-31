/**
 * Lo que el servidor necesita saber de un juego para correr sus salas. Cada juego
 * pone sus reglas en su `core`; acá solo se enchufan a la misma forma.
 */

import * as asado from '@asado/core';
import * as avalancha from '@avalancha/core';
import * as bondi from '@bondi/core';
import * as carpinchos from '@carpinchos/core';
import * as colado from '@colado/core';
import * as empujones from '@empujones/core';
import * as naval from '@naval/core';
import * as rebote from '@rebote/core';
import * as salvese from '@salvese/core';
import * as unamas from '@unamas/core';

export interface Participante {
  id: string;
  nombre: string;
  bot: boolean;
  /** Cómo se ve, en los juegos donde se elige. */
  aspecto?: asado.Aspecto;
}

/** Los mensajes de sala, iguales en todos los juegos, más las jugadas de cada uno. */
export type Entrante =
  | Exclude<salvese.MensajeEntrante, { t: 'jugar' }>
  | rebote.MensajeEntrante
  | salvese.MensajeEntrante
  | unamas.MensajeEntrante
  | asado.MensajeEntrante
  | avalancha.MensajeEntrante
  | bondi.MensajeEntrante
  | carpinchos.MensajeEntrante
  | colado.MensajeEntrante
  | empujones.MensajeEntrante
  | naval.MensajeEntrante;

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[]; modo?: string }
  | { t: 'vencio_fase' }
  | { t: 'revancha'; jugador: string; jugadores: Participante[] }
  | { t: string; jugador: string };

/**
 * `a: 'tv'` es para lo que pasa seguido y los celulares no muestran: no se los despierta.
 * `compas` es para un pulso que se repite: cuenta desde que tenía que vencer el anterior
 * y no desde ahora, así los atrasos no se acumulan.
 */
export type Efecto = { t: 'agendar'; enMs: number; compas?: true } | { t: 'publicar'; a?: 'tv' };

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
  puntos: { id: string; nombre: string; puntos: number }[];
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
  /** Lo que los bots le comentan al resto de un paso recién dado. Falta en los juegos sin reacciones. */
  reaccionesDeBots?(antes: Estado | undefined, ahora: Estado): { jugador: string; cual: string; enMs: number }[];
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
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: salvese.total(j) })) };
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
      if (m.t === 'apostar_quema') return { t: 'apostar', jugador, a: m.a } as Comando;
      return null;
    },
    reducir: (e, c) => unamas.reducir(e as unamas.EstadoPartida | null, c as unamas.Comando),
    marcador: (e) => {
      const p = e as unamas.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.total })) };
    },
    reaccionesDeBots: (antes, ahora) => {
      const e = ahora as unamas.EstadoPartida;
      return (antes as unamas.EstadoPartida | undefined)?.paso === e.paso ? [] : unamas.reaccionesDeBots(e);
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
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.total })) };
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
    jugada: (m, jugador) => {
      if (m.t === 'mover') return { t: 'mover', jugador, dir: m.dir } as Comando;
      if (m.t === 'esquina') return { t: 'esquina', jugador, esquina: m.esquina } as Comando;
      return null;
    },
    reducir: (e, c) => avalancha.reducir(e as avalancha.EstadoPartida | null, c as avalancha.Comando),
    marcador: (e) => {
      const p = e as avalancha.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.puntos })) };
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
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: aciertos[j.equipo]! })) };
    },
    proyectarTV: (e, ctx) => naval.proyectarTV(e as naval.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => naval.proyectarJugador(e as naval.EstadoPartida, id, ctx),
  },
  carpinchos: {
    ruta: '/ws/carpinchos',
    version: carpinchos.VERSION_PROTOCOLO,
    limites: carpinchos.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: carpinchos.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'favorito' || m.t === 'apostar') return { t: m.t, jugador, carpincho: m.carpincho } as Comando;
      if (m.t === 'trampa') return { t: 'trampa', jugador, casilla: m.casilla, tipo: m.tipo } as Comando;
      if (m.t === 'alentar') return { t: 'alentar', jugador } as Comando;
      return null;
    },
    reducir: (e, c) => carpinchos.reducir(e as carpinchos.EstadoPartida | null, c as carpinchos.Comando),
    marcador: (e) => {
      const p = e as carpinchos.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.monedas })) };
    },
    proyectarTV: (e, ctx) => carpinchos.proyectarTV(e as carpinchos.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => carpinchos.proyectarJugador(e as carpinchos.EstadoPartida, id, ctx),
  },
  rebote: {
    ruta: '/ws/rebote',
    version: rebote.VERSION_PROTOCOLO,
    limites: rebote.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: rebote.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'palanca') return { t: 'palanca', jugador, x: m.x, y: m.y } as Comando;
      if (m.t === 'gatillo') return { t: 'gatillo', jugador, v: m.v } as Comando;
      return null;
    },
    reducir: (e, c) => rebote.reducir(e as rebote.EstadoPartida | null, c as rebote.Comando),
    marcador: (e) => {
      const p = e as rebote.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.puntos })) };
    },
    proyectarTV: (e, ctx) => rebote.proyectarTV(e as rebote.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => rebote.proyectarJugador(e as rebote.EstadoPartida, id, ctx),
  },
  bondi: {
    ruta: '/ws/bondi',
    version: bondi.VERSION_PROTOCOLO,
    limites: bondi.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: bondi.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'pasajero') return { t: 'pasajero', jugador, carta: m.carta, firme: m.firme } as Comando;
      if (m.t === 'vaciar') return { t: 'vaciar', jugador, bondi: m.bondi } as Comando;
      return null;
    },
    reducir: (e, c) => bondi.reducir(e as bondi.EstadoPartida | null, c as bondi.Comando),
    marcador: (e) => {
      const p = e as bondi.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.quejas })) };
    },
    proyectarTV: (e, ctx) => bondi.proyectarTV(e as bondi.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => bondi.proyectarJugador(e as bondi.EstadoPartida, id, ctx),
  },
  asado: {
    ruta: '/ws/asado',
    version: asado.VERSION_PROTOCOLO,
    limites: asado.LIMITES,
    // Sin bots: la torre se arma hablando.
    nombresBot: [],
    leer: asado.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'ir') return { t: 'ir', jugador, v: m.v } as Comando;
      if (m.t === 'saltar' || m.t === 'tirar') return { t: m.t, jugador } as Comando;
      return null;
    },
    reducir: (e, c) => asado.reducir(e as asado.EstadoPartida | null, c as asado.Comando),
    marcador: (e) => {
      const p = e as asado.EstadoPartida;
      const guardo = (n: number) => p.partida.jugadores.find((j) => j.n === n)?.cuenta.comio ?? 0;
      return { fase: p.fase, puntos: p.asientos.flatMap((a, n) => (a.afuera ? [] : [{ id: a.id, nombre: a.nombre, puntos: guardo(n) }])) };
    },
    proyectarTV: (e, ctx) => asado.proyectarTV(e as asado.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => asado.proyectarJugador(e as asado.EstadoPartida, id, ctx),
  },
  empujones: {
    ruta: '/ws/empujones',
    version: empujones.VERSION_PROTOCOLO,
    limites: empujones.LIMITES,
    nombresBot: ['Tuerca', 'Chispa', 'Pampa'],
    leer: empujones.leerEntrante,
    jugada: (m, jugador) => {
      if (m.t === 'palanca') return { t: 'palanca', jugador, x: m.x, y: m.y } as Comando;
      if (m.t === 'empujar') return { t: 'empujar', jugador } as Comando;
      if (m.t === 'maldad') return { t: 'maldad', jugador, cual: m.cual } as Comando;
      if (m.t === 'jugada') return { t: 'jugada', jugador, jugada: m.jugada } as Comando;
      return null;
    },
    reducir: (e, c) => empujones.reducir(e as empujones.EstadoPartida | null, c as empujones.Comando),
    marcador: (e) => {
      const p = e as empujones.EstadoPartida;
      return { fase: p.fase, puntos: p.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, puntos: j.puntos })) };
    },
    proyectarTV: (e, ctx) => empujones.proyectarTV(e as empujones.EstadoPartida, ctx),
    proyectarJugador: (e, id, ctx) => empujones.proyectarJugador(e as empujones.EstadoPartida, id, ctx),
  },
} satisfies Record<string, Motor>;

export type IdMotor = keyof typeof MOTORES;

/** Quiénes ganaron una partida terminada. Cada juego lo decide a su manera: en el bondi gana el que menos suma. */
export function ganadores(juego: IdMotor, estado: Estado): string[] {
  if (juego === 'naval') {
    const p = estado as naval.EstadoPartida;
    return p.jugadores.filter((j) => j.equipo === p.ganador).map((j) => j.id);
  }
  if (juego === 'asado') {
    // Ganan o pierden juntos.
    const p = estado as asado.EstadoPartida;
    return p.partida.fase === 'gano' ? p.asientos.filter((a) => !a.afuera).map((a) => a.id) : [];
  }
  if (juego === 'avalancha') {
    const id = avalancha.campeon(estado as avalancha.EstadoPartida);
    return id === null ? [] : [id];
  }
  const motor: Motor = MOTORES[juego];
  const vista = motor.proyectarTV(estado, { restanteMs: null }) as { final: { ranking: { jugador: string; puesto: number }[] } | null };
  return vista.final?.ranking.filter((p) => p.puesto === 1).map((p) => p.jugador) ?? [];
}
