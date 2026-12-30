/**
 * La partida, con la forma que entiende el servidor: (estado, comando) → (estado, efectos).
 *
 *   calienta → jugando → final ⟲ revancha
 *
 * No sabe de sockets ni de relojes: pide un pulso atrás del otro y el servidor contesta
 * cada uno con `vencio_fase`. Las reglas están en `partida.ts`. A diferencia de otros
 * juegos, el estado se modifica en el lugar: copiarlo 60 veces por segundo no le sirve a nadie.
 */

import { repartir, type Aspecto } from './aspecto.js';
import { PULSOS, PULSO_MS, type Direccion } from './fisica.js';
import { Partida, vale, type Aviso } from './partida.js';
import type { JugadorId } from './protocolo.js';

const seg = (s: number) => Math.round(s * PULSOS);

/** En segundos. */
export const ESPERAS = {
  /** Para probar los botones antes de que corra el fuego. */
  calienta: 12,
  /** En la revancha ya los conocen. */
  revancha: 5,
  /** El celu avisa una vez por segundo que sigue ahí. Sin eso, primero deja de correr y después sale de la terraza. */
  seFrena: 2.5,
  ausente: 4,
  /** Si no queda nadie, no tiene sentido seguir. */
  nadie: 60,
  /** Cuándo se puede arrancar la revancha sin los que no contestaron. */
  sinEsperar: 10,
} as const;

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  /** Falta si no eligió. */
  aspecto?: Aspecto;
}

/** Lo último que le pasó a uno, para su celu. `n` crece: así se nota que es nuevo. */
export interface Paso {
  n: number;
  que: 'cayo' | 'atras' | 'revento' | 'guardo' | 'picotazo' | 'siguio' | 'pase';
  cuantas: number;
  /** El nombre de quién se lo hizo o, en el picotazo, qué lo golpeó. */
  por: string;
}

export interface Asiento {
  id: JugadorId;
  nombre: string;
  aspecto: Aspecto;
  /** Cuándo se supo algo de su celu por última vez. */
  oyo: number;
  /** Se fue a mitad de partida. */
  afuera: boolean;
  paso: Paso | null;
}

export type Fase = 'calienta' | 'jugando' | 'final';

