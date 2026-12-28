/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → favorito → largada → apostar ⇄ mover → cobrar ─┬─→ apostar (otra vuelta)
 *                                                          └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { apuestaBot, favoritoBot, trampaBot } from './bots.js';
import { TODOS, type Carpincho } from './carpinchos.js';
import { REGLAS, TIEMPOS } from './config.js';
import type { EstadoPartida, Jugador, JugadorId } from './estado.js';
import {
  casillasLibres,
  definida,
  mover,
  orden,
  pagaPor,
  pistaVacia,
  probabilidades,
  terminada,
  type Movida,
  type Trampa,
} from './pista.js';
import { crearRng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'favorito'; jugador: JugadorId; carpincho: Carpincho }
  /** Sin carpincho es "paso". */
  | { t: 'apostar'; jugador: JugadorId; carpincho: Carpincho | null }
  | { t: 'trampa'; jugador: JugadorId; casilla: number; tipo: Trampa['tipo'] }
  | { t: 'alentar'; jugador: JugadorId }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien se va a mitad de partida: un bot sigue en su lugar. */
  | { t: 'abandona'; jugador: JugadorId }
  /** Alguien dejó la sala con la partida terminada. */
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

export type Efecto = { t: 'agendar'; enMs: number } | { t: 'publicar'; a?: 'tv' };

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

/** Copia para modificar sin tocar el estado que entró. Las pilas nunca se mutan. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  dados: [...e.dados],
  trampas: [...e.trampas],
  jugadores: e.jugadores.map((j) => ({ ...j, fichas: [...j.fichas], stats: { ...j.stats } })),
});

const azar = (e: EstadoPartida, para: string) => crearRng(`${e.semilla}:${e.revancha}:${para}:${e.paso}`);

export const fichasDe = (j: Jugador) => REGLAS.fichas - j.fichas.length;

/** Dejó el celu: la mesa no lo espera. Con tocar algo, vuelve. */
export const estaDormido = (j: Jugador): boolean => !j.bot && j.dormido >= REGLAS.dormidoTras;

/** Ya no hay que esperarlo en esta ventana. */
const decidio = (j: Jugador) => j.bot || j.decision !== null || fichasDe(j) === 0 || estaDormido(j);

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
          return avanzar({ ...estado, fase: 'favorito' }, TIEMPOS.favorito);
        case 'favorito':
          return largar(copiar(estado));
        case 'largada':
          return nuevaVuelta(copiar(estado));
        case 'apostar':
          return tirarDado(copiar(estado));
        case 'mover':
          return estado.bolsa.length === 0 || terminada(estado.pista)
            ? cobrar(copiar(estado))
            : abrirVentana(copiar(estado));
        case 'cobrar':
          return terminada(estado.pista)
            ? avanzar({ ...estado, fase: 'final', movidas: [] })
            : nuevaVuelta(copiar(estado));
        default:
          return rechazo('fuera_de_fase');
      }
    case 'favorito': {
      if (estado.fase !== 'favorito') return rechazo('fuera_de_fase');
      if (!TODOS.includes(comando.carpincho)) return rechazo('jugada_invalida');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const siguiente = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, favorito: comando.carpincho, dormido: 0 } : j)),
      };
      return siguiente.jugadores.every((j) => j.bot || j.favorito !== null)
        ? largar(copiar(siguiente))
        : quieto(siguiente);
    }
    case 'apostar': {
      if (estado.fase !== 'apostar') return rechazo('fuera_de_fase');
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      const { carpincho } = comando;
      if (fichasDe(jugador) === 0 || definida(estado.pagos)) return rechazo('jugada_invalida');
      if (carpincho !== null && !(estado.pagos[carpincho]! > 0)) return rechazo('jugada_invalida');
      const siguiente: EstadoPartida = {
        ...estado,
        jugadores: estado.jugadores.map((j) =>
          j.id === jugador.id
            ? { ...j, dormido: 0, decision: carpincho === null ? { t: 'paso' } : { t: 'ficha', carpincho } }
            : j,
        ),
      };
      // Cuando ya decidieron todas las personas no hay por qué esperar.
      return siguiente.jugadores.every(decidio) ? tirarDado(copiar(siguiente)) : quieto(siguiente);
    }
    case 'trampa': {
      if (estado.fase !== 'apostar' && estado.fase !== 'mover') return rechazo('fuera_de_fase');
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (!jugador.trampa || !casillasLibres(estado.pista, estado.trampas).includes(comando.casilla)) {
        return rechazo('jugada_invalida');
      }
      const e = copiar(estado);
      ponerTrampa(e, { casilla: comando.casilla, tipo: comando.tipo, de: comando.jugador });
      return quieto(e);
    }
    case 'alentar': {
      if (estado.fase === 'intro' || estado.fase === 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const jugadores = estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, aliento: j.aliento + 1, dormido: 0 } : j));
      return { ok: true, estado: { ...estado, jugadores }, efectos: [{ t: 'publicar', a: 'tv' }] };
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
      if (e.fase === 'favorito' && e.jugadores.every((j) => j.bot || j.favorito !== null)) return largar(copiar(e));
      if (e.fase === 'apostar' && !definida(e.pagos) && e.jugadores.every(decidio)) return tirarDado(copiar(e));
      return quieto(e);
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

