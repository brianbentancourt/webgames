/** El estado completo de una partida. Lo tiene solo el servidor. */

import type { Aspecto } from '@asado/core';
import type { Pelicula } from './tablero.js';

export type JugadorId = string;

export interface Punto {
  x: number;
  y: number;
}
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const MINIJUEGOS = {
  sumo: { emoji: '🤼', nombre: 'Sumo en la terraza', linea: 'Tiralos de la terraza. Se va achicando.', gana: 'Gana el último en pie' },
  papa: { emoji: '🥔', nombre: 'La papa caliente', linea: 'Pasala de un empujón antes de que explote.', gana: 'Gana el último en pie' },
  manotazo: { emoji: '🌭', nombre: 'Manotazo a la parrilla', linea: 'Llevá chorizos a tu plato. Si te empujan, se te caen.', gana: 'Gana el que junta más' },
  pelotazo: { emoji: '🥎', nombre: 'Rebote a pelotazos', linea: 'El botón tira una pelota que rebota. Dale a alguien.', gana: 'Directo suma 1, de rebote 2' },
  bondi: { emoji: '🚌', nombre: 'Se llenó el bondi', linea: 'Subite antes de que arranque. Si está lleno, sacá a alguien.', gana: 'Gana el que más viajes hace' },
  carpincho: { emoji: '🦫', nombre: 'El carpincho suelto', linea: 'Agarralo y que no te lo saquen.', gana: 'Gana el que más tiempo lo tiene' },
} as const;
export type MinijuegoId = keyof typeof MINIJUEGOS;

/** En estos nadie queda afuera: gana quien más junta. */
export const porPuntos = (m: MinijuegoId) => m !== 'sumo' && m !== 'papa';

export const OBJETOS = {
  guante: { emoji: '🥊', nombre: 'Guante', que: 'manda a alguien 3 casilleros atrás', aAlguien: true },
  gancho: { emoji: '🪝', nombre: 'Gancho', que: 'cambiás de lugar con quien quieras', aAlguien: true },
  banana: { emoji: '🍌', nombre: 'Banana', que: 'queda donde estás y frena al primero que pase', aAlguien: false },
  escudo: { emoji: '🛡️', nombre: 'Escudo', que: 'esta ronda no te hacen nada', aAlguien: false },
  zapatillas: { emoji: '👟', nombre: 'Zapatillas', que: '3 pasos más', aAlguien: false },
} as const;
export type ObjetoId = keyof typeof OBJETOS;

/** `tablero`: seis rondas con copas y objetos. `corta`: tres minijuegos y listo. */
export type Modo = 'tablero' | 'corta';

/** Lo que cada uno elige en el celu. */
export interface Jugada {
  destino: number;
  objeto: ObjetoId | null;
  /** A quién va el objeto. */
  a: number | null;
  /** A quién va la maldad, si termina en ese casillero. */
  para: number | null;
}

export const MALDADES = {
  cabezon: { emoji: '🎈', nombre: 'Cabezón', que: 'es enorme y no hay cómo errarle' },
  jabon: { emoji: '🧼', nombre: 'Jabón', que: 'patina y le cuesta frenar' },
  fideo: { emoji: '🍝', nombre: 'Fideo', que: 'empuja con la mitad de la fuerza' },
  pegame: { emoji: '📌', nombre: 'Pegame', que: 'el primero que lo empuja se lleva un premio' },
  al_reves: { emoji: '🙃', nombre: 'Al revés', que: 'tiene la palanca al revés 10 segundos' },
} as const;
export type Maldad = keyof typeof MALDADES;

/** Lo que tiene apretado cada celular. */
export interface Mando extends Punto {
  /** Pulso hasta el que vale el último toque del botón. */
  toque: number;
  /** Pulso en el que llegó lo último. */
  ultimo: number;
}

