/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → repartir ─┬─→ apuntar → repartir
 *                     ├─→ elegir  → repartir
 *                     └─→ resumen ─┬─→ repartir (otra ronda)
 *                                  └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { apuntaBot, pideBot } from './bots.js';
import { mazoCompleto, type Carta } from './cartas.js';
import { REGLAS, TIEMPOS } from './config.js';
import type { EstadoPartida, Evento, Jugador, JugadorId, Pendiente } from './estado.js';
import { numeros, puntosDe } from './puntos.js';
import { crearRng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'pedir'; jugador: JugadorId; otra: boolean }
  | { t: 'apuntar'; jugador: JugadorId; a: JugadorId }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien dejó la sala con la partida terminada. */
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

export type Efecto = { t: 'agendar'; enMs: number } | { t: 'publicar' };

export type MotivoRechazo =
  | 'fuera_de_fase'
  | 'jugador_desconocido'
  | 'jugada_invalida'
  | 'pocos_jugadores'
  | 'sin_partida';

export type Resultado =
  | { ok: true; estado: EstadoPartida; efectos: Efecto[] }
  | { ok: false; motivo: MotivoRechazo };

const rechazo = (motivo: MotivoRechazo): Resultado => ({ ok: false, motivo });

const avanzar = (estado: EstadoPartida, enMs?: number): Resultado => ({
  ok: true,
  estado: { ...estado, paso: estado.paso + 1 },
  efectos: enMs === undefined ? [{ t: 'publicar' }] : [{ t: 'agendar', enMs }, { t: 'publicar' }],
});

const quieto = (estado: EstadoPartida): Resultado => ({ ok: true, estado, efectos: [{ t: 'publicar' }] });

