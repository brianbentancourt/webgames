/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   armar → turno → disparo ─┬─→ turno (tocó: repite · agua: pasa)
 *                            └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { tiroBot } from './bots.js';
import { TIEMPOS } from './config.js';
import type { Celda, Equipo, EquipoId, EstadoPartida, Jugador, JugadorId } from './estado.js';
import { crearRng } from './rng.js';
import { CELDAS, hundido, sortearFlota } from './tablero.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'cambiar_equipo'; jugador: JugadorId }
  | { t: 'sortear'; jugador: JugadorId }
  | { t: 'zarpar'; jugador: JugadorId }
  | { t: 'mira'; jugador: JugadorId; celda: Celda }
  | { t: 'fuego'; jugador: JugadorId; celda: Celda }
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

export const otroEquipo = (e: EquipoId): EquipoId => (e === 0 ? 1 : 0);

export const tripulacion = (e: EstadoPartida, equipo: EquipoId) => e.jugadores.filter((j) => j.equipo === equipo);

const cambiar = (e: EstadoPartida, id: JugadorId, cambios: Partial<Jugador>): EstadoPartida => ({
  ...e,
  jugadores: e.jugadores.map((j) => (j.id === id ? { ...j, ...cambios } : j)),
});

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
    return avanzar(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.armar);
  }
  if (estado === null) return rechazo('sin_partida');

  switch (comando.t) {
    case 'vencio_fase':
      switch (estado.fase) {
        case 'armar':
          return abrirTurno(estado, estado.turno);
        case 'turno':
          return disparar(estado);
        case 'disparo':
          if (estado.ganador !== null) return avanzar({ ...estado, fase: 'final' });
          // El que acierta sigue tirando.
          return abrirTurno(estado, estado.ultimo?.resultado === 'agua' ? otroEquipo(estado.turno) : estado.turno);
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
      }
      break;
    case 'cambiar_equipo':
    case 'sortear':
    case 'zarpar':
    case 'mira':
    case 'fuego': {
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (comando.t === 'mira' || comando.t === 'fuego') return apuntar(estado, jugador, comando.celda, comando.t === 'fuego');
      if (estado.fase !== 'armar') return rechazo('fuera_de_fase');
      if (comando.t === 'cambiar_equipo') return cambiarEquipo(estado, jugador);
      if (comando.t === 'sortear') return sortear(estado, jugador.equipo);
      const siguiente = cambiar(estado, jugador.id, { listo: true });
      return siguiente.jugadores.every((j) => j.bot || j.listo)
        ? abrirTurno(siguiente, siguiente.turno)
        : quieto(siguiente);
    }
    case 'revancha': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
      const primero = estado.otraVez.length === 0;
      const siguiente = { ...estado, otraVez: [...new Set([...estado.otraVez, comando.jugador])] };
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
      return siguiente.otraVez.length > 0 && comando.jugadores.length >= 2 && estanTodos(siguiente, comando.jugadores)
        ? otraPartida(siguiente, comando.jugadores)
        : quieto(siguiente);
    }
  }
  return rechazo('fuera_de_fase');
}

/** Las personas que jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida) =>
  e.jugadores.filter((j) => !j.bot && !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) =>
  faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  avanzar(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso, e.jugadores), TIEMPOS.armar);

function flota(semilla: string, revancha: number, equipo: EquipoId, sorteos: number) {
  return sortearFlota(crearRng(`${semilla}:${revancha}:flota:${equipo}:${sorteos}`));
}

/** En la revancha cada uno se queda en su equipo; los nuevos van al que tenga menos. */
function repartirEquipos(mesa: Participante[], antes: readonly Jugador[]): Jugador[] {
  const cuenta: [number, number] = [0, 0];
  const fijos = new Map(antes.map((j) => [j.id, j.equipo]));
  for (const p of mesa) {
    const e = fijos.get(p.id);
    if (e !== undefined) cuenta[e] += 1;
  }
  const jugadores = mesa.map((p): Jugador => {
    let equipo = fijos.get(p.id);
    if (equipo === undefined) {
      equipo = cuenta[0] <= cuenta[1] ? 0 : 1;
      cuenta[equipo] += 1;
    }
    return { ...p, equipo, listo: false, mira: null, fuego: false };
  });
  // Si se fue medio equipo y quedó vacío, pasa el último del otro.
  for (const vacio of [0, 1] as const) {
    if (!jugadores.some((j) => j.equipo === vacio)) jugadores.at(-1)!.equipo = vacio;
  }
  return jugadores;
}