/** En qué anda un bot. */
export interface Mente extends Punto {
  /** Pulso en el que vuelve a mirar qué pasa. */
  repiensa: number;
  /** Pulso desde el que se anima a empujar. */
  empuja: number;
}

/** Lo último que le pasó, para que el celular lo diga y vibre. */
export interface Aviso {
  n: number;
  t: 'pegue' | 'me_pegaron' | 'cai' | 'papa' | 'zafe' | 'explote' | 'guarde' | 'solte' | 'pelotazo' | 'subi' | 'agarre' | 'perdi';
  texto: string;
}

export interface Jugador extends Punto {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  aspecto: Aspecto;
  /** Con tablero, las copas. */
  puntos: number;
  /** Los del último minijuego, y en qué puesto salió. */
  enRonda: number;
  puesto: number;

  /** `cayendo`: todavía no es paloma. `fuera`: su celu calla. */
  en: 'pista' | 'cayendo' | 'paloma' | 'fuera';
  dormido: boolean;
  vx: number;
  vy: number;
  /** Hacia dónde mira, en radianes. */
  a: number;
  /** Todo esto, en pulsos que faltan. */
  arranque: number;
  recarga: number;
  aturdido: number;
  patina: number;
  vuelve: number;
  /** El último que lo empujó, y hasta qué pulso es culpa suya. */
  culpa: { de: number; hasta: number } | null;

  /** Chorizos encima: cuánto vale cada uno. */
  carga: number[];
  /** Lo que juntó en este minijuego: chorizos, pelotazos, viajes o segundos. */
  guardados: number;
  /** Pulsos con el carpincho. */
  tiempo: number;
  /** Pulsos en los que no le entra otro pelotazo. */
  inmune: number;
  /** En qué bondi está y desde qué pulso. */
  arriba: { cual: number; desde: number } | null;

  /** Su casillero, los pasos que ganó, lo que lleva y lo que eligió hacer. */
  pos: number;
  pasos: number;
  objetos: ObjetoId[];
  jugada: Jugada | null;

  maldad: Maldad | null;
  mando: Mando;
  mente: Mente;
  aviso: Aviso | null;
  stats: { empujones: number; tirados: number; solo: number; papas: number; chorizos: number; palomazos: number; pelotazos: number; viajes: number; carpincho: number; copas: number; maltratos: number };
}

export interface Papa {
  id: number;
  /** Asiento del que la tiene. */
  quien: number;
  /** A quién no se le puede devolver, y hasta qué pulso. */
  veda: { quien: number; hasta: number } | null;
}
export interface Charco extends Punto {
  id: number;
  de: number;
  hasta: number;
}
export interface Chorizo extends Punto {
  id: number;
  vale: number;
  /** Desde qué pulso se puede agarrar: el que se cae no vuelve en el acto a la misma mano. */
  desde: number;
}

export interface Pelota extends Punto {
  id: number;
  de: number;
  vx: number;
  vy: number;
  rebotes: number;
  edad: number;
}
export interface Bondi {
  id: number;
  rect: Rect;
  entran: number;
}
export interface Carpincho extends Punto {
  id: number;
  vx: number;
  vy: number;
  quien: number | null;
  veda: { quien: number; hasta: number } | null;
}

/** Lo que pasó en un pulso. La tele le pone ruido y humo. */
export type Suceso = Punto &
  (
    | { t: 'arranca' | 'agarra' | 'resbala' | 'vuelve' | 'explota' | 'dormido'; quien: number }
    | { t: 'golpe'; quien: number; de: number; pegame: boolean }
    | { t: 'cayo'; quien: number; de: number | null }
    | { t: 'papa'; quien: number; de: number }
    | { t: 'guarda'; quien: number; vale: number }
    | { t: 'solto'; quien: number; cuantos: number }
    | { t: 'charco'; de: number }
    | { t: 'aviso_borde' | 'dorado' | 'papas' }
    | { t: 'derrumbe'; borde: Rect }
    | { t: 'tira'; de: number }
    | { t: 'pica' | 'rompe' | 'bondi' }
    | { t: 'pelotazo'; quien: number; de: number; vale: number }
    | { t: 'viaja'; quien: number; vale: number }
    | { t: 'arranco'; bondi: Rect; id: number }
    | { t: 'carpincho'; quien: number }
    | { t: 'escapa'; quien: number }
  );

