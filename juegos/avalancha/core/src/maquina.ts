/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → jugando → resumen ─┬─→ jugando (otra ronda)
 *                              └─→ final
 *
 * Los dos mueven cuando quieren. El único reloj es un pulso por segundo mientras
 * se juega: un movimiento nunca vuelve a agendar, o el reloj no avanzaría.
 */

import { mueveBot } from './bots.js';
import { REGLAS, TIEMPOS, rocasPorFusion } from './config.js';
import type { EstadoPartida, Jugador, JugadorId, Motivo } from './estado.js';
import { crearRng } from './rng.js';
import { ROCA, deslizar, libres, mayor, trabado, vacio, type Direccion } from './tablero.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'mover'; jugador: JugadorId; dir: Direccion }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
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

/** Copia para modificar sin tocar el estado que entró. Las fichas no se mutan. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  jugadores: e.jugadores.map((j) => ({ ...j, celdas: [...j.celdas], stats: { ...j.stats } })),
});

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
    return avanzar(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.intro);
  }
  if (estado === null) return rechazo('sin_partida');

  switch (comando.t) {
    case 'vencio_fase':
      switch (estado.fase) {
        case 'intro':
          return nuevaRonda(estado);
        case 'jugando':
          return pulso(copiar(estado));
        case 'resumen':
          return terminada(estado) ? avanzar({ ...estado, fase: 'final' }) : nuevaRonda(estado);
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
      }
      return rechazo('fuera_de_fase');
    case 'mover': {
      if (estado.fase !== 'jugando') return rechazo('fuera_de_fase');
      const e = copiar(estado);
      const jugador = e.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (!mover(e, jugador, comando.dir)) return rechazo('jugada_invalida');
      const cierre = decidido(e);
      return cierre ? cerrarRonda(e, cierre.ganador, cierre.motivo) : quieto(e);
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
}

export const faltanVotar = (e: EstadoPartida) =>
  e.jugadores.filter((j) => !j.bot && !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) =>
  faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  nuevaRonda(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso));

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    ronda: 0,
    quedan: REGLAS.segundosRonda,
    cierre: null,
    proximaFicha: 1,
    otraVez: [],
    idos: [],
    sinEsperar: false,
    jugadores: participantes.slice(0, 2).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      celdas: vacio(),
      puntos: 0,
      rondas: 0,
      nacidas: 0,
      enEspera: 0,
      movidas: 0,
      golpes: 0,
      stats: { rocasTiradas: 0, rocasRotas: 0, mayor: 0 },
    })),
  };
}

function nuevaRonda(estado: EstadoPartida): Resultado {
  const e = copiar(estado);
  e.fase = 'jugando';
  e.ronda += 1;
  e.quedan = REGLAS.segundosRonda;
  e.cierre = null;
  for (const j of e.jugadores) {
    j.celdas = vacio();
    j.nacidas = 0;
    j.enEspera = 0;
    nacer(e, j);
    nacer(e, j);
  }
  return avanzar(e, TIEMPOS.pulso);
}

/**
 * La bola nueva. La enésima de la ronda es la misma para los dos: mismo nivel y
 * mismo sorteo de lugar. Muta `e`, que es una copia.
 */
function nacer(e: EstadoPartida, j: Jugador): void {
  const huecos = libres(j.celdas);
  if (huecos.length === 0) return;
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:ficha:${j.nacidas}`);
  const nivel = rng.suerte(REGLAS.probNivel2) ? 2 : 1;
  j.celdas[rng.elegir(huecos)] = { id: e.proximaFicha++, nivel };
  j.nacidas += 1;
}

/** Deja caer las rocas que esperan, hasta donde haya lugar y sin pasar el tope. */
function caerRocas(e: EstadoPartida, j: Jugador): void {
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:rocas:${e.proximaFicha}`);
  let cayo = false;
  while (j.enEspera > 0) {
    const huecos = libres(j.celdas);
    if (huecos.length === 0 || j.celdas.filter((f) => f?.nivel === ROCA).length >= REGLAS.rocasMax) break;
    j.celdas[rng.elegir(huecos)] = { id: e.proximaFicha++, nivel: ROCA };
    j.enEspera -= 1;
    cayo = true;
  }
  if (cayo) j.golpes += 1;
}

/** Un movimiento entero: deslizar, puntuar, bola nueva y avalancha al rival. */
function mover(e: EstadoPartida, j: Jugador, dir: Direccion): boolean {
  const m = deslizar(j.celdas, dir);
  if (!m.cambio) return false;
  j.celdas = m.celdas;
  j.movidas += 1;
  j.stats.rocasRotas += m.rotas;

  let rocas = 0;
  for (const f of m.fusiones) {
    j.puntos += 2 ** f.nivel;
    j.stats.mayor = Math.max(j.stats.mayor, f.nivel);
    rocas += rocasPorFusion(f.nivel);
  }

  nacer(e, j);
  caerRocas(e, j);

  const rival = e.jugadores.find((o) => o.id !== j.id);
  if (rocas > 0 && rival) {
    j.stats.rocasTiradas += rocas;
    rival.enEspera = Math.min(REGLAS.rocasMax, rival.enEspera + rocas);
    caerRocas(e, rival);
  }
  return true;
}

/** ¿Ya se sabe quién ganó la ronda? Llegar a la meta pesa más que trabar al otro. */
function decidido(e: EstadoPartida): { ganador: JugadorId | null; motivo: Motivo } | null {
  const enMeta = e.jugadores.find((j) => mayor(j.celdas) >= REGLAS.meta);
  if (enMeta) return { ganador: enMeta.id, motivo: 'meta' };
  const trabados = e.jugadores.filter((j) => trabado(j.celdas));
  if (trabados.length === 0) return null;
  const libre = e.jugadores.find((j) => !trabados.includes(j));
  return { ganador: libre?.id ?? null, motivo: 'trabado' };
}

/** Por tiempo: la bola más grande; si empatan, el tablero con más suma. */
function porTiempo(e: EstadoPartida): JugadorId | null {
  const peso = (j: Jugador) => j.celdas.reduce((s, f) => s + (f && f.nivel > ROCA ? 2 ** f.nivel : 0), 0);
  const [a, b] = e.jugadores as [Jugador, Jugador];
  const dif = mayor(a.celdas) - mayor(b.celdas) || peso(a) - peso(b);
  return dif === 0 ? null : dif > 0 ? a.id : b.id;
}

function pulso(e: EstadoPartida): Resultado {
  e.quedan -= 1;
  for (const j of e.jugadores.filter((x) => x.bot)) {
    const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:bot:${j.id}:${e.quedan}`);
    const dir = mueveBot(j.celdas, rng);
    if (dir) mover(e, j, dir);
    const cierre = decidido(e);
    if (cierre) return cerrarRonda(e, cierre.ganador, cierre.motivo);
  }
  if (e.quedan <= 0) return cerrarRonda(e, porTiempo(e), 'tiempo');
  return avanzar(e, TIEMPOS.pulso);
}

function cerrarRonda(e: EstadoPartida, ganador: JugadorId | null, motivo: Motivo): Resultado {
  const j = e.jugadores.find((x) => x.id === ganador);
  if (j) j.rondas += 1;
  return avanzar({ ...e, fase: 'resumen', cierre: { ganador, motivo } }, TIEMPOS.resumen);
}

const terminada = (e: EstadoPartida) =>
  e.ronda >= REGLAS.rondasMax || e.jugadores.some((j) => j.rondas >= REGLAS.rondasParaGanar);
