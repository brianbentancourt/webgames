/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → ver → dibujar (× turnos) → votar ─┬─→ adivinar → revelar ─┬─→ ver (otra ronda)
 *                                             └─→ revelar             └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { LIMITES, REGLAS, TIEMPOS } from './config.js';
import type { Desenlace, EstadoPartida, Jugador, JugadorId, Punto } from './estado.js';
import { CATEGORIAS } from './palabras.js';
import { crearRng, type Rng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'visto'; jugador: JugadorId }
  | { t: 'trazo'; jugador: JugadorId; puntos: Punto[] }
  | { t: 'votar'; jugador: JugadorId; a: JugadorId }
  | { t: 'adivinar'; jugador: JugadorId; palabra: string }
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

export const vueltas = (e: EstadoPartida) => (e.orden.length <= REGLAS.maxParaDosVueltas ? 2 : 1);

export const turnos = (e: EstadoPartida) => e.orden.length * vueltas(e);

/** A quién le toca dibujar, o `null` fuera de `dibujar`. */
export const dibuja = (e: EstadoPartida): JugadorId | null =>
  e.fase === 'dibujar' ? e.orden[e.turno % e.orden.length]! : null;

const trazoValido = (puntos: readonly Punto[]) => {
  const { minPuntos, maxPuntos, lado } = REGLAS.trazo;
  const enRango = (n: number) => Number.isInteger(n) && n >= 0 && n <= lado;
  return (
    puntos.length >= minPuntos &&
    puntos.length <= maxPuntos &&
    puntos.every((p) => p.length === 2 && enRango(p[0]) && enRango(p[1]))
  );
};

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < LIMITES.jugadoresMin) return rechazo('pocos_jugadores');
    return avanzar(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.intro);
  }
  if (estado === null) return rechazo('sin_partida');
  const esta = (id: JugadorId) => estado.jugadores.some((j) => j.id === id);

  switch (comando.t) {
    case 'vencio_fase':
      switch (estado.fase) {
        case 'intro':
          return nuevaRonda(estado);
        case 'ver':
          return empezarADibujar(estado);
        case 'dibujar':
          return siguienteTurno(estado);
        case 'votar':
          return contarVotos(estado);
        case 'adivinar':
          return puntuar(estado, 'atrapado');
        case 'revelar':
          return estado.ronda >= REGLAS.rondas ? avanzar({ ...estado, fase: 'final' }) : nuevaRonda(estado);
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
      }
      break;
    case 'visto': {
      if (estado.fase !== 'ver') return rechazo('fuera_de_fase');
      if (!esta(comando.jugador)) return rechazo('jugador_desconocido');
      const siguiente = { ...estado, vistos: [...new Set([...estado.vistos, comando.jugador])] };
      return siguiente.vistos.length === estado.jugadores.length ? empezarADibujar(siguiente) : quieto(siguiente);
    }
    case 'trazo': {
      if (estado.fase !== 'dibujar') return rechazo('fuera_de_fase');
      if (dibuja(estado) !== comando.jugador || !trazoValido(comando.puntos)) return rechazo('jugada_invalida');
      return siguienteTurno({
        ...estado,
        trazos: [...estado.trazos, { jugador: comando.jugador, puntos: comando.puntos }],
      });
    }
    case 'votar': {
      if (estado.fase !== 'votar') return rechazo('fuera_de_fase');
      if (!esta(comando.jugador)) return rechazo('jugador_desconocido');
      if (!esta(comando.a) || comando.a === comando.jugador) return rechazo('jugada_invalida');
      const siguiente = { ...estado, votos: { ...estado.votos, [comando.jugador]: comando.a } };
      return Object.keys(siguiente.votos).length === estado.jugadores.length
        ? contarVotos(siguiente)
        : quieto(siguiente);
    }
    case 'adivinar': {
      if (estado.fase !== 'adivinar') return rechazo('fuera_de_fase');
      if (comando.jugador !== estado.colado || !estado.opciones.includes(comando.palabra)) {
        return rechazo('jugada_invalida');
      }
      return puntuar(
        { ...estado, elegida: comando.palabra },
        comando.palabra === estado.palabra ? 'adivina' : 'atrapado',
      );
    }
    case 'revancha': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      if (!esta(comando.jugador)) return rechazo('jugador_desconocido');
      if (comando.jugadores.length < LIMITES.jugadoresMin) return rechazo('pocos_jugadores');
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
      // Si solo faltaba el que se fue, arranca.
      return siguiente.otraVez.length > 0 &&
        comando.jugadores.length >= LIMITES.jugadoresMin &&
        estanTodos(siguiente, comando.jugadores)
        ? otraPartida(siguiente, comando.jugadores)
        : quieto(siguiente);
    }
  }
  return rechazo('fuera_de_fase');
}