/**
 * practica → listos → jugando ⟲ → fin → tabla ─┬─→ maldad → practica (otro minijuego)
 *                                              ├─→ elegir → camino → practica, con tablero
 *                                              └─→ final
 * Con tablero, si al terminar empatan arriba: desempate → listos → jugando → fin → final.
 */
export type Fase = 'practica' | 'listos' | 'jugando' | 'fin' | 'tabla' | 'maldad' | 'elegir' | 'camino' | 'desempate' | 'final';

export interface EstadoPartida {
  semilla: string;
  revancha: number;
  modo: Modo;
  fase: Fase;
  /** Sube en cada cambio de fase; los clientes lo usan para animar. */
  paso: number;
  orden: MinijuegoId[];
  /** Cuál de `orden` toca. */
  ronda: number;
  tick: number;
  /** Pulsos que lleva y que le quedan a la práctica o al minijuego. */
  van: number;
  quedan: number;
  jugadores: Jugador[];
  /** Asientos en el orden en que perdieron. Los del mismo pulso van juntos. */
  caidos: number[][];

  /** Dónde se puede pisar. */
  suelo: Rect;
  /** El borde que titila, y los pulsos que faltan para que se caiga. */
  borde: { rect: Rect; falta: number } | null;
  /** Qué lados se van a caer, en orden. */
  lados: ('n' | 's' | 'e' | 'o')[];
  charcos: Charco[];

  papas: Papa[];
  /** Pulsos hasta que explotan, y cuántos eran. Sin papas, los que faltan para que salgan otras. */
  mecha: number;
  mechaEntera: number;

  chorizos: Chorizo[];
  proximoChorizo: number;
  /** El plato de cada asiento. */
  platos: Punto[];

  /** El de Rebote, con sus letras. Vacío en los otros minijuegos. */
  mapa: string;
  pelotas: Pelota[];
  /** Los que están en la parada, y los pulsos que faltan para que arranquen. Sin bondis, para que lleguen. */
  bondis: Bondi[];
  salen: number;
  viaje: number;
  carpinchos: Carpincho[];

  /** Casilleros con copa y con banana. */
  copas: number[];
  bananas: number[];
  pelicula: Pelicula | null;
  /** Los que juegan el sumo final, y quiénes lo ganaron. */
  desempate: number[] | null;
  campeones: number[];

  maldad: { de: number; para: number; opciones: Maldad[]; elegida: Maldad | null } | null;

  sucesos: Suceso[];
  serie: number;
  /** A quién le cambió algo en este pulso, además de los que se mueven. */
  cambio: 'nada' | 'tele' | 'todos';
  otraVez: JugadorId[];
  idos: JugadorId[];
  sinEsperar: boolean;
}

export const jugando = (j: Jugador) => j.en === 'pista';
export const tienePapa = (e: EstadoPartida, i: number) => e.papas.some((p) => p.quien === i);
export const elMinijuego = (e: EstadoPartida): MinijuegoId => (e.desempate !== null ? 'sumo' : e.orden[e.ronda]!);
export const tieneCarpincho = (e: EstadoPartida, i: number) => e.carpinchos.some((c) => c.quien === i);
export const conTablero = (e: EstadoPartida) => e.modo === 'tablero';
export const esUltimo = (e: EstadoPartida) => e.ronda >= e.orden.length - 1;
/** Con paredes nadie se cae: se rebota. */
export const conParedes = (m: MinijuegoId) => m !== 'sumo';
