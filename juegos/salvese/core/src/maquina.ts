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
import { momentos } from './momentos.js';
import type {
  Agua,
  Choque,
  Golpe,
  EstadoPartida,
  Jugador,
  Jugada,
  Movimiento,
  Pila,
  Pos,
  Resolucion,
} from './estado.js';
import type { JugadorId } from './ids.js';
import { adentro, alcance, clave, distancia, explosion, igual, pisables, seSalvaDelAgua, type Mapa } from './mapa.js';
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

const listo = (estado: EstadoPartida, enMs?: number): Resultado => ({
  ok: true,
  estado: { ...estado, paso: estado.paso + 1 },
  efectos: enMs === undefined ? [{ t: 'publicar' }] : [{ t: 'agendar', enMs }, { t: 'publicar' }],
});

/** Los turnos en los que, al final, se inunda un anillo más. */
export const subeElAgua = (turno: number) => turno > REGLAS.turnos - REGLAS.turnosAgua;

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
    case 'abandona': {
      if (estado.fase === 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const e = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, bot: true, jugada: null } : j)),
      };
      // Que nadie se quede esperando lo que ya no va a elegir.
      if (e.fase === 'elegir' && e.jugadores.every((j) => j.bot || j.jugada !== null)) return resolver(e);
      return { ok: true, estado: e, efectos: [{ t: 'publicar' }] };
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

