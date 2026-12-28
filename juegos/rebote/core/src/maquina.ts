/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → listos → jugando ⟲ → tabla ─┬─→ listos (otra ronda)
 *                                       └─→ final
 *
 * No sabe de sockets ni de relojes. Mientras se juega pide un pulso atrás del otro:
 * el servidor contesta cada uno con `vencio_fase` y el mundo avanza un paso (ver
 * `mundo.ts`). Los celulares solo dicen qué tienen apretado. Nunca lanza.
 */

import { PULSO_MS, REGLAS, RONDAS, TIEMPOS, pulsos } from './config.js';
import type { EstadoPartida, Jugador, JugadorId, Mando, Punto, Tanque } from './estado.js';
import { MAPAS } from './mapas.js';
import { menteNueva } from './bots.js';
import { aparecer, elegirLugar, pulsoDelMundo } from './mundo.js';
import { crearRng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  /** El joystick, de -100 a 100 por eje. */
  | { t: 'palanca'; jugador: JugadorId; x: number; y: number }
  /** Apretó o soltó el botón de tirar. */
  | { t: 'gatillo'; jugador: JugadorId; v: boolean }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien se va a mitad de partida: un bot sigue en su lugar. */
  | { t: 'abandona'; jugador: JugadorId }
  /** Alguien dejó la sala con la partida terminada. */
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

/** `compas`: el pulso que sigue se cuenta desde el anterior, para que el mundo no se atrase. */
export type Efecto = { t: 'agendar'; enMs: number; compas?: true } | { t: 'publicar'; a?: 'tv' };

export type MotivoRechazo = 'fuera_de_fase' | 'jugador_desconocido' | 'pocos_jugadores' | 'sin_partida';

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
  balas: e.balas.map((b) => ({ ...b })),
  cajas: [...e.cajas],
  jugadores: e.jugadores.map((j) => ({
    ...j,
    tanque: { ...j.tanque },
    mando: { ...j.mando },
    mente: { ...j.mente, camino: [...j.mente.camino] },
    stats: { ...j.stats },
  })),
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
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
        case 'intro':
          return armarRonda(copiar(estado), 1);
        case 'listos':
          return avanzar({ ...estado, fase: 'jugando' }, PULSO_MS);
        case 'jugando':
          return pulso(copiar(estado));
        case 'tabla':
          return estado.ronda >= REGLAS.rondas
            ? avanzar({ ...estado, fase: 'final' })
            : armarRonda(copiar(estado), estado.ronda + 1);
        default:
          return rechazo('fuera_de_fase');
      }
    case 'palanca':
      return conMando(estado, comando.jugador, { x: comando.x / 100, y: comando.y / 100 });
    case 'gatillo':
      return conMando(estado, comando.jugador, comando.v ? { gatillo: true, toque: true } : { gatillo: false });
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
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, bot: true, dormido: false, mando: { x: 0, y: 0, gatillo: false, toque: false, ultimo: estado.tick } } : j)),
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

/** La revancha va derecho a la primera ronda: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  armarRonda(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso), 1);

/**
 * Guarda lo que tiene apretado un celular. No publica nada: se va a ver en el
 * próximo pulso. Fuera de la ronda tampoco es un error, porque el dedo sigue
 * apoyado cuando termina una y ya está apoyado cuando empieza la otra.
 */
function conMando(e: EstadoPartida, id: JugadorId, cambio: Partial<Mando>): Resultado {
  if (!e.jugadores.some((j) => j.id === id)) return rechazo('jugador_desconocido');
  const jugadores = e.jugadores.map((j) =>
    j.id === id ? { ...j, mando: { ...j.mando, ...cambio, ultimo: e.tick } } : j,
  );
  return { ok: true, estado: { ...e, jugadores }, efectos: [] };
}

const TANQUE_NUEVO: Tanque = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  a: 0,
  rumbo: 0,
  vuelve: null,
  inmune: 0,
  recarga: 0,
  poder: null,
  dura: 0,
};

const jugadorNuevo = (p: Participante): Jugador => ({
  id: p.id,
  nombre: p.nombre,
  bot: p.bot,
  puntos: 0,
  enRonda: 0,
  tanque: { ...TANQUE_NUEVO },
  mando: { x: 0, y: 0, gatillo: false, toque: false, ultimo: 0 },
  mente: menteNueva(),
  dormido: false,
  racha: 0,
  aviso: null,
  stats: { tiros: 0, aciertos: 0, rebotes: 0, solo: 0, roto: 0, cajas: 0, coronas: 0, racha: 0 },
});

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  const mapas = crearRng(`${semilla}:${revancha}:mapas`)
    .barajar(MAPAS.map((_, i) => i))
    .slice(0, REGLAS.rondas);
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    ronda: 1,
    mapas,
    mapa: MAPAS[mapas[0]!]!.mapa,
    tick: 0,
    quedan: pulsos(REGLAS.segundosRonda),
    jugadores: participantes.map(jugadorNuevo),
    balas: [],
    cajas: [],
    proximaCaja: 0,
    sucesos: [],
    corona: null,
    serie: 1,
    cambio: 'todos',
    otraVez: [],
    idos: [],
    sinEsperar: false,
  };
}

/** Mapa nuevo y cada uno en su punta. Los puntos siguen. */
function armarRonda(e: EstadoPartida, ronda: number): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:ronda:${ronda}`);
  e.ronda = ronda;
  e.mapa = MAPAS[e.mapas[ronda - 1]!]!.mapa;
  e.quedan = pulsos(REGLAS.segundosRonda);
  e.balas = [];
  e.cajas = [];
  e.proximaCaja = pulsos(REGLAS.cajas.cada / RONDAS[ronda - 1]!.cajas / 2);
  const puestos: Punto[] = [];
  for (const i of rng.barajar(e.jugadores.map((_, k) => k))) {
    const p = elegirLugar(e, puestos, rng);
    puestos.push(p);
    aparecer(e, i, p);
    const j = e.jugadores[i]!;
    j.enRonda = 0;
    j.racha = 0;
    // El que estaba mirando tiene unos segundos para agarrar el celu. El dormido sigue dormido.
    if (!j.dormido) j.mando.ultimo = e.tick;
  }
  e.sucesos = [];
  return avanzar({ ...e, fase: 'listos' }, TIEMPOS.listos);
}

function pulso(e: EstadoPartida): Resultado {
  pulsoDelMundo(e);
  if (e.quedan <= 0) {
    return avanzar({ ...e, fase: 'tabla' }, e.ronda >= REGLAS.rondas ? TIEMPOS.ultima : TIEMPOS.tabla);
  }
  return {
    ok: true,
    estado: e,
    efectos: [
      { t: 'agendar', enMs: PULSO_MS, compas: true },
      e.cambio === 'todos' ? { t: 'publicar' } : { t: 'publicar', a: 'tv' },
    ],
  };
}
