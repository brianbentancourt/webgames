/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → mano → elegir → mostrar → subir ⟲ ─┬─→ elegir (otro turno)
 *                              ↓ ↑             └─→ tabla ─┬─→ mano
 *                             bajar                       └─→ final
 *
 * En `subir` cada paso es uno solo de la parada. En `bajar` se espera al que sacó un
 * número más bajo que todos: tiene que elegir qué bondi vacía.
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { elegirCarta } from './bots.js';
import { REGLAS, TIEMPOS } from './config.js';
import type { EstadoPartida, Jugador, JugadorId } from './estado.js';
import { destino, masLiviano, mazoPara, sumar, tipoDe, ultimo } from './pasajeros.js';
import { crearRng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  /**
   * A quién mando a la parada. Sin `firme` todavía lo estoy pensando, pero si se acaba
   * el tiempo va ese. Se puede cambiar hasta que se muestran.
   */
  | { t: 'pasajero'; jugador: JugadorId; carta: number; firme: boolean }
  /** Con el número más bajo de todos: qué bondi se vacía. */
  | { t: 'vaciar'; jugador: JugadorId; bondi: number }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien se va a mitad de partida: un bot sigue en su lugar. */
  | { t: 'abandona'; jugador: JugadorId }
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

/** Copia para modificar sin tocar el estado que entró. Los bondis nunca se mutan. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  bondis: [...e.bondis],
  jugadores: e.jugadores.map((j) => ({ ...j, stats: { ...j.stats } })),
});

const azar = (e: EstadoPartida, para: string) => crearRng(`${e.semilla}:${e.revancha}:${para}:${e.paso}`);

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
          return repartir(copiar(estado), 1);
        case 'mano':
          return abrirTurno(copiar(estado), 1);
        case 'elegir':
          return mostrar(copiar(estado));
        case 'mostrar':
        case 'subir':
          return sigue(copiar(estado));
        case 'bajar':
          return subir(copiar(estado), masLiviano(estado.bondis));
        case 'tabla':
          return estado.mano >= REGLAS.vale.length
            ? avanzar({ ...estado, fase: 'final' })
            : repartir(copiar(estado), estado.mano + 1);
        default:
          return rechazo('fuera_de_fase');
      }
    case 'pasajero': {
      if (estado.fase !== 'elegir') return rechazo('fuera_de_fase');
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (!jugador.cartas.includes(comando.carta)) return rechazo('jugada_invalida');
      const siguiente = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === jugador.id ? { ...j, elegida: comando.carta, firme: comando.firme, dormido: 0 } : j)),
      };
      // Cuando ya eligieron todas las personas no hay por qué esperar.
      return siguiente.jugadores.every(yaEligio)
        ? { ok: true, estado: siguiente, efectos: [{ t: 'agendar', enMs: TIEMPOS.gracia }, { t: 'publicar' }] }
        : quieto(siguiente);
    }
    case 'vaciar': {
      if (estado.fase !== 'bajar') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      if (elige(estado)?.id !== comando.jugador || estado.bondis[comando.bondi] === undefined) {
        return rechazo('jugada_invalida');
      }
      const e = copiar(estado);
      elige(e)!.dormido = 0;
      return subir(e, comando.bondi);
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
    case 'abandona': {
      if (estado.fase === 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const e = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, bot: true } : j)),
      };
      // Que nadie se quede esperando lo que ya no va a elegir.
      const enMs =
        elige(e)?.id === comando.jugador
          ? TIEMPOS.bajarBot
          : e.fase === 'elegir' && e.jugadores.every(yaEligio)
            ? TIEMPOS.gracia
            : null;
      return enMs === null ? quieto(e) : { ok: true, estado: e, efectos: [{ t: 'agendar', enMs }, { t: 'publicar' }] };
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

/** Dejó el celu: el juego elige por él y nadie lo espera. Con tocar algo, vuelve. */
export const estaDormido = (j: Jugador): boolean => !j.bot && j.dormido >= REGLAS.dormidoTras;

/** En este turno no hay que esperarlo más. */
export const yaEligio = (j: Jugador): boolean => j.bot || j.firme || estaDormido(j);

/** La revancha va derecho a repartir: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  repartir(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso), 1);

/** El que tiene que decidir qué bondi vacía, o `null` si no hay que esperar a nadie. */
export const elige = (e: EstadoPartida): Jugador | null =>
  e.fase === 'bajar' ? (e.jugadores[e.parada[e.subidos]!.asiento] ?? null) : null;

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    mano: 1,
    turno: 1,
    bondis: [],
    parada: [],
    subidos: 0,
    movida: null,
    otraVez: [],
    idos: [],
    sinEsperar: false,
    jugadores: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      quejas: 0,
      enMano: 0,
      cartas: [],
      elegida: null,
      firme: false,
      dormido: 0,
      stats: { lios: 0, peor: 0, capicuas: 0, justos: 0 },
    })),
  };
}