/** Rocas en espejo, sin dejar ninguna casilla encerrada ni una en la isla del final. */
function armarRocas(ancho: number, alto: number, rng: Rng, ocupadas: Pos[]): Pos[] {
  const pares = Math.round((ancho * alto) / 20);
  const rocas: Pos[] = [];
  for (let intento = 0; intento < 200 && rocas.length < pares * 2; intento++) {
    const a = { x: rng.entero(0, ancho - 1), y: rng.entero(0, alto - 1) };
    const b = { x: ancho - 1 - a.x, y: alto - 1 - a.y };
    if (igual(a, b)) continue;
    if ([a, b].some((p) => [...ocupadas, ...rocas].some((o) => igual(o, p)))) continue;
    if (adentro({ ancho, alto, rocas, nivel: REGLAS.turnosAgua }, a)) continue;
    const prueba = [...rocas, a, b];
    if (seSalvaDelAgua({ ancho, alto, rocas: prueba, nivel: 0 })) rocas.push(a, b);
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
    nivel: 0,
    oro: [],
    cofre: null,
    carpa: null,
    resolucion: null,
    jugadores: participantes.map((p, i): Jugador => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      oro: 0,
      guardado: 0,
      pos: lugares[i % lugares.length]!,
      bombaDesde: 2,
      jugada: null,
      stats: { golpes: 0, robado: 0, volado: 0, autogoles: 0, bombas: 0, botin: 0, mojado: 0 },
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
  const no = new Set(ocupadas.map(clave));
  return pisables(m).filter((p) => !no.has(clave(p)));
}

/**
 * Dónde se guarda. Se queda quieta hasta que alguien la usa, así nadie se instala
 * a vivir ahí. Siempre en una casilla que este turno no se inunda.
 */
function ponerCarpa(estado: EstadoPartida, anterior: Pos | null, rng: Rng): Pos | null {
  if (estado.turno < REGLAS.primeraCarpa) return null;
  const nivel = estado.nivel + (subeElAgua(estado.turno) ? 1 : 0);
  if (estado.carpa && adentro(estado, estado.carpa, nivel)) return estado.carpa;
  const ocupadas = [...estado.jugadores.map((j) => j.pos), ...estado.oro];
  const candidatas = libres(estado, ocupadas).filter((p) => adentro(estado, p, nivel));
  const lejos = candidatas.filter(
    (p) => (!anterior || distancia(p, anterior) >= 3) && estado.jugadores.every((j) => distancia(p, j.pos) >= 2),
  );
  const donde = lejos.length > 0 ? lejos : candidatas.length > 0 ? candidatas : pisables(estado, nivel);
  return rng.elegir(donde);
}

function sembrar(estado: EstadoPartida, cuantas: number, rng: Rng): Pila[] {
  let oro = estado.oro;
  const candidatas = rng.barajar(
    libres(estado, [...estado.jugadores.map((j) => j.pos), ...oro, ...(estado.carpa ? [estado.carpa] : [])]),
  );
  for (const p of candidatas.slice(0, cuantas)) oro = apilar(oro, p, rng.entero(1, 3));
  return oro;
}

function abrirTurno(estado: EstadoPartida, turno: number): Resultado {
  const rng = crearRng(`${estado.semilla}:${estado.ronda}:turno:${turno}`);
  const sinCarpa: EstadoPartida = {
    ...estado,
    turno,
    fase: 'elegir',
    resolucion: null,
    cofre: null,
    jugadores: estado.jugadores.map((j) => ({ ...j, jugada: null })),
  };
  const base = { ...sinCarpa, carpa: ponerCarpa(sinCarpa, estado.resolucion?.carpa ?? null, rng) };
  const oro = sembrar(base, Math.ceil(estado.jugadores.length / 2) + 2, rng);
  let cofre: Pila | null = null;
  if (turno % REGLAS.cadaCofre === 2 % REGLAS.cadaCofre) {
    // Cae lejos de las paredes: tiene que haber pelea desde todos lados.
    const nivel = base.nivel + (subeElAgua(turno) ? 1 : 0);
    const centro = libres(base, [...base.jugadores.map((j) => j.pos), ...(base.carpa ? [base.carpa] : [])]).filter(
      (p) => p.x > 1 && p.x < base.ancho - 2 && p.y > 0 && p.y < base.alto - 1 && adentro(base, p, nivel),
    );
    if (centro.length > 0) cofre = { ...rng.elegir(centro), v: REGLAS.valorCofre };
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
/* Resolver: mueven, cae el cofre, levantan, chocan, explota,          */
/* guardan en la carpa y sube el agua                                  */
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
    const mov = { jugador: j.id, ruta, oroAntes: j.oro, oroTrasMover: j.oro, oroTrasBombas: j.oro };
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
  const golpeados: Golpe[] = [];
  for (const j of jugadores) {
    const encima = zonas.filter((z) => z.celdas.has(clave(j.pos)));
    if (encima.length === 0) continue;
    // Varias bombas encima cuentan como una: pierde la mitad.
    const cuanto = Math.ceil(j.oro / 2);
    j.oro -= cuanto;
    j.stats.volado += cuanto;
    const autores = encima.filter((z) => z.de !== j.id).map((z) => jugadores.find((o) => o.id === z.de)!);
    if (autores.length < encima.length) j.stats.autogoles += 1;
    // La mitad de lo que vuela es para los que lo volaron. Se cobra después de
    // todas las explosiones: el botín de este turno no se puede volar.
    const botin = autores.length > 0 ? Math.floor(Math.ceil(cuanto / 2) / autores.length) : 0;
    for (const a of autores) {
      a.stats.golpes += 1;
      a.stats.botin += botin;
    }
    golpeados.push({ jugador: j.id, cuanto, por: encima.map((z) => z.de), botin });

    // El resto queda tirado cerca, para el que llegue primero.
    const suelto = cuanto - botin * autores.length;
    const cerca = rng.barajar(
      libres(estado, [...jugadores.map((o) => o.pos), ...(estado.carpa ? [estado.carpa] : [])]).filter((p) => distancia(p, j.pos) <= 3),
    );
    const montones = Math.min(cerca.length, suelto, 4);
    for (let k = 0; k < montones; k++) {
      oro = apilar(oro, cerca[k]!, Math.floor(suelto / montones) + (k < suelto % montones ? 1 : 0));
    }
  }

  for (const g of golpeados) {
    for (const id of g.por) if (id !== g.jugador) jugadores.find((o) => o.id === id)!.oro += g.botin;
  }
  movimientos.forEach((m, i) => (m.oroTrasBombas = jugadores[i]!.oro));
  const oroTrasBombas = oro;

  /* guardar: recién acá, así el que va a la carpa se arriesga a que lo esperen */
  const guardados: Resolucion['guardados'] = [];
  for (const j of jugadores) {
    if (!estado.carpa || !igual(j.pos, estado.carpa) || j.oro === 0) continue;
    guardados.push({ jugador: j.id, cuanto: j.oro });
    j.guardado += j.oro;
    j.oro = 0;
  }

  /* sube el agua */
  let nivel = estado.nivel;
  let agua: Agua | null = null;
  if (subeElAgua(estado.turno)) {
    nivel += 1;
    const seco = { ...estado, nivel };
    oro = oro.filter((o) => adentro(seco, o));
    const mojados: Agua['mojados'] = [];
    for (const j of jugadores) {
      if (adentro(seco, j.pos)) continue;
      const cuanto = Math.ceil(j.oro / 2);
      j.oro -= cuanto;
      j.stats.mojado += cuanto;
      // Vuelve a la orilla más cercana, de ser posible sin caerle encima a nadie.
      const vacias = libres(seco, [...jugadores.map((o) => o.pos), ...oro, ...(estado.carpa ? [estado.carpa] : [])]);
      const orillas = rng.barajar(vacias.length > 0 ? vacias : pisables(seco));
      j.pos = orillas.reduce((a, b) => (distancia(b, j.pos) < distancia(a, j.pos) ? b : a));
      mojados.push({ jugador: j.id, cuanto, hasta: j.pos });
    }
    agua = { nivel, mojados };
  }

  const resolucion: Resolucion = {
    movimientos,
    choques,
    bombas,
    golpeados,
    guardados,
    agua,
    oroPrevio,
    oroTrasBombas,
    cofre: estado.cofre,
    carpa: estado.carpa,
  };
  return listo(
    {
      ...estado,
      fase: 'resolver',
      jugadores,
      oro,
      nivel,
      cofre: null,
      carpa: guardados.length > 0 ? null : estado.carpa,
      resolucion,
    },
    momentos(resolucion).fin,
  );
}
