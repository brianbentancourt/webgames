/** Con qué reaccionan los bots a lo que acaba de pasar. No toca la partida. */

import type { EstadoPartida, Evento, JugadorId } from './estado.js';
import { demorasEnPantalla } from './guion.js';
import type { Reaccion } from './reacciones.js';
import { crearRng } from './rng.js';

export interface ReaccionBot {
  jugador: JugadorId;
  cual: Reaccion;
  /** Desde que se publica el paso: nunca antes de que la pantalla lo cuente. */
  enMs: number;
}

/** Más que esto en un mismo paso ya es ruido. */
const TOPE = 2;

/** Lo que diría `quien` de algo que pasó, y con qué probabilidad. */
function opina(quien: JugadorId, e: Evento): [Reaccion, number] | null {
  const mio = e.jugador === quien;
  switch (e.t) {
    case 'quemado':
      return mio ? ['😭', 0.5] : ['😂', 0.15];
    case 'salvado':
      return mio ? ['🍀', 0.6] : ['😱', 0.08];
    case 'completo':
      return mio ? ['😈', 0.5] : ['👏', 0.2];
    case 'hielo':
    case 'remolino':
    case 'mosquito':
    case 'mapache':
      if (e.de === quien) return ['😈', 0.35];
      return mio ? ['😱', 0.35] : null;
    default:
      return null;
  }
}

/** Para un paso recién dado. El mismo paso da siempre lo mismo. */
export function reaccionesDeBots(e: EstadoPartida): ReaccionBot[] {
  const rng = crearRng(`${e.semilla}:${e.revancha}:reacciona:${e.paso}`);
  const bots = rng.barajar(e.jugadores.filter((j) => j.bot));
  const pausa = () => rng.entero(500, 1_300);
  const salen: ReaccionBot[] = [];

  if (e.fase === 'final') {
    const mejor = Math.max(...e.jugadores.map((j) => j.total));
    for (const j of bots) {
      const gano = j.total === mejor;
      if (rng.suerte(0.7)) salen.push({ jugador: j.id, cual: gano ? '😈' : rng.suerte(0.6) ? '👏' : '😭', enMs: 1_000 + pausa() });
    }
  } else if (e.fase === 'repartir') {
    const demoras = demorasEnPantalla(e);
    for (const j of bots) {
      // Una por bot: la primera cosa que le importe.
      for (const [i, evento] of e.eventos.entries()) {
        const dice = opina(j.id, evento);
        if (dice === null || !rng.suerte(dice[1])) continue;
        salen.push({ jugador: j.id, cual: dice[0], enMs: demoras[i]! + pausa() });
        break;
      }
    }
  }
  return salen.slice(0, TOPE);
}