/** Copia para modificar sin tocar el estado que entró. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  mazo: [...e.mazo],
  descarte: [...e.descarte],
  jugadores: e.jugadores.map((j) => ({ ...j, mano: [...j.mano], stats: { ...j.stats } })),
  pendientes: e.pendientes.map((p) => ({ ...p })),
  eventos: [],
});

export const activos = (e: EstadoPartida) => e.jugadores.filter((j) => j.situacion === 'jugando');

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
    return avanzar(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.intro);
  }
  if (estado === null) return rechazo('sin_partida');

  switch (comando.t) {
    case 'vencio_fase':
      switch (estado.fase) {
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
        case 'intro':
          return nuevaRonda(estado);
        case 'repartir':
          return seguir(copiar(estado));
        case 'apuntar':
          return aplicarApuntes(copiar(estado));
        case 'elegir':
          return repartirPedidos(copiar(estado));
        case 'resumen':
          return estado.ronda >= REGLAS.rondasMax || estado.jugadores.some((j) => j.total >= REGLAS.meta)
            ? avanzar({ ...estado, fase: 'final', eventos: [] })
            : nuevaRonda(estado);
        default:
          return rechazo('fuera_de_fase');
      }
    case 'pedir': {
      if (estado.fase !== 'elegir') return rechazo('fuera_de_fase');
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (jugador.situacion !== 'jugando') return rechazo('jugada_invalida');
      const siguiente = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === jugador.id ? { ...j, pide: comando.otra } : j)),
      };
      // Cuando ya eligieron todas las personas no hay por qué esperar.
      return activos(siguiente).every((j) => j.bot || j.pide !== null)
        ? repartirPedidos(copiar(siguiente))
        : quieto(siguiente);
    }
    case 'apuntar': {
      if (estado.fase !== 'apuntar') return rechazo('fuera_de_fase');
      const i = estado.pendientes.findIndex((p) => p.de === comando.jugador && p.a === null);
      if (i < 0 || !activos(estado).some((j) => j.id === comando.a)) return rechazo('jugada_invalida');
      const siguiente = {
        ...estado,
        pendientes: estado.pendientes.map((p, k) => (k === i ? { ...p, a: comando.a } : p)),
      };
      return siguiente.pendientes.every((p) => p.a !== null)
        ? aplicarApuntes(copiar(siguiente))
        : quieto(siguiente);
    }
    case 'revancha': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
      const primero = estado.otraVez.length === 0;
      const siguiente = {
        ...estado,
        otraVez: [...new Set([...estado.otraVez, comando.jugador])],
      };
      if ((comando.forzar && estado.sinEsperar) || estanTodos(siguiente, comando.jugadores)) {
        return otraPartida(siguiente, comando.jugadores);
      }
      return primero
        ? { ok: true, estado: siguiente, efectos: [{ t: 'agendar', enMs: TIEMPOS.revanchaSinEsperar }, { t: 'publicar' }] }
        : quieto(siguiente);
    }
    case 'se_fue': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      const siguiente = {
        ...estado,
        idos: [...estado.idos, comando.jugador],
        otraVez: estado.otraVez.filter((id) => id !== comando.jugador),
      };
      // Si solo faltaba el que se fue, arranca.
      return siguiente.otraVez.length > 0 && comando.jugadores.length >= 2 && estanTodos(siguiente, comando.jugadores)
        ? otraPartida(siguiente, comando.jugadores)
        : quieto(siguiente);
    }
  }
}

/** Las personas que jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida) =>
  e.jugadores.filter((j) => !j.bot && !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) =>
  faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

/** La revancha va derecho a repartir: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  nuevaRonda(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso));

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    ronda: 0,
    mazo: crearRng(`${semilla}:${revancha}:mazo`).barajar(mazoCompleto()),
    descarte: [],
    pendientes: [],
    eventos: [],
    otraVez: [],
    idos: [],
    sinEsperar: false,
    jugadores: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      total: 0,
      mano: [],
      situacion: 'jugando',
      golpe: null,
      pide: null,
      stats: { quemadas: 0, completas: 0, maldades: 0 },
    })),
  };
}

/** Saca la de arriba; si no queda, baraja el descarte. */
function sacar(e: EstadoPartida): Carta | undefined {
  if (e.mazo.length === 0) {
    e.mazo = crearRng(`${e.semilla}:${e.revancha}:mezcla:${e.ronda}:${e.paso}`).barajar(e.descarte);
    e.descarte = [];
  }
  return e.mazo.pop();
}

/** Le da una carta a alguien y aplica lo que hace. Muta `e`, que es una copia. */
export function robar(e: EstadoPartida, j: Jugador): void {
  const carta = sacar(e);
  if (carta === undefined) return;
  e.eventos.push({ t: 'carta', jugador: j.id, carta });

  switch (carta.tipo) {
    case 'numero': {
      if (numeros(j.mano).includes(carta.n)) {
        const trebol = j.mano.findIndex((c) => c.tipo === 'trebol');
        if (trebol >= 0) {
          e.descarte.push(...j.mano.splice(trebol, 1), carta);
          e.eventos.push({ t: 'salvado', jugador: j.id });
          return;
        }
        j.mano.push(carta);
        j.situacion = 'quemado';
        j.stats.quemadas += 1;
        e.eventos.push({ t: 'quemado', jugador: j.id });
        return;
      }
      j.mano.push(carta);
      if (numeros(j.mano).length >= REGLAS.distintos) {
        j.situacion = 'plantado';
        j.stats.completas += 1;
        e.eventos.push({ t: 'completo', jugador: j.id });
      }
      return;
    }
    case 'hielo':
    case 'remolino':
      e.descarte.push(carta);
      e.pendientes.push({ de: j.id, tipo: carta.tipo, a: null });
      return;
    case 'trebol':
      // Un solo trébol por cabeza: el segundo se descarta.
      (j.mano.some((c) => c.tipo === 'trebol') ? e.descarte : j.mano).push(carta);
      return;
    default:
      j.mano.push(carta);
  }
}

