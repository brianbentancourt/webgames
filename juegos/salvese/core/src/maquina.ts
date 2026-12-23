/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → elegir → resolver ─┬─→ elegir …
 *                              └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { jugadaBot } from './bots.js';
import { REGLAS, TIEMPOS } from './config.js';
import type {
  Choque,
  EstadoPartida,
  Jugador,
  Jugada,
  Movimiento,
  Pila,
  Pos,
  Resolucion,
} from './estado.js';
import type { JugadorId } from './ids.js';
import { adentro, alcance, clave, distancia, explosion, igual, type Mapa } from './mapa.js';
import { crearRng, type Rng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'jugar'; jugador: JugadorId; ir: Pos; bomba: Pos | null }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[] }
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

const listo = (estado: EstadoPartida, enMs?: number): Resultado => ({
  ok: true,
  estado: { ...estado, paso: estado.paso + 1 },
  efectos: enMs === undefined ? [{ t: 'publicar' }] : [{ t: 'agendar', enMs }, { t: 'publicar' }],
});

export const esDorado = (turno: number) => turno > REGLAS.turnos - REGLAS.turnosDorados;

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
    return listo(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.intro);
  }
  if (estado === null) return rechazo('sin_partida');

  switch (comando.t) {
    case 'vencio_fase':
      if (estado.fase === 'intro') return abrirTurno(estado, 1);
      if (estado.fase === 'elegir') return resolver(estado);
      if (estado.fase === 'resolver') {
        return estado.turno < REGLAS.turnos
          ? abrirTurno(estado, estado.turno + 1)
          : listo({ ...estado, fase: 'final', resolucion: null, cofre: null });
      }
      return rechazo('fuera_de_fase');
    case 'jugar':
      return jugar(estado, comando.jugador, { ir: comando.ir, bomba: comando.bomba });
    case 'revancha': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
      return listo(partidaNueva(estado.semilla, comando.jugadores, estado.ronda + 1, estado.paso), TIEMPOS.intro);
    }
    case 'se_fue':
      // En el final no hay nada que recalcular: la revancha arma la mesa con los que estén.
      return estado.fase === 'final'
        ? { ok: true, estado, efectos: [{ t: 'publicar' }] }
        : rechazo('fuera_de_fase');
  }
}

/* ------------------------------------------------------------------ */
/* Armado                                                              */
/* ------------------------------------------------------------------ */

/** Más gente, tablero más grande. */
const medidas = (n: number) => (n <= 5 ? { ancho: 9, alto: 7 } : { ancho: 11, alto: 8 });

/** Rocas en espejo, sin dejar ninguna casilla encerrada. */
function armarRocas(ancho: number, alto: number, rng: Rng, ocupadas: Pos[]): Pos[] {
  const pares = Math.round((ancho * alto) / 20);
  const rocas: Pos[] = [];
  for (let intento = 0; intento < 200 && rocas.length < pares * 2; intento++) {
    const a = { x: rng.entero(0, ancho - 1), y: rng.entero(0, alto - 1) };
    const b = { x: ancho - 1 - a.x, y: alto - 1 - a.y };
    if (igual(a, b)) continue;
    if ([a, b].some((p) => [...ocupadas, ...rocas].some((o) => igual(o, p)))) continue;
    const prueba = [...rocas, a, b];
    const libres = ancho * alto - prueba.length;
    if (alcance({ ancho, alto, rocas: prueba }, ocupadas[0]!, libres).size === libres) rocas.push(a, b);
  }
  return rocas;
}

/** Los asientos arrancan repartidos por el borde. */
function salidas(ancho: number, alto: number): Pos[] {
  const mx = Math.floor(ancho / 2);
  const my = Math.floor(alto / 2);
  return [
    { x: 0, y: 0 },
    { x: ancho - 1, y: alto - 1 },
    { x: ancho - 1, y: 0 },
    { x: 0, y: alto - 1 },
    { x: mx, y: 0 },
    { x: mx, y: alto - 1 },
    { x: 0, y: my },
    { x: ancho - 1, y: my },
    { x: 2, y: 0 },
    { x: ancho - 3, y: alto - 1 },
  ];
}

function partidaNueva(semilla: string, participantes: Participante[], ronda: number, paso: number): EstadoPartida {
  const { ancho, alto } = medidas(participantes.length);
  const lugares = salidas(ancho, alto);
  const rng = crearRng(`${semilla}:${ronda}:mapa`);
  const rocas = armarRocas(ancho, alto, rng, lugares);
  const base: EstadoPartida = {
    semilla,
    ronda,
    fase: 'intro',
    paso,
    turno: 0,
    ancho,
    alto,
    rocas,
    oro: [],
    cofre: null,
    resolucion: null,
    jugadores: participantes.map((p, i): Jugador => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      oro: 0,
      pos: lugares[i % lugares.length]!,
      bombaDesde: 2,
      jugada: null,
      stats: { golpes: 0, robado: 0, volado: 0, autogoles: 0, bombas: 0 },
    })),
  };
  return { ...base, oro: sembrar(base, participantes.length + 4, rng) };
}