export interface EstadoPartida {
  fase: Fase;
  paso: number;
  partida: Partida;
  /** El lugar en la lista es su número en la terraza. */
  asientos: Asiento[];
  /** Pulsos desde que empezó. */
  reloj: number;
  /** Pulsos de calentamiento que quedan. */
  arranca: number;
  /** Pulsos seguidos sin nadie. */
  vacia: number;
  /** Lo que pasó en este pulso. */
  avisos: Aviso[];
  /** Si en este pulso cambió la mesa o las cuentas: son grandes y no viajan siempre. */
  cambioMesa: boolean;
  cambioCuentas: boolean;
  /** Lo último que se le contó a cada pantalla, para comparar. */
  dicho: { mesa: string; cuentas: string; celus: string };
  otraVez: JugadorId[];
  idos: JugadorId[];
  sinEsperar: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  /** Para dónde corre. También es el aviso de que el celu sigue ahí. */
  | { t: 'ir'; jugador: JugadorId; v: Direccion }
  | { t: 'saltar' | 'tirar'; jugador: JugadorId }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  | { t: 'abandona'; jugador: JugadorId }
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

export type Efecto = { t: 'agendar'; enMs: number; compas?: true } | { t: 'publicar'; a?: 'tv' };
export type MotivoRechazo = 'fuera_de_fase' | 'jugador_desconocido' | 'pocos_jugadores' | 'sin_partida';
export type Resultado = { ok: true; estado: EstadoPartida; efectos: Efecto[] } | { ok: false; motivo: MotivoRechazo };

const rechazo = (motivo: MotivoRechazo): Resultado => ({ ok: false, motivo });
const listo = (estado: EstadoPartida, ...efectos: Efecto[]): Resultado => ({ ok: true, estado, efectos });
const PUBLICAR: Efecto = { t: 'publicar' };
const PULSO: Efecto = { t: 'agendar', enMs: PULSO_MS, compas: true };

export function reducir(e: EstadoPartida | null, c: Comando): Resultado {
  if (c.t === 'empezar') {
    if (c.jugadores.length === 0) return rechazo('pocos_jugadores');
    return arrancar(c.jugadores, ESPERAS.calienta, 0);
  }
  if (e === null) return rechazo('sin_partida');

  if (c.t === 'vencio_fase') {
    if (e.fase !== 'final') return pulso(e);
    e.sinEsperar = true;
    return listo(e, PUBLICAR);
  }

  const n = e.asientos.findIndex((a) => a.id === c.jugador && !a.afuera);
  if (n < 0) return rechazo('jugador_desconocido');

  switch (c.t) {
    case 'ir':
    case 'saltar':
    case 'tirar': {
      // El dedo sigue apoyado cuando termina: no es un error de nadie.
      if (e.fase === 'final') return listo(e);
      e.asientos[n]!.oyo = e.reloj;
      if (!e.partida.jugadores.find((j) => j.n === n)!.conectado) e.partida.conecta(n, true);
      if (c.t === 'ir') e.partida.mueve(n, c.v);
      else if (c.t === 'saltar') e.partida.salta(n);
      else e.partida.tira(n);
      return listo(e);
    }
    case 'abandona':
      if (e.fase === 'final') return rechazo('fuera_de_fase');
      e.asientos[n]!.afuera = true;
      e.partida.sale(n);
      return listo(e, PUBLICAR);
    case 'revancha': {
      if (e.fase !== 'final') return rechazo('fuera_de_fase');
      if (c.jugadores.length === 0) return rechazo('pocos_jugadores');
      const primero = e.otraVez.length === 0;
      if (!e.otraVez.includes(c.jugador)) e.otraVez.push(c.jugador);
      if ((c.forzar && e.sinEsperar) || estanTodos(e, c.jugadores)) return arrancar(c.jugadores, ESPERAS.revancha, e.paso);
      return primero ? listo(e, { t: 'agendar', enMs: ESPERAS.sinEsperar * 1000 }, PUBLICAR) : listo(e, PUBLICAR);
    }
    case 'se_fue':
      if (e.fase !== 'final') return rechazo('fuera_de_fase');
      e.idos.push(c.jugador);
      e.otraVez = e.otraVez.filter((id) => id !== c.jugador);
      // Si solo faltaba esa persona, arranca.
      return e.otraVez.length > 0 && estanTodos(e, c.jugadores) ? arrancar(c.jugadores, ESPERAS.revancha, e.paso) : listo(e, PUBLICAR);
  }
}

/** Quienes jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida): JugadorId[] =>
  e.asientos.filter((a) => !a.afuera && !e.otraVez.includes(a.id) && !e.idos.includes(a.id)).map((a) => a.id);

const estanTodos = (e: EstadoPartida, mesa: Participante[]) => faltanVotar(e).every((id) => !mesa.some((p) => p.id === id));

function arrancar(jugadores: Participante[], calienta: number, paso: number): Resultado {
  const partida = new Partida();
  jugadores.forEach((j, n) => partida.entra(n, j.nombre));
  const aspectos = repartir(jugadores.map((j) => j.aspecto));
  const e: EstadoPartida = {
    fase: 'calienta',
    paso: paso + 1,
    partida,
    asientos: jugadores.map(({ id, nombre }, n) => ({ id, nombre, aspecto: aspectos[n]!, oyo: 0, afuera: false, paso: null })),
    reloj: 0,
    arranca: seg(calienta),
    vacia: 0,
    avisos: [],
    cambioMesa: true,
    cambioCuentas: true,
    dicho: { mesa: '', cuentas: '', celus: '' },
    otraVez: [],
    idos: [],
    sinEsperar: false,
  };
  return listo(e, { t: 'agendar', enMs: PULSO_MS }, PUBLICAR);
}

function pulso(e: EstadoPartida): Resultado {
  const p = e.partida;
  e.reloj += 1;
  e.avisos = [];
  for (const j of p.jugadores) {
    const callado = e.reloj - e.asientos[j.n]!.oyo;
    if (callado === seg(ESPERAS.seFrena)) p.mueve(j.n, 0);
    if (callado === seg(ESPERAS.ausente)) p.conecta(j.n, false);
  }
  const hayGente = p.presentes().length > 0;
  e.vacia = hayGente ? 0 : e.vacia + 1;
  if (e.fase === 'calienta') {
    e.arranca = Math.max(0, e.arranca - 1);
    if (e.arranca === 0 && hayGente) {
      e.avisos.push(...p.empezar());
      e.fase = 'jugando';
      e.paso += 1;
    }
  }
  e.avisos.push(...(e.vacia >= seg(ESPERAS.nadie) ? p.rendirse() : p.pulso()));
  for (const a of e.avisos) anotar(e, a);
  if (p.fase === 'gano' || p.fase === 'perdio') {
    e.fase = 'final';
    e.paso += 1;
    return listo(e, PUBLICAR);
  }

  // Una vez por segundo va todo igual: así se entera una tele que recién se suma.
  const todo = e.reloj % PULSOS === 0;
  const mesa = claveMesa(e);
  const cuentas = `${p.quedan.size}|${p.guardadas}|${p.tanque}`;
  const celus = JSON.stringify(e.asientos.map((a, n) => [e.fase, a.paso?.n, deCelu(e, n)]));
  e.cambioMesa = todo || mesa !== e.dicho.mesa;
  e.cambioCuentas = todo || cuentas !== e.dicho.cuentas;
  const avisar = celus !== e.dicho.celus;
  e.dicho = { mesa, cuentas, celus };
  return listo(e, PULSO, avisar ? PUBLICAR : { t: 'publicar', a: 'tv' });
}

function claveMesa({ partida: p }: EstadoPartida): string {
  const { terrazas, muros, reja } = p.escena;
  return JSON.stringify([p.fase, p.jugadores.map((j) => j.n), terrazas, muros.map((m) => m.cajon.alto), reja?.dura, p.empanadas.length]);
}

/** Lo que muestra el celu de cada uno. */
export function deCelu({ partida: p }: EstadoPartida, n: number) {
  const j = p.jugadores.find((x) => x.n === n);
  if (j === undefined) return null;
  let banca = 0;
  for (let abajo = n, o; banca < 10 && (o = p.jugadores.find((x) => x.conectado && x.cuerpo.sobre === abajo)); abajo = o.n) banca += 1;
  return { burbuja: j.cuerpo.burbuja, banca, lleva: j.lleva, vale: vale(j), llego: j.llego };
}

/** Lo que le importa a una sola persona, para que se lo diga su celu. */
function anotar(e: EstadoPartida, a: Aviso): void {
  if (a.t !== 'cayo' && a.t !== 'atras' && a.t !== 'revento' && a.t !== 'guardo' && a.t !== 'picotazo' && a.t !== 'siguio' && a.t !== 'pase') return;
  const suyo = e.asientos[a.n]!;
  suyo.paso = {
    n: (suyo.paso?.n ?? 0) + 1,
    que: a.t,
    cuantas: 'cuantas' in a ? a.cuantas : 'vale' in a ? a.vale : 0,
    por: 'por' in a ? e.asientos[a.por]!.nombre : 'de' in a ? a.de : '',
  };
}
