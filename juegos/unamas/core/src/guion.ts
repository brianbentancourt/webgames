/**
 * El servidor manda el reparto ya resuelto y la tele lo cuenta de a una cosa por
 * vez. Para eso deshace, de atrás para adelante, lo que todavía no mostró: si no,
 * los puntos, los sellos y las cartas robadas se adelantan a la jugada.
 */

import { esAtaque, type Carta } from './cartas.js';
import { TIEMPOS } from './config.js';
import type { Evento, JugadorId } from './estado.js';
import { puntosDe } from './puntos.js';
import type { JugadorVista } from './vistas.js';

/** Lo que hace falta para contarlo: lo tienen la vista de la tele y la del celu. */
interface Contable {
  eventos: Evento[];
  jugadores: JugadorVista[];
}

/** Un respiro para que se vea la mesa antes de la primera carta. */
const RESPIRO_MS = 200;

/** Cuánto se lleva cada cosa antes de la que sigue. Lo que hay que leer, o ver caer, va despacio. */
function espera(e: Evento, sigue: Evento | undefined): number {
  if (e.t === 'planta') return TIEMPOS.porCarta;
  if (e.t !== 'carta' || esAtaque(e.carta)) return TIEMPOS.porEvento;
  // Si esta carta quema, salva o completa, tiene que caer antes de que se diga.
  const trae = sigue?.jugador === e.jugador && (sigue.t === 'quemado' || sigue.t === 'salvado' || sigue.t === 'completo');
  return trae ? TIEMPOS.porEvento : TIEMPOS.porCarta;
}

/** Cuándo se cuenta cada evento, desde que empieza el reparto, y cuánto dura todo. */
export function ritmo(eventos: readonly Evento[]): { demoras: number[]; total: number } {
  let t = 0;
  const demoras = eventos.map((e, i) => {
    const cuando = t;
    t += espera(e, eventos[i + 1]);
    return cuando;
  });
  return { demoras, total: t };
}

/** Lo mismo que `ritmo`, contado desde que la vista llega a la pantalla. */
export const demorasEnPantalla = (vista: Pick<Contable, 'eventos'>) => ritmo(vista.eventos).demoras.map((ms) => RESPIRO_MS + ms);

/** La mano de alguien, y en qué lugar la tenía. */
export interface Origen {
  jugador: JugadorId;
  lugar: number;
}

/** De qué mano llegó una carta que no salió del mazo: la que robó, o el mosquito que le tiraron. */
export function vieneDe(eventos: readonly Evento[], jugador: JugadorId, c: Carta): Origen | null {
  for (const e of eventos) {
    if (e.t === 'mapache' && e.de === jugador && e.carta.id === c.id) return { jugador: e.jugador, lugar: e.lugar };
    if (e.t === 'mosquito' && e.jugador === jugador && e.de !== jugador && e.carta.id === c.id) return { jugador: e.de, lugar: 0 };
  }
  return null;
}

export function hastaAhora<V extends Contable>(vista: V, revelados: number): V {
  const faltan = vista.eventos.slice(revelados).reverse();
  if (faltan.length === 0) return vista;

  const jugadores = vista.jugadores.map((j) => ({ ...j, mano: [...j.mano] }));
  const quien = (id: JugadorId) => jugadores.find((j) => j.id === id)!;
  const sin = (j: JugadorVista, carta: Carta) => j.mano.filter((c) => c.id !== carta.id);

  for (const e of faltan) {
    const j = quien(e.jugador);
    switch (e.t) {
      case 'carta':
        j.mano = sin(j, e.carta);
        break;
      case 'mosquito':
        j.mano = sin(j, e.carta);
        j.golpe = null;
        break;
      case 'mapache': {
        const ladron = quien(e.de);
        ladron.mano = sin(ladron, e.carta);
        j.mano.splice(e.lugar, 0, e.carta);
        j.golpe = null;
        break;
      }
      case 'salvado':
        j.mano.splice(e.lugar, 0, e.carta);
        break;
      case 'remolino':
        j.golpe = null;
        break;
      case 'hielo':
        j.situacion = 'jugando';
        j.golpe = null;
        break;
      case 'planta':
      case 'quemado':
      case 'completo':
        j.situacion = 'jugando';
        break;
      case 'nada':
        break;
    }
  }
  // Con dos golpes en el mismo reparto se ve el último que ya se contó, no ninguno.
  for (const e of vista.eventos.slice(0, revelados)) {
    if ('de' in e) quien(e.jugador).golpe = { tipo: e.t, de: e.de, ...(e.t === 'mapache' ? { carta: e.carta } : {}) };
  }
  for (const j of jugadores) j.puntos = j.situacion === 'quemado' ? 0 : puntosDe(j.mano);
  return { ...vista, jugadores };
}