/** Suma oro a una casilla (las pilas se juntan). */
function apilar(oro: Pila[], p: Pos, v: number): Pila[] {
  if (v <= 0) return oro;
  return oro.some((o) => igual(o, p))
    ? oro.map((o) => (igual(o, p) ? { ...o, v: o.v + v } : o))
    : [...oro, { x: p.x, y: p.y, v }];
}

function libres(m: Mapa, ocupadas: Pos[]): Pos[] {
  const no = new Set([...m.rocas, ...ocupadas].map(clave));
  const lista: Pos[] = [];
  for (let y = 0; y < m.alto; y++) {
    for (let x = 0; x < m.ancho; x++) if (!no.has(clave({ x, y }))) lista.push({ x, y });
  }
  return lista;
}

function sembrar(estado: EstadoPartida, cuantas: number, rng: Rng): Pila[] {
  const doble = esDorado(estado.turno) ? 2 : 1;
  let oro = estado.oro;
  const candidatas = rng.barajar(libres(estado, [...estado.jugadores.map((j) => j.pos), ...oro]));
  for (const p of candidatas.slice(0, cuantas)) oro = apilar(oro, p, rng.entero(1, 3) * doble);
  return oro;
}

function abrirTurno(estado: EstadoPartida, turno: number): Resultado {
  const rng = crearRng(`${estado.semilla}:${estado.ronda}:turno:${turno}`);
  const base: EstadoPartida = {
    ...estado,
    turno,
    fase: 'elegir',
    resolucion: null,
    cofre: null,
    jugadores: estado.jugadores.map((j) => ({ ...j, jugada: null })),
  };
  const oro = sembrar(base, Math.ceil(estado.jugadores.length / 2) + 2, rng);
  let cofre: Pila | null = null;
  if (turno % REGLAS.cadaCofre === 2 % REGLAS.cadaCofre) {
    // Cae lejos de las paredes: tiene que haber pelea desde todos lados.
    const centro = libres(base, base.jugadores.map((j) => j.pos)).filter(
      (p) => p.x > 1 && p.x < base.ancho - 2 && p.y > 0 && p.y < base.alto - 1,
    );
    if (centro.length > 0) cofre = { ...rng.elegir(centro), v: REGLAS.valorCofre * (esDorado(turno) ? 2 : 1) };
  }
  return listo({ ...base, oro, cofre }, TIEMPOS.elegir);
}

/* ------------------------------------------------------------------ */
/* Elegir                                                              */
/* ------------------------------------------------------------------ */

export function jugadaValida(estado: EstadoPartida, jugador: Jugador, jugada: Jugada): boolean {
  const conBomba = jugada.bomba !== null;
  if (conBomba && (estado.turno < jugador.bombaDesde || !adentro(estado, jugada.bomba!))) return false;
  const pasos = conBomba ? REGLAS.pasosConBomba : REGLAS.pasosCorriendo;
  return alcance(estado, jugador.pos, pasos).has(clave(jugada.ir));
}

function jugar(estado: EstadoPartida, id: JugadorId, jugada: Jugada): Resultado {
  if (estado.fase !== 'elegir') return rechazo('fuera_de_fase');
  const jugador = estado.jugadores.find((j) => j.id === id);
  if (jugador === undefined) return rechazo('jugador_desconocido');
  if (!jugadaValida(estado, jugador, jugada)) return rechazo('jugada_invalida');

  const siguiente: EstadoPartida = {
    ...estado,
    jugadores: estado.jugadores.map((j) => (j.id === id ? { ...j, jugada } : j)),
  };
  // Cuando ya eligieron todas las personas no hay por qué esperar. Hasta ahí,
  // cada uno puede cambiar de idea.
  if (siguiente.jugadores.every((j) => j.bot || j.jugada !== null)) return resolver(siguiente);
  return { ok: true, estado: siguiente, efectos: [{ t: 'publicar' }] };
}

/* ------------------------------------------------------------------ */
/* Resolver: se mueven, cae el cofre, levantan, chocan, explota        */
/* ------------------------------------------------------------------ */