/** Cuánto vale cada queja en esta mano. */
export const valeEn = (mano: number): number => REGLAS.vale[mano - 1] ?? 1;

const deMenorAMayor = (a: number, b: number) => a - b;

function repartir(e: EstadoPartida, mano: number): Resultado {
  const mazo = azar(e, 'mazo').barajar(mazoPara(e.jugadores.length));
  for (const j of e.jugadores) {
    j.cartas = mazo.splice(0, REGLAS.cartas).sort(deMenorAMayor);
    j.enMano = 0;
    j.elegida = null;
    j.firme = false;
  }
  const primeros = mazo.splice(0, REGLAS.bondis).sort(deMenorAMayor);
  return avanzar(
    { ...e, fase: 'mano', mano, turno: 1, bondis: primeros.map((n) => [n]), parada: [], subidos: 0, movida: null },
    TIEMPOS.mano,
  );
}

function abrirTurno(e: EstadoPartida, turno: number): Resultado {
  for (const j of e.jugadores) {
    j.elegida = null;
    j.firme = false;
  }
  // El último pasajero no se elige: es el que queda.
  const enMs = turno === REGLAS.cartas ? TIEMPOS.gracia : turno === 1 && e.mano === 1 ? TIEMPOS.primero : TIEMPOS.elegir;
  return avanzar({ ...e, fase: 'elegir', turno, parada: [], subidos: 0, movida: null }, enMs);
}

/** Se cierra el turno: el que no eligió manda al que mandaría un bot. */
function mostrar(e: EstadoPartida): Resultado {
  const rng = azar(e, 'elegir');
  // El último pasajero sale solo: no tocar nada ahí no dice nada.
  if (e.turno < REGLAS.cartas) for (const j of e.jugadores) j.dormido = j.elegida === null ? j.dormido + 1 : 0;
  e.parada = e.jugadores
    .map((j, asiento) => {
      const carta = j.elegida ?? elegirCarta(e, j, rng);
      j.elegida = carta;
      return { asiento, carta };
    })
    .sort((a, b) => a.carta - b.carta);
  for (const j of e.jugadores) j.cartas = j.cartas.filter((c) => c !== j.elegida);
  return avanzar(
    { ...e, fase: 'mostrar', subidos: 0, movida: null },
    TIEMPOS.mostrar + TIEMPOS.mostrarCadaUno * e.jugadores.length,
  );
}

/** Le toca al próximo de la parada, o se termina el turno. */
function sigue(e: EstadoPartida): Resultado {
  const proximo = e.parada[e.subidos];
  if (proximo === undefined) {
    return e.turno < REGLAS.cartas
      ? abrirTurno(e, e.turno + 1)
      : avanzar({ ...e, fase: 'tabla', movida: null }, e.mano >= REGLAS.vale.length ? TIEMPOS.ultima : TIEMPOS.tabla);
  }
  const bondi = destino(e.bondis, proximo.carta);
  if (bondi !== null) return subir(e, bondi);
  const j = e.jugadores[proximo.asiento]!;
  return avanzar({ ...e, fase: 'bajar', movida: null }, j.bot || estaDormido(j) ? TIEMPOS.bajarBot : TIEMPOS.bajar);
}

/** Sube el próximo de la parada. Si no entra, o si vino a vaciar, se lleva las quejas de los que bajan. */
function subir(e: EstadoPartida, bondi: number): Resultado {
  const { asiento, carta } = e.parada[e.subidos]!;
  const jugador = e.jugadores[asiento]!;
  const fila = e.bondis[bondi]!;
  const motivo = carta < ultimo(fila) ? 'bajo' : fila.length >= REGLAS.asientos ? 'lleno' : null;
  const bajan = motivo === null ? [] : [...fila];
  const quejas = sumar(bajan) * valeEn(e.mano);

  e.bondis[bondi] = motivo === null ? [...fila, carta] : [carta];
  jugador.quejas += quejas;
  jugador.enMano += quejas;
  if (motivo === null) {
    if (carta === ultimo(fila) + 1) jugador.stats.justos += 1;
  } else {
    jugador.stats.lios += 1;
    jugador.stats.peor = Math.max(jugador.stats.peor, quejas);
    jugador.stats.capicuas += bajan.filter((n) => tipoDe(n) === 'capicua').length;
  }

  const tranquilo = Math.max(TIEMPOS.subirMinimo, TIEMPOS.subir - e.jugadores.length * 55);
  return avanzar(
    { ...e, fase: 'subir', subidos: e.subidos + 1, movida: { asiento, carta, bondi, bajan, motivo, quejas } },
    motivo === null ? tranquilo : TIEMPOS.lio,
  );
}