/** Los que jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida) =>
  e.jugadores.filter((j) => !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) =>
  faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

/** La revancha va derecho a la palabra: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  nuevaRonda(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso));

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    ronda: 0,
    jugadores: participantes.map((p) => ({ id: p.id, nombre: p.nombre, total: 0, vecesColado: 0 })),
    categoria: '',
    palabra: '',
    colado: '',
    orden: [],
    turno: 0,
    trazos: [],
    vistos: [],
    votos: {},
    opciones: [],
    elegida: null,
    desenlace: null,
    categoriasUsadas: [],
    otraVez: [],
    idos: [],
    sinEsperar: false,
  };
}

/** Haber sido colado baja la chance, pero nunca la deja en cero: no se deduce por descarte. */
function sortearColado(jugadores: Jugador[], rng: Rng): JugadorId {
  const pesos = jugadores.map((j) => 1 / (1 + j.vecesColado) ** 2);
  let resto = rng.siguiente() * pesos.reduce((a, b) => a + b, 0);
  const i = pesos.findIndex((p) => (resto -= p) < 0);
  return jugadores[i < 0 ? jugadores.length - 1 : i]!.id;
}

function nuevaRonda(estado: EstadoPartida): Resultado {
  const ronda = estado.ronda + 1;
  const rng = crearRng(`${estado.semilla}:${estado.revancha}:ronda:${ronda}`);
  // Hay más categorías que rondas, así que no se repite ninguna (ni, por lo tanto, palabra).
  const libres = Object.keys(CATEGORIAS).filter((c) => !estado.categoriasUsadas.includes(c));
  const categoria = rng.elegir(libres);
  const colado = sortearColado(estado.jugadores, rng);
  return avanzar(
    {
      ...estado,
      fase: 'ver',
      ronda,
      categoria,
      categoriasUsadas: [...estado.categoriasUsadas, categoria],
      palabra: rng.elegir(CATEGORIAS[categoria]!),
      colado,
      jugadores: estado.jugadores.map((j) => (j.id === colado ? { ...j, vecesColado: j.vecesColado + 1 } : j)),
      orden: rng.barajar(estado.jugadores.map((j) => j.id)),
      turno: 0,
      trazos: [],
      vistos: [],
      votos: {},
      opciones: [],
      elegida: null,
      desenlace: null,
    },
    TIEMPOS.ver,
  );
}

const empezarADibujar = (e: EstadoPartida) => avanzar({ ...e, fase: 'dibujar' }, TIEMPOS.dibujar);

function siguienteTurno(e: EstadoPartida): Resultado {
  const turno = e.turno + 1;
  return turno < turnos(e)
    ? avanzar({ ...e, turno }, TIEMPOS.dibujar)
    : avanzar({ ...e, fase: 'votar' }, TIEMPOS.votar);
}

/** Cuántos votos juntó cada uno. */
export const conteo = (e: EstadoPartida) => {
  const votos = new Map<JugadorId, number>();
  for (const a of Object.values(e.votos)) votos.set(a, (votos.get(a) ?? 0) + 1);
  return votos;
};

/** Al colado se lo agarra solo si tiene más votos que cualquier otro. */
function contarVotos(e: EstadoPartida): Resultado {
  const votos = conteo(e);
  const delColado = votos.get(e.colado) ?? 0;
  const atrapado = delColado > 0 && [...votos].every(([id, n]) => id === e.colado || n < delColado);
  if (!atrapado) return puntuar(e, 'zafa');

  const rng = crearRng(`${e.semilla}:${e.revancha}:opciones:${e.ronda}`);
  const otras = rng.barajar(CATEGORIAS[e.categoria]!.filter((p) => p !== e.palabra)).slice(0, REGLAS.opciones - 1);
  return avanzar({ ...e, fase: 'adivinar', opciones: rng.barajar([e.palabra, ...otras]) }, TIEMPOS.adivinar);
}

function puntuar(e: EstadoPartida, que: Desenlace['que']): Resultado {
  const p = REGLAS.puntos;
  const suma = (id: JugadorId) => {
    if (id === e.colado) return que === 'zafa' ? p.zafa : que === 'adivina' ? p.adivina : 0;
    if (que === 'zafa') return 0;
    const loVoto = e.votos[id] === e.colado;
    if (que === 'adivina') return loVoto ? p.votoConAdivinanza : 0;
    return loVoto ? p.votoSinAdivinanza : p.restoSinAdivinanza;
  };
  const sumas = Object.fromEntries(e.jugadores.map((j) => [j.id, suma(j.id)]));
  return avanzar(
    {
      ...e,
      fase: 'revelar',
      desenlace: { que, sumas },
      jugadores: e.jugadores.map((j) => ({ ...j, total: j.total + sumas[j.id]! })),
    },
    TIEMPOS.revelar,
  );
}