function resolver(estado: EstadoPartida): Resultado {
  const rng = crearRng(`${estado.semilla}:${estado.ronda}:resolver:${estado.turno}`);

  const jugadas = new Map<JugadorId, Jugada>(
    estado.jugadores.map((j) => [
      j.id,
      // El que no eligió a tiempo se queda donde está.
      j.bot ? jugadaBot(estado, j, rng) : (j.jugada ?? { ir: j.pos, bomba: null }),
    ]),
  );

  const oroPrevio = estado.cofre ? apilar(estado.oro, estado.cofre, estado.cofre.v) : estado.oro;
  let oro = oroPrevio;

  const jugadores: Jugador[] = estado.jugadores.map((j) => ({ ...j, stats: { ...j.stats } }));
  const movimientos: Movimiento[] = jugadores.map((j) => {
    const jugada = jugadas.get(j.id)!;
    const ruta = alcance(estado, j.pos, REGLAS.pasosCorriendo).get(clave(jugada.ir)) ?? [j.pos];
    const mov = { jugador: j.id, ruta, oroAntes: j.oro, oroTrasMover: j.oro };
    j.pos = jugada.ir;
    j.jugada = null;
    return mov;
  });

  /* levantar y chocar */
  const porCasilla = new Map<string, Jugador[]>();
  for (const j of jugadores) porCasilla.set(clave(j.pos), [...(porCasilla.get(clave(j.pos)) ?? []), j]);

  const choques: Choque[] = [];
  for (const grupo of porCasilla.values()) {
    const pos = grupo[0]!.pos;
    let robo: Choque['robo'] = null;

    if (grupo.length > 1) {
      const orden = [...grupo].sort((a, b) => b.oro - a.oro);
      const rico = orden[0]!;
      // Sin un más rico claro, solo rebotan y se miran feo.
      if (rico.oro > orden[1]!.oro) {
        const otros = orden.slice(1);
        const cadaUno = Math.floor(Math.min(REGLAS.robo, rico.oro) / otros.length);
        if (cadaUno > 0) {
          rico.oro -= cadaUno * otros.length;
          for (const o of otros) {
            o.oro += cadaUno;
            o.stats.robado += cadaUno;
          }
          robo = { victima: rico.id, cuanto: cadaUno * otros.length };
        }
      }
      choques.push({ pos, jugadores: grupo.map((j) => j.id), robo });
    }

    const pila = oro.find((o) => igual(o, pos));
    if (pila) {
      const parte = Math.floor(pila.v / grupo.length);
      for (const j of grupo) j.oro += parte;
      oro = oro.filter((o) => o !== pila);
      oro = apilar(oro, pos, pila.v - parte * grupo.length);
    }
  }
  movimientos.forEach((m, i) => (m.oroTrasMover = jugadores[i]!.oro));

  /* bombas */
  const bombas: Resolucion['bombas'] = [];
  for (const j of jugadores) {
    const jugada = jugadas.get(j.id)!;
    if (jugada.bomba === null) continue;
    bombas.push({ de: j.id, pos: jugada.bomba });
    j.stats.bombas += 1;
    j.bombaDesde = estado.turno + 2;
  }

  const zonas = bombas.map((b) => ({ de: b.de, celdas: new Set(explosion(estado, b.pos).map(clave)) }));
  const golpeados: Resolucion['golpeados'] = [];
  for (const j of jugadores) {
    const encima = zonas.filter((z) => z.celdas.has(clave(j.pos)));
    if (encima.length === 0) continue;
    // Varias bombas encima cuentan como una: pierde la mitad.
    const cuanto = Math.ceil(j.oro / 2);
    j.oro -= cuanto;
    j.stats.volado += cuanto;
    golpeados.push({ jugador: j.id, cuanto });
    for (const z of encima) {
      if (z.de === j.id) j.stats.autogoles += 1;
      else jugadores.find((o) => o.id === z.de)!.stats.golpes += 1;
    }

    // Lo que vuela queda tirado cerca, para el que llegue primero.
    const cerca = rng.barajar(
      libres(estado, jugadores.map((o) => o.pos)).filter((p) => distancia(p, j.pos) <= 3),
    );
    const montones = Math.min(cerca.length, cuanto, 4);
    for (let k = 0; k < montones; k++) {
      oro = apilar(oro, cerca[k]!, Math.floor(cuanto / montones) + (k < cuanto % montones ? 1 : 0));
    }
  }

  const resolucion: Resolucion = { movimientos, choques, bombas, golpeados, oroPrevio, cofre: estado.cofre };
  return listo(
    { ...estado, fase: 'resolver', jugadores, oro, cofre: null, resolucion },
    TIEMPOS.resolver + (bombas.length > 0 ? TIEMPOS.bombas : 0),
  );
}
