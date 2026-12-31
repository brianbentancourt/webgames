/**
 * La máquina de reglas. Determinista: (estado, comando) → (estado, efectos).
 *
 *   practica → listos → jugando ⟲ → fin → tabla ─┬─→ maldad → practica (otro minijuego)
 *                                                └─→ final
 *
 * No sabe de sockets ni de relojes. Mientras se juega pide un pulso atrás del otro: el
 * servidor contesta cada uno con `vencio_fase` y el mundo avanza (ver `mundo.ts`). El
 * estado se modifica en el lugar, como en el asado (D39). Nunca lanza.
 */

import { repartir, type Aspecto } from '@asado/core';
import { PULSO_MS, REGLAS, TIEMPOS, pulsos, puntosDe } from './config.js';
import { MALDADES, MINIJUEGOS, elMinijuego, esUltimo, type EstadoPartida, type Fase, type Jugador, type JugadorId, type Maldad, type MinijuegoId } from './estado.js';
import { armar, pulsoDelMundo, puestos, sueloPara, termino } from './mundo.js';
import { crearRng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  aspecto?: Aspecto;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  /** El joystick, de -100 a 100 por eje. También es el aviso de que el celu sigue ahí. */
  | { t: 'palanca'; jugador: JugadorId; x: number; y: number }
  | { t: 'empujar'; jugador: JugadorId }
  | { t: 'maldad'; jugador: JugadorId; cual: Maldad }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien se va a mitad de partida: un bot sigue en su lugar. */
  | { t: 'abandona'; jugador: JugadorId }
  /** Alguien dejó la sala con la partida terminada. */
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

export type Efecto = { t: 'agendar'; enMs: number; compas?: true } | { t: 'publicar'; a?: 'tv' };
export type MotivoRechazo = 'fuera_de_fase' | 'jugador_desconocido' | 'pocos_jugadores' | 'sin_partida';
export type Resultado = { ok: true; estado: EstadoPartida; efectos: Efecto[] } | { ok: false; motivo: MotivoRechazo };

const rechazo = (motivo: MotivoRechazo): Resultado => ({ ok: false, motivo });
const quieto = (estado: EstadoPartida): Resultado => ({ ok: true, estado, efectos: [{ t: 'publicar' }] });

function pasarA(e: EstadoPartida, fase: Fase, enMs?: number): Resultado {
  e.fase = fase;
  e.paso += 1;
  return { ok: true, estado: e, efectos: enMs === undefined ? [{ t: 'publicar' }] : [{ t: 'agendar', enMs }, { t: 'publicar' }] };
}

export function reducir(e: EstadoPartida | null, c: Comando): Resultado {
  if (c.t === 'empezar') {
    if (c.jugadores.length < 2) return rechazo('pocos_jugadores');
    return practicar(partidaNueva(c.semilla, c.jugadores, 0, 0));
  }
  if (e === null) return rechazo('sin_partida');

  switch (c.t) {
    case 'vencio_fase':
      return vencio(e);
    case 'palanca':
    case 'empujar': {
      const j = e.jugadores.find((x) => x.id === c.jugador);
      if (j === undefined) return rechazo('jugador_desconocido');
      // No publica nada: se ve en el próximo pulso. Fuera del minijuego el dedo sigue apoyado, y no es un error.
      j.mando.ultimo = e.tick;
      if (c.t === 'empujar') j.mando.toque = e.tick + pulsos(REGLAS.empujon.espera);
      else Object.assign(j.mando, { x: c.x / 100, y: c.y / 100 });
      return { ok: true, estado: e, efectos: [] };
    }
    case 'maldad': {
      const m = e.maldad;
      if (e.fase !== 'maldad' || m === null || m.elegida !== null) return rechazo('fuera_de_fase');
      if (e.jugadores[m.de]!.id !== c.jugador || !m.opciones.includes(c.cual)) return rechazo('fuera_de_fase');
      return maldecir(e, c.cual);
    }
    case 'revancha': {
      if (e.fase !== 'final') return rechazo('fuera_de_fase');
      if (!e.jugadores.some((j) => j.id === c.jugador)) return rechazo('jugador_desconocido');
      if (c.jugadores.length < 2) return rechazo('pocos_jugadores');
      const primero = e.otraVez.length === 0;
      e.otraVez = [...new Set([...e.otraVez, c.jugador])];
      if ((c.forzar && e.sinEsperar) || estanTodos(e, c.jugadores)) return otraPartida(e, c.jugadores);
      return primero ? { ok: true, estado: e, efectos: [{ t: 'agendar', enMs: TIEMPOS.revanchaSinEsperar }, { t: 'publicar' }] } : quieto(e);
    }
    case 'abandona': {
      if (e.fase === 'final') return rechazo('fuera_de_fase');
      const j = e.jugadores.find((x) => x.id === c.jugador);
      if (j === undefined) return rechazo('jugador_desconocido');
      Object.assign(j, { bot: true, dormido: false });
      Object.assign(j.mando, { x: 0, y: 0, toque: 0 });
      // El que ya había salido del minijuego espera al que sigue.
      const m = e.maldad;
      return e.fase === 'maldad' && m?.elegida === null && e.jugadores[m.de] === j ? maldecir(e, m.opciones[0]!) : quieto(e);
    }
    case 'se_fue': {
      if (e.fase !== 'final') return rechazo('fuera_de_fase');
      e.idos.push(c.jugador);
      e.otraVez = e.otraVez.filter((id) => id !== c.jugador);
      return e.otraVez.length > 0 && c.jugadores.length >= 2 && estanTodos(e, c.jugadores) ? otraPartida(e, c.jugadores) : quieto(e);
    }
  }
}

function vencio(e: EstadoPartida): Resultado {
  switch (e.fase) {
    case 'practica':
      pulsoDelMundo(e);
      if (e.quedan > 0) return sigue(e);
      e.fase = 'listos';
      armar(e);
      return pasarA(e, 'listos', TIEMPOS.listos);
    case 'listos': {
      e.quedan = pulsos(elMinijuego(e) === 'manotazo' ? REGLAS.manotazo.dura : REGLAS.sumo.tope);
      return pasarA(e, 'jugando', PULSO_MS);
    }
    case 'jugando':
      pulsoDelMundo(e);
      if (!termino(e)) return sigue(e);
      repartirPuntos(e);
      return pasarA(e, 'fin', TIEMPOS.fin);
    case 'fin':
      return pasarA(e, 'tabla', TIEMPOS.tabla);
    case 'tabla':
      if (esUltimo(e)) return pasarA(e, 'final');
      return ofrecerMaldad(e);
    case 'maldad': {
      const m = e.maldad;
      if (m !== null && m.elegida === null) return maldecir(e, crearRng(`${e.semilla}:${e.paso}:maldad`).elegir(m.opciones));
      return otroMinijuego(e);
    }
    case 'final':
      e.sinEsperar = true;
      return quieto(e);
  }
}

const sigue = (e: EstadoPartida): Resultado => ({
  ok: true,
  estado: e,
  efectos: [{ t: 'agendar', enMs: PULSO_MS, compas: true }, e.cambio === 'todos' ? { t: 'publicar' } : { t: 'publicar', a: 'tv' }],
});

/* De un minijuego a otro ---------------------------------------------------- */

function practicar(e: EstadoPartida): Resultado {
  // El que estaba mirando la tabla tiene su rato para agarrar el celu.
  for (const j of e.jugadores) if (!j.dormido) j.mando.ultimo = e.tick;
  e.fase = 'practica';
  armar(e);
  e.quedan = pulsos(e.ronda === 0 ? REGLAS.primeraPractica : REGLAS.practica);
  return pasarA(e, 'practica', PULSO_MS);
}

function otroMinijuego(e: EstadoPartida): Resultado {
  e.ronda += 1;
  e.maldad = null;
  return practicar(e);
}

function repartirPuntos(e: EstadoPartida): void {
  let puesto = 1;
  for (const grupo of puestos(e)) {
    for (const i of grupo) {
      const j = e.jugadores[i]!;
      j.puesto = puesto;
      // Al que no estuvo no se le regala nada.
      j.enRonda = j.en === 'fuera' && !e.caidos.flat().includes(i) && j.guardados === 0 ? 0 : puntosDe(puesto) * (esUltimo(e) ? 2 : 1);
      j.puntos += j.enRonda;
    }
    puesto += grupo.length;
  }
  for (const j of e.jugadores) j.maldad = null;
}

/** El que va último le elige una al que va primero. Si empatan, el que peor salió recién; y del otro lado, el que mejor. */
function ofrecerMaldad(e: EstadoPartida): Resultado {
  const orden = e.jugadores.map((_, i) => i).sort((a, b) => {
    const [x, y] = [e.jugadores[a]!, e.jugadores[b]!];
    return y.puntos - x.puntos || x.puesto - y.puesto || a - b;
  });
  const para = orden[0]!;
  const de = orden.filter((i) => !e.jugadores[i]!.dormido).at(-1);
  if (de === undefined || e.jugadores[de]!.puntos === e.jugadores[para]!.puntos) return otroMinijuego(e);
  // Un bot con la palanca al revés no se acomoda: sería regalar el minijuego.
  const sirven = (Object.keys(MALDADES) as Maldad[]).filter((m) => m !== 'al_reves' || !e.jugadores[para]!.bot);
  e.maldad = { de, para, opciones: crearRng(`${e.semilla}:${e.paso}:opciones`).barajar(sirven).slice(0, 3), elegida: null };
  return pasarA(e, 'maldad', e.jugadores[de]!.bot ? TIEMPOS.bot : TIEMPOS.elegirMaldad);
}

function maldecir(e: EstadoPartida, cual: Maldad): Resultado {
  e.maldad!.elegida = cual;
  e.jugadores[e.maldad!.para]!.maldad = cual;
  return pasarA(e, 'maldad', TIEMPOS.verMaldad);
}

/* Empezar y volver a empezar ------------------------------------------------- */

/** Las personas que jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida) => e.jugadores.filter((j) => !j.bot && !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) => faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

const otraPartida = (e: EstadoPartida, mesa: Participante[]) => practicar(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso));

const jugadorNuevo = (p: Participante, aspecto: Aspecto): Jugador => ({
  id: p.id, nombre: p.nombre, bot: p.bot, aspecto,
  puntos: 0, enRonda: 0, puesto: 1,
  en: 'pista', dormido: false,
  x: 0, y: 0, vx: 0, vy: 0, a: 0,
  arranque: 0, recarga: 0, aturdido: 0, patina: 0, vuelve: 0,
  culpa: null, carga: [], guardados: 0, maldad: null,
  mando: { x: 0, y: 0, toque: 0, ultimo: 0 },
  mente: { x: 0, y: 0, repiensa: 0, empuja: 0 },
  aviso: null,
  stats: { empujones: 0, tirados: 0, solo: 0, papas: 0, chorizos: 0, palomazos: 0 },
});

function partidaNueva(semilla: string, mesa: Participante[], revancha: number, paso: number): EstadoPartida {
  const aspectos = repartir(mesa.map((p) => p.aspecto));
  return {
    semilla, revancha, fase: 'practica', paso,
    orden: crearRng(`${semilla}:${revancha}:orden`).barajar(Object.keys(MINIJUEGOS) as MinijuegoId[]),
    ronda: 0, tick: 0, van: 0, quedan: 0,
    jugadores: mesa.map((p, i) => jugadorNuevo(p, aspectos[i]!)),
    caidos: [], suelo: sueloPara('sumo', mesa.length), borde: null, lados: [], charcos: [],
    papas: [], mecha: 0, mechaEntera: 1, chorizos: [], proximoChorizo: 0, platos: [],
    maldad: null, sucesos: [], serie: 1, cambio: 'todos', otraVez: [], idos: [], sinEsperar: false,
  };
}