const duracionReparto = (e: EstadoPartida) => TIEMPOS.repartir + e.eventos.length * TIEMPOS.porEvento;

const repartido = (e: EstadoPartida): Resultado => avanzar({ ...e, fase: 'repartir' }, duracionReparto(e));

function nuevaRonda(estado: EstadoPartida): Resultado {
  const e = copiar(estado);
  e.ronda += 1;
  e.pendientes = [];
  for (const j of e.jugadores) {
    e.descarte.push(...j.mano);
    j.mano = [];
    j.situacion = 'jugando';
    j.golpe = null;
    j.pide = null;
  }
  // La primera va de regalo: con la mano vacía no hay nada que decidir.
  for (const j of e.jugadores) robar(e, j);
  return repartido(e);
}

/** Terminó un reparto: ¿hay que apuntar, pedir de nuevo o contar? */
function seguir(e: EstadoPartida): Resultado {
  const enJuego = activos(e);
  if (enJuego.length === 0) {
    e.pendientes = [];
    for (const j of e.jugadores) if (j.situacion === 'plantado') j.total += puntosDe(j.mano);
    return avanzar({ ...e, fase: 'resumen' }, TIEMPOS.resumen);
  }

  if (e.pendientes.length > 0) {
    const rng = crearRng(`${e.semilla}:${e.revancha}:apunta:${e.paso}`);
    for (const p of e.pendientes) {
      const autor = e.jugadores.find((j) => j.id === p.de)!;
      if (enJuego.length === 1) p.a = enJuego[0]!.id;
      else if (autor.bot) p.a = apuntaBot(e, p, rng);
    }
    if (e.pendientes.every((p) => p.a !== null)) return aplicarApuntes(e);
    return avanzar({ ...e, fase: 'apuntar' }, TIEMPOS.apuntar);
  }

  for (const j of e.jugadores) j.pide = null;
  const esperan = enJuego.some((j) => !j.bot);
  return avanzar({ ...e, fase: 'elegir' }, esperan ? TIEMPOS.elegir : TIEMPOS.soloBots);
}

/** Primero los hielos, después los remolinos. */
function aplicarApuntes(e: EstadoPartida): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:tarde:${e.paso}`);
  // El que no eligió a tiempo tira al azar entre los que siguen.
  const lista = e.pendientes
    .map((p): Pendiente => ({ ...p, a: p.a ?? rng.elegir(activos(e)).id }))
    .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'hielo' ? -1 : 1));
  e.pendientes = [];

  for (const p of lista) {
    const victima = e.jugadores.find((j) => j.id === p.a)!;
    if (victima.situacion !== 'jugando') continue;
    if (p.de !== victima.id) e.jugadores.find((j) => j.id === p.de)!.stats.maldades += 1;
    const evento: Evento = { t: p.tipo, jugador: victima.id, de: p.de };
    e.eventos.push(evento);
    victima.golpe = { tipo: p.tipo, de: p.de };
    if (p.tipo === 'hielo') victima.situacion = 'plantado';
    else for (let k = 0; k < REGLAS.remolino && victima.situacion === 'jugando'; k++) robar(e, victima);
  }
  return repartido(e);
}

/** Los que se plantan guardan; a los que piden les cae una carta. */
function repartirPedidos(e: EstadoPartida): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:bots:${e.paso}`);
  // Los bots deciden todos antes de ver ninguna carta, igual que las personas.
  const enJuego = activos(e);
  const piden = new Map(enJuego.map((j) => [j.id, j.bot ? pideBot(e, j, rng) : (j.pide ?? false)]));

  for (const j of enJuego) {
    if (piden.get(j.id)) continue;
    j.situacion = 'plantado';
    e.eventos.push({ t: 'planta', jugador: j.id });
  }
  for (const j of enJuego) {
    if (piden.get(j.id)) robar(e, j);
  }
  for (const j of e.jugadores) j.pide = null;
  return repartido(e);
}