/** La revancha va derecho a elegir carpincho: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  avanzar({ ...partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso), fase: 'favorito' }, TIEMPOS.favorito);

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  const pista = pistaVacia();
  pista[0] = [...TODOS];
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    vuelta: 0,
    pista,
    antes: pista,
    movidas: [],
    bolsa: [],
    dados: TODOS.map(() => null),
    trampas: [],
    pagos: TODOS.map(() => 0),
    otraVez: [],
    idos: [],
    sinEsperar: false,
    jugadores: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      monedas: 0,
      favorito: null,
      fichas: [],
      decision: null,
      dormido: 0,
      trampa: false,
      aliento: 0,
      cobro: { fichas: 0, favorito: 0 },
      stats: { aciertos: 0, perdidas: 0, batacazo: 0, pisadas: 0 },
    })),
  };
}

/** Los cinco entran a la pista de a uno, así la primera vuelta ya arranca con diferencias. */
function largar(e: EstadoPartida): Resultado {
  const rng = azar(e, 'largada');
  for (const j of e.jugadores) j.favorito ??= favoritoBot(rng);
  e.antes = e.pista;
  e.movidas = [];
  for (const c of rng.barajar(TODOS)) {
    const { pista, movida } = mover(e.pista, c, rng.entero(1, REGLAS.carasDado), []);
    e.pista = pista;
    e.movidas.push(movida);
  }
  return avanzar({ ...e, fase: 'largada' }, TIEMPOS.entrada * TODOS.length + TIEMPOS.acomodo);
}

function nuevaVuelta(e: EstadoPartida): Resultado {
  e.vuelta += 1;
  e.bolsa = [...TODOS];
  e.dados = TODOS.map(() => null);
  e.trampas = [];
  for (const j of e.jugadores) {
    j.fichas = [];
    j.trampa = true;
    j.cobro = { fichas: 0, favorito: 0 };
  }
  return abrirVentana(e);
}

/** Se actualizan los pagos y todos vuelven a decidir. */
function abrirVentana(e: EstadoPartida): Resultado {
  const rng = azar(e, 'trampas');
  for (const j of e.jugadores) {
    j.decision = null;
    const t = j.bot ? trampaBot(e, j, rng) : null;
    if (t !== null) ponerTrampa(e, t);
  }
  // Quedan fijos toda la ventana: el que tira una trampa y apuesta enseguida saca ventaja.
  e.pagos = probabilidades(e.pista, e.bolsa, e.trampas).map(pagaPor);
  e.movidas = [];
  // Si no queda nadie despierto, el ritmo es el de siempre: así se puede volver.
  const nadie = e.jugadores.every((j) => j.bot || estaDormido(j));
  const hayQueEsperar = e.jugadores.some((j) => !decidio(j) || (nadie && !j.bot && fichasDe(j) > 0));
  const enMs = definida(e.pagos)
    ? TIEMPOS.definida
    : !hayQueEsperar
      ? TIEMPOS.sinFichas
      : e.bolsa.length === TODOS.length
        ? TIEMPOS.primeraApuesta
        : TIEMPOS.apuesta;
  return avanzar({ ...e, fase: 'apostar' }, enMs);
}

function ponerTrampa(e: EstadoPartida, trampa: Trampa): void {
  e.trampas.push(trampa);
  const jugador = e.jugadores.find((j) => j.id === trampa.de)!;
  jugador.trampa = false;
  jugador.dormido = 0;
}

/** Cuánto se ve en pantalla una movida. */
export const duracion = (m: Movida, llego: boolean) =>
  TIEMPOS.dado +
  (m.cae - m.desde) * TIEMPOS.salto +
  (m.trampa === null ? 0 : TIEMPOS.trampa) +
  (llego ? TIEMPOS.llegada : TIEMPOS.acomodo);

/** Se cierran las apuestas, sale un dado de la bolsa y corre el que le toca. */
function tirarDado(e: EstadoPartida): Resultado {
  const rng = azar(e, 'dado');
  const cerrada = definida(e.pagos);
  for (const j of e.jugadores) {
    if (cerrada) continue;
    if (!j.bot && j.decision === null && fichasDe(j) > 0) j.dormido += 1;
    const c = j.bot ? apuestaBot(e, j, rng) : j.decision?.t === 'ficha' ? j.decision.carpincho : null;
    if (c !== null) j.fichas.push({ carpincho: c, paga: e.pagos[c]! });
    j.decision = null;
  }

  const c = rng.elegir(e.bolsa);
  const dado = rng.entero(1, REGLAS.carasDado);
  const { pista, movida } = mover(e.pista, c, dado, e.trampas);
  e.antes = e.pista;
  e.pista = pista;
  e.movidas = [movida];
  e.bolsa = e.bolsa.filter((x) => x !== c);
  e.dados[c] = dado;
  if (movida.trampa !== null) {
    const dueño = e.jugadores.find((j) => j.id === movida.trampa!.de)!;
    dueño.monedas += REGLAS.peaje;
    dueño.stats.pisadas += 1;
  }
  return avanzar({ ...e, fase: 'mover' }, duracion(movida, terminada(pista)));
}

/** Pagan las fichas del que va primero y, si terminó la carrera, los hinchas. */
function cobrar(e: EstadoPartida): Resultado {
  const [primero, segundo] = orden(e.pista);
  const llego = terminada(e.pista);
  for (const j of e.jugadores) {
    const buenas = j.fichas.filter((f) => f.carpincho === primero);
    const fichas = buenas.reduce((a, f) => a + f.paga, 0);
    const favorito = !llego
      ? 0
      : j.favorito === primero
        ? REGLAS.favoritoPrimero
        : j.favorito === segundo
          ? REGLAS.favoritoSegundo
          : 0;
    j.cobro = { fichas, favorito };
    j.monedas += fichas + favorito;
    j.stats.aciertos += buenas.length;
    j.stats.perdidas += j.fichas.length - buenas.length;
    j.stats.batacazo = Math.max(j.stats.batacazo, ...buenas.map((f) => f.paga));
  }
  return avanzar({ ...e, fase: 'cobrar', movidas: [] }, llego ? TIEMPOS.cobrarFinal : TIEMPOS.cobrar);
}
