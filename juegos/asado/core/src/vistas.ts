/**
 * Lo que ve cada pantalla. La tele recibe un `cuadro` por pulso y, solo cuando cambian, la
 * `mesa` (el recorrido y quiénes son) y las `cuentas`. Los celulares reciben lo suyo cuando
 * les pasa algo.
 */

import type { Aspecto } from './aspecto.js';
import { PULSOS, type Cuerpo, type Direccion, type Escena } from './fisica.js';
import { TIEMPOS, vale, type Aviso, type FaseTerraza, type Premio } from './partida.js';
import { deCelu, faltanVotar, type EstadoPartida, type Fase, type Paso } from './maquina.js';
import type { JugadorId } from './protocolo.js';
import type { Punto } from './terraza.js';

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

/** Lo justo para que la tele siga la cuenta. */
export type Linea = [
  n: number, x: number, y: number, vx: number, vy: number, dir: Direccion, suelo: 0 | 1, aire: number, salto: 0 | 1,
  pide: number, pasada: number, sobre: number, burbuja: 0 | 1, lleva: number, inmune: number,
  /** Lo que valen, y qué parte del tiempo de guardar lleva quieto, de 0 a 100. */
  vale: number, guardando: number,
];

export type LineaTiro = [id: number, x: number, y: number, vx: number, vy: number];

export interface Cuadro {
  k: number;
  /** Pulsos de fuego que quedan. */
  f: number;
  /** Pulsos de calentamiento que quedan. */
  arranca: number;
  cam: number;
  v: number;
  /** Pulsos desde que se armó la terraza: de acá salen las palomas y los andamios. */
  tick: number;
  /** Por cada pared, dónde está el cajón y si ya hay soga. */
  m: [caj: number, soga: 0 | 1][];
  reja: number;
  pisadas: number[];
  espantadas: number[];
  j: Linea[];
  /** Las empanadas en el aire. Casi siempre falta. */
  t?: LineaTiro[];
}

export const cuerpoDe = ([n, x, y, vx, vy, dir, suelo, aire, salto, pide, , sobre, burbuja, , inmune]: Linea): Cuerpo =>
  ({ n, x, y, vx, vy, dir, suelo: suelo === 1, aire, salto: salto === 1, pide, sobre, burbuja: burbuja === 1, inmune });

/** La escena como estaba en ese cuadro, en una copia que se puede avanzar. */
export const escenaDe = (base: Escena, c: Cuadro): Escena => ({
  ...base,
  tick: c.tick,
  camara: c.cam,
  pisadas: [...c.pisadas],
  espantadas: [...c.espantadas],
  muros: base.muros.map((m, i) => ({ ...m, soga: c.m[i]![1] === 1, cajon: { x: c.m[i]![0], alto: m.cajon.alto } })),
  reja: base.reja === null ? null : { ...base.reja, queda: c.reja },
});

export interface Mesa {
  fase: FaseTerraza;
  gente: { n: number; nombre: string; aspecto: Aspecto }[];
  escena: Escena;
  empanadas: Punto[];
  metas: number[];
}

export interface Cuentas {
  quedan: number[];
  guardadas: number;
  tanque: number;
}

export interface Voto {
  otraVez: JugadorId[];
  faltan: JugadorId[];
  sinEsperar: boolean;
}

export interface VistaTV {
  paso: number;
  cuadro: Cuadro;
  /** Lo que pasó en este pulso. Casi siempre falta. */
  avisos?: Aviso[];
  mesa?: Mesa;
  cuentas?: Cuentas;
  final?: { estrellas: number; faltaron: number[]; premios: Premio[]; quierenOtra: string[]; faltanVotar: number };
}

export interface VistaJugador {
  fase: Fase;
  jugadores: { id: JugadorId; nombre: string; aspecto: Aspecto }[];
  yo: { id: JugadorId; n: number; burbuja: boolean; banca: number; lleva: number; vale: number; llego: boolean; paso: Paso | null };
  final: { gano: boolean; faltaron: boolean; estrellas: number; guardadas: number; premio: Premio | null; voto: Voto } | null;
}

const mil = (v: number) => Math.round(v * 1000) / 1000;

function cuadro({ partida: p, reloj, arranca }: EstadoPartida): Cuadro {
  const e = p.escena;
  return {
    k: reloj, f: p.fuego, arranca, cam: mil(e.camara), v: mil(p.camaraV), tick: e.tick,
    m: e.muros.map((m) => [mil(m.cajon.x), m.soga ? 1 : 0]), reja: e.reja?.queda ?? 0, pisadas: e.pisadas, espantadas: e.espantadas,
    ...(p.tiros.length > 0 ? { t: p.tiros.map((t): LineaTiro => [t.id, mil(t.x), mil(t.y), mil(t.vx), mil(t.vy)]) } : {}),
    j: p.presentes().map((j): Linea => {
      const c = j.cuerpo;
      return [
        j.n, mil(c.x), mil(c.y), mil(c.vx), mil(c.vy), c.dir, c.suelo ? 1 : 0, c.aire, c.salto ? 1 : 0, c.pide, j.pasada, c.sobre,
        c.burbuja ? 1 : 0, j.lleva, c.inmune, vale(j), Math.min(100, Math.round((j.guardando / PULSOS / TIEMPOS.guardar) * 100)),
      ];
    }),
  };
}

const voto = (e: EstadoPartida): Voto => ({ otraVez: e.otraVez, faltan: faltanVotar(e), sinEsperar: e.sinEsperar });
const nombreDe = (e: EstadoPartida, id: JugadorId) => e.asientos.find((a) => a.id === id)!.nombre;

export function proyectarTV(e: EstadoPartida, _ctx: Contexto): VistaTV {
  const p = e.partida;
  const esFinal = e.fase === 'final';
  return {
    paso: e.paso,
    cuadro: cuadro(e),
    ...(e.avisos.length > 0 ? { avisos: e.avisos.filter((a) => a.t !== 'perdido') } : {}),
    ...(esFinal || e.cambioMesa
      ? { mesa: { fase: p.fase, gente: p.jugadores.map(({ n, nombre }) => ({ n, nombre, aspecto: e.asientos[n]!.aspecto })), escena: p.escena, empanadas: p.empanadas, metas: p.metas() } }
      : {}),
    ...(esFinal || e.cambioCuentas ? { cuentas: { quedan: [...p.quedan], guardadas: p.guardadas, tanque: p.tanque } } : {}),
    ...(esFinal
      ? {
          final: {
            estrellas: p.estrellas(), faltaron: p.faltaron, premios: p.premios,
            quierenOtra: e.otraVez.map((id) => nombreDe(e, id)), faltanVotar: faltanVotar(e).length,
          },
        }
      : {}),
  };
}

export function proyectarJugador(e: EstadoPartida, id: JugadorId, _ctx: Contexto): VistaJugador | null {
  const n = e.asientos.findIndex((a) => a.id === id);
  const mio = n < 0 ? null : deCelu(e, n);
  if (mio === null) return null;
  const p = e.partida;
  return {
    fase: e.fase,
    jugadores: e.asientos.filter((a) => !a.afuera).map(({ id, nombre, aspecto }) => ({ id, nombre, aspecto })),
    yo: { id, n, ...mio, paso: e.asientos[n]!.paso },
    final:
      e.fase !== 'final'
        ? null
        : {
            gano: p.fase === 'gano', faltaron: p.faltaron.length > 0, estrellas: p.estrellas(), guardadas: p.guardadas,
            premio: p.premios.find((x) => x.n === n) ?? null, voto: voto(e),
          },
  };
}