function partidaNueva(
  semilla: string,
  mesa: Participante[],
  revancha: number,
  paso: number,
  antes: readonly Jugador[] = [],
): EstadoPartida {
  const equipo = (id: EquipoId): Equipo => ({ barcos: flota(semilla, revancha, id, 0), tiros: [], sorteos: 0 });
  return {
    semilla,
    revancha,
    fase: 'armar',
    paso,
    turno: crearRng(`${semilla}:${revancha}:sale`).suerte(0.5) ? 0 : 1,
    jugadores: repartirEquipos(mesa, antes),
    equipos: [equipo(0), equipo(1)],
    ultimo: null,
    ganador: null,
    otraVez: [],
    idos: [],
    sinEsperar: false,
  };
}

/**
 * Un equipo nunca queda vacío: si sos el único del tuyo, cambiás lugares con un
 * bot de enfrente; si enfrente son todas personas, no se puede.
 */
function cambiarEquipo(e: EstadoPartida, j: Jugador): Resultado {
  const destino = otroEquipo(j.equipo);
  let siguiente = cambiar(e, j.id, { equipo: destino, listo: false });
  if (tripulacion(e, j.equipo).length === 1) {
    const bot = tripulacion(e, destino).find((x) => x.bot);
    if (bot === undefined) return rechazo('jugada_invalida');
    siguiente = cambiar(siguiente, bot.id, { equipo: j.equipo });
  }
  return quieto(siguiente);
}

function sortear(e: EstadoPartida, equipo: EquipoId): Resultado {
  const equipos: [Equipo, Equipo] = [...e.equipos];
  const sorteos = equipos[equipo].sorteos + 1;
  equipos[equipo] = { ...equipos[equipo], sorteos, barcos: flota(e.semilla, e.revancha, equipo, sorteos) };
  return quieto({ ...e, equipos });
}

function abrirTurno(e: EstadoPartida, turno: EquipoId): Resultado {
  const soloBots = tripulacion(e, turno).every((j) => j.bot);
  return avanzar(
    {
      ...e,
      fase: 'turno',
      turno,
      jugadores: e.jugadores.map((j) => ({ ...j, mira: null, fuego: false })),
    },
    soloBots ? TIEMPOS.turnoBot : TIEMPOS.turno,
  );
}

function apuntar(e: EstadoPartida, j: Jugador, celda: Celda, fuego: boolean): Resultado {
  if (e.fase !== 'turno') return rechazo('fuera_de_fase');
  if (j.equipo !== e.turno) return rechazo('jugada_invalida');
  if (!Number.isInteger(celda) || celda < 0 || celda >= CELDAS) return rechazo('jugada_invalida');
  if (e.equipos[e.turno].tiros.includes(celda)) return rechazo('jugada_invalida');
  const siguiente = cambiar(e, j.id, { mira: celda, fuego });
  // Cuando confirmaron todas las personas del equipo no hay por qué esperar.
  return tripulacion(siguiente, e.turno).every((x) => x.bot || x.fuego) ? disparar(siguiente) : quieto(siguiente);
}

/**
 * La casilla con más votos; los confirmados pesan más que una mira suelta, y el
 * empate se sortea. Si nadie marcó nada, decide el bot: el turno no se pierde.
 */
function disparar(e: EstadoPartida): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:tiro:${e.paso}`);
  const tirador = e.equipos[e.turno];
  const rival = e.equipos[otroEquipo(e.turno)];

  const votos = new Map<Celda, number>();
  for (const j of tripulacion(e, e.turno)) {
    if (j.mira !== null) votos.set(j.mira, (votos.get(j.mira) ?? 0) + (j.fuego ? 100 : 1));
  }
  const max = Math.max(0, ...votos.values());
  const celda =
    max > 0 ? rng.elegir([...votos].filter(([, v]) => v === max).map(([c]) => c)) : tiroBot(rival.barcos, tirador.tiros, rng);

  const tiros = [...tirador.tiros, celda];
  const barco = rival.barcos.find((b) => b.includes(celda));
  const resultado = barco === undefined ? 'agua' : hundido(barco, tiros) ? 'hundido' : 'tocado';
  const equipos: [Equipo, Equipo] = [...e.equipos];
  equipos[e.turno] = { ...tirador, tiros };

  return avanzar(
    {
      ...e,
      fase: 'disparo',
      equipos,
      ultimo: { equipo: e.turno, celda, resultado },
      ganador: rival.barcos.every((b) => hundido(b, tiros)) ? e.turno : null,
    },
    TIEMPOS.disparo,
  );
}
