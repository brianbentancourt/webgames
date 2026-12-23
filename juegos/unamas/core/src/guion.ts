/**
 * El servidor manda el reparto ya resuelto y la tele lo cuenta de a una cosa por
 * vez. Para eso deshace, de atrás para adelante, lo que todavía no mostró: si no,
 * los puntos, los sellos y las cartas robadas se adelantan a la jugada.
 */

import type { Carta } from './cartas.js';
import type { JugadorId } from './estado.js';
import { puntosDe } from './puntos.js';
import type { JugadorVista, VistaTV } from './vistas.js';

export function hastaAhora(vista: VistaTV, revelados: number): VistaTV {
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
