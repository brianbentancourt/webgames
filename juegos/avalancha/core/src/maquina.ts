/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → jugando → resumen ─┬─→ jugando (otra ronda)
 *                              └─→ final
 *
 * Los dos mueven cuando quieren. El único reloj es un pulso por segundo mientras
 * se juega: un movimiento nunca vuelve a agendar, o el reloj no avanzaría. Ese
 * mismo pulso acerca la avalancha que viaja entre los tableros.
 */

import { apuntaBot, mueveBot } from './bots.js';
import { REGLAS, TIEMPOS, rocasPorFusion, segundosDeVuelo } from './config.js';
import type { EstadoPartida, Jugador, JugadorId, Motivo } from './estado.js';
import { crearRng } from './rng.js';
import { ROCA, deslizar, lejania, libres, mayor, trabado, vacio, type Direccion, type Esquina } from './tablero.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'mover'; jugador: JugadorId; dir: Direccion }
  | { t: 'esquina'; jugador: JugadorId; esquina: Esquina }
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

/** Copia para modificar sin tocar el estado que entró. Las fichas no se mutan. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  avalancha: e.avalancha && { ...e.avalancha },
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
    case 'esquina': {
      if (estado.fase !== 'jugando') return rechazo('fuera_de_fase');
      const e = copiar(estado);
      const jugador = e.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      jugador.esquina = comando.esquina;
      return quieto(e);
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
    case 'abandona': {
      if (estado.fase === 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const e = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, bot: true } : j)),
      };
      return quieto(e);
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
    avalancha: null,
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
      esquina: null,
      enEspera: 0,
      movidas: 0,
      golpes: 0,
      stats: { rocasTiradas: 0, rocasRotas: 0, frenadas: 0, devueltas: 0, mayor: 0 },
    })),
  };
}

function nuevaRonda(estado: EstadoPartida): Resultado {
  const e = copiar(estado);
  e.fase = 'jugando';
  e.ronda += 1;
  e.quedan = REGLAS.segundosRonda;
  e.cierre = null;
  e.avalancha = null;
  for (const j of e.jugadores) {
    j.celdas = vacio();
    j.nacidas = 0;
    j.enEspera = 0;
    j.esquina = null;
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

/** Deja caer las rocas que esperan, lo más cerca posible de donde apunta el rival, sin pasar el tope. */
function caerRocas(e: EstadoPartida, j: Jugador): void {
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:rocas:${e.proximaFicha}`);
  const esquina = e.jugadores.find((o) => o.id !== j.id)?.esquina ?? null;
  let cayo = false;
  while (j.enEspera > 0) {
    const huecos = libres(j.celdas);
    if (huecos.length === 0 || j.celdas.filter((f) => f?.nivel === ROCA).length >= REGLAS.rocasMax) break;
    const cerca = esquina === null ? 0 : Math.min(...huecos.map((c) => lejania(c, esquina)));
    const donde = esquina === null ? huecos : huecos.filter((c) => lejania(c, esquina) === cerca);
    j.celdas[rng.elegir(donde)] = { id: e.proximaFicha++, nivel: ROCA };
    j.enEspera -= 1;
    cayo = true;
  }
  if (cayo) j.golpes += 1;
}

/** Un movimiento entero: deslizar, puntuar, bola nueva y lo que le hace a la avalancha. */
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

  pelotear(e, j, rocas, m.fusiones.filter((f) => f.nivel >= REGLAS.nivelFreno).length);
  return true;
}

/**
 * Hay una sola avalancha en juego. Armar una bola grande la tira, la agranda si ya
 * iba para el otro, o la devuelve entera si venía para acá; una mediana frena una roca.
 */
function pelotear(e: EstadoPartida, j: Jugador, rocas: number, frenos: number): void {
  const rival = e.jugadores.find((o) => o.id !== j.id);
  if (!rival) return;
  const a = e.avalancha;
  const vieneParaAca = a?.hacia === j.id;

  if (rocas > 0) {
    const total = Math.min(REGLAS.rocasMax, rocas + (a?.rocas ?? 0));
    j.stats.rocasTiradas += vieneParaAca ? total : total - (a?.rocas ?? 0);
    if (a && !vieneParaAca) {
      // Agrandarla no la demora: si no, atacar de nuevo le daría aire al rival.
      a.rocas = total;
      return;
    }
    const vueltas = a ? a.vueltas + 1 : 0;
    if (a) j.stats.devueltas += 1;
    e.avalancha = { hacia: rival.id, rocas: total, quedan: segundosDeVuelo(vueltas), vueltas };
  } else if (a && vieneParaAca && frenos > 0) {
    const frenadas = Math.min(frenos, a.rocas);
    j.stats.frenadas += frenadas;
    a.rocas -= frenadas;
    if (a.rocas === 0) e.avalancha = null;
  }
}

/** Un segundo menos de viaje; al llegar, las rocas caen en el tablero. */
function acercarAvalancha(e: EstadoPartida): void {
  const a = e.avalancha;
  if (!a) return;
  a.quedan -= 1;
  if (a.quedan > 0) return;
  e.avalancha = null;
  const j = e.jugadores.find((x) => x.id === a.hacia);
  if (!j) return;
  j.enEspera = Math.min(REGLAS.rocasMax, j.enEspera + a.rocas);
  caerRocas(e, j);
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
  acercarAvalancha(e);
  const aplastado = decidido(e);
  if (aplastado) return cerrarRonda(e, aplastado.ganador, aplastado.motivo);
  for (const j of e.jugadores.filter((x) => x.bot)) {
    const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:bot:${j.id}:${e.quedan}`);
    const rival = e.jugadores.find((o) => o.id !== j.id);
    // Elige al tirar y no la corre más: así se la puede esquivar.
    if (rival && e.avalancha?.hacia !== rival.id) j.esquina = apuntaBot(rival.celdas);
    const dir = mueveBot(j.celdas, rng, e.avalancha?.hacia === j.id);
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
  return avanzar({ ...e, fase: 'resumen', avalancha: null, cierre: { ganador, motivo } }, TIEMPOS.resumen);
}

const terminada = (e: EstadoPartida) =>
  e.ronda >= REGLAS.rondasMax || e.jugadores.some((j) => j.rondas >= REGLAS.rondasParaGanar);
