/**
 * Lo que ve cada pantalla. El servidor proyecta el estado y lo manda entero en
 * cada transición; los clientes pintan y no calculan reglas.
 *
 * Todo es público (posiciones, oro, quién tiene bomba) menos una cosa: adónde va
 * cada uno y dónde tira, hasta que se resuelve.
 */

import { REGLAS } from './config.js';
import type { EstadoPartida, Fase, Jugada, Jugador, Pila, Pos, Resolucion } from './estado.js';
import type { JugadorId } from './ids.js';
import { casillasAlcanzables } from './mapa.js';
import { subeElAgua } from './maquina.js';
import { momentos } from './momentos.js';
import { premios, ranking, type Premio, type Puesto } from './premios.js';

/** El personaje de cada asiento: el mismo en la tele y en la mano. */
const PERSONAJES = [
  { emoji: '🦊', color: '#ff7a3c' },
  { emoji: '🐸', color: '#5fc45a' },
  { emoji: '🐙', color: '#e0559b' },
  { emoji: '🐧', color: '#3fa9f5' },
  { emoji: '🐷', color: '#ff9fb0' },
  { emoji: '🦁', color: '#f2c233' },
  { emoji: '🐵', color: '#b9855a' },
  { emoji: '🐼', color: '#d8dee9' },
  { emoji: '🦄', color: '#a877f0' },
  { emoji: '🐢', color: '#2fbfa7' },
] as const;

export const personaje = (asiento: number) => PERSONAJES[asiento % PERSONAJES.length]!;

export interface Contexto {
  restanteMs: number | null;
  conectados?: ReadonlySet<JugadorId>;
}

export interface JugadorVista {
  id: JugadorId;
  nombre: string;
  asiento: number;
  bot: boolean;
  /** Lo que lleva encima y lo que ya dejó en la carpa. */
  oro: number;
  guardado: number;
  pos: Pos;
  /** Ya tocó algo. No dice qué. */
  eligio: boolean;
  bombaLista: boolean;
  conectado: boolean;
}

export interface TableroVista {
  ancho: number;
  alto: number;
  rocas: Pos[];
  /** Anillos del borde bajo el agua. */
  nivel: number;
  /** Este turno, al final, se inunda un anillo más. */
  subeAgua: boolean;
  carpa: Pos | null;
  oro: Pila[];
  /** Cae acá al final del turno. */
  cofre: Pila | null;
}

interface VistaComun extends TableroVista {
  fase: Fase;
  paso: number;
  turno: number;
  turnos: number;
  restanteMs: number | null;
  jugadores: JugadorVista[];
}

export interface VistaTV extends VistaComun {
  resolucion: Resolucion | null;
  final: { ranking: Puesto[]; premios: Premio[] } | null;
}

export interface Resumen {
  /** Oro que levantó o robó, neto de lo que le sacaron en un choque. */
  ganado: number;
  /** Lo volaron: cuánto perdió y quiénes. `null` si no le cayó nada. */
  volado: { cuanto: number; por: string[] } | null;
  /** A quiénes agarró su bomba y cuánto oro le quedó. */
  pegue: { a: string[]; botin: number } | null;
  guardado: number;
  /** Lo que se llevó el agua. `null` si no se mojó. */
  mojado: number | null;
  /** Cuándo contarlo: antes, la tele todavía no lo mostró. */
  enMs: number;
}

export interface VistaJugador extends VistaComun {
  yo: {
    id: JugadorId;
    jugada: Jugada | null;
    /** Adónde puedo ir corriendo, y adónde si además tiro bomba. */
    correr: Pos[];
    conBomba: Pos[];
  };
  /** Qué me pasó en este turno. */
  resumen: Resumen | null;
  final: { puesto: number; de: number; premios: string[] } | null;
}

const vistaJugadores = (estado: EstadoPartida, ctx: Contexto): JugadorVista[] =>
  estado.jugadores.map((j, asiento) => ({
    id: j.id,
    nombre: j.nombre,
    asiento,
    bot: j.bot,
    oro: j.oro,
    guardado: j.guardado,
    pos: j.pos,
    eligio: estado.fase === 'elegir' && (j.bot || j.jugada !== null),
    bombaLista: (estado.fase === 'elegir' ? estado.turno : estado.turno + 1) >= j.bombaDesde,
    conectado: j.bot || (ctx.conectados?.has(j.id) ?? true),
  }));

const comun = (estado: EstadoPartida, ctx: Contexto): VistaComun => ({
  fase: estado.fase,
  paso: estado.paso,
  turno: estado.turno,
  turnos: REGLAS.turnos,
  restanteMs: ctx.restanteMs,
  ancho: estado.ancho,
  alto: estado.alto,
  rocas: estado.rocas,
  nivel: estado.nivel,
  subeAgua: estado.fase === 'elegir' && subeElAgua(estado.turno),
  carpa: estado.carpa,
  oro: estado.oro,
  cofre: estado.cofre,
  jugadores: vistaJugadores(estado, ctx),
});

export function proyectarTV(estado: EstadoPartida, ctx: Contexto): VistaTV {
  return {
    ...comun(estado, ctx),
    resolucion: estado.fase === 'resolver' ? estado.resolucion : null,
    final: estado.fase === 'final' ? { ranking: ranking(estado), premios: premios(estado) } : null,
  };
}

function resumenDe(estado: EstadoPartida, yo: Jugador): VistaJugador['resumen'] {
  const r = estado.resolucion;
  if (estado.fase !== 'resolver' || r === null) return null;
  const mov = r.movimientos.find((m) => m.jugador === yo.id);
  if (!mov) return null;
  const nombre = (id: JugadorId) => estado.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const golpe = r.golpeados.find((g) => g.jugador === yo.id);
  const victimas = r.golpeados.filter((g) => g.jugador !== yo.id && g.por.includes(yo.id));
  return {
    ganado: mov.oroTrasMover - mov.oroAntes,
    volado: golpe ? { cuanto: golpe.cuanto, por: golpe.por.map((id) => (id === yo.id ? 'vos' : nombre(id))) } : null,
    pegue:
      victimas.length > 0
        ? { a: victimas.map((g) => nombre(g.jugador)), botin: victimas.reduce((s, g) => s + g.botin, 0) }
        : null,
    guardado: r.guardados.find((g) => g.jugador === yo.id)?.cuanto ?? 0,
    mojado: r.agua?.mojados.find((m) => m.jugador === yo.id)?.cuanto ?? null,
    enMs: momentos(r).contado,
  };
}

export function proyectarJugador(estado: EstadoPartida, id: JugadorId, ctx: Contexto): VistaJugador | null {
  const yo = estado.jugadores.find((j) => j.id === id);
  if (yo === undefined) return null;
  const eligiendo = estado.fase === 'elegir';

  let final: VistaJugador['final'] = null;
  if (estado.fase === 'final') {
    const puestos = ranking(estado);
    final = {
      puesto: puestos.find((p) => p.jugador === id)?.puesto ?? puestos.length,
      de: puestos.length,
      premios: premios(estado)
        .filter((p) => p.jugadores.includes(id))
        .map((p) => p.titulo),
    };
  }

  return {
    ...comun(estado, ctx),
    yo: {
      id,
      jugada: yo.jugada,
      correr: eligiendo ? casillasAlcanzables(estado, yo.pos, false) : [],
      conBomba: eligiendo && estado.turno >= yo.bombaDesde ? casillasAlcanzables(estado, yo.pos, true) : [],
    },
    resumen: resumenDe(estado, yo),
    final,
  };
}
