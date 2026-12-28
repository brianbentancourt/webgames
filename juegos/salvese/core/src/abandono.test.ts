/** Irse a mitad de partida: nadie se queda esperando y se llega al final. */

import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { jugadorId } from './ids.js';
import { reducir, type Comando } from './maquina.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const abandona = (e: EstadoPartida, jugador = jugadorId('j0')) => aplicar(e, { t: 'abandona', jugador });
const jugadores = Array.from({ length: 3 }, (_, i) => ({ id: jugadorId(`j${i}`), nombre: `J${i}`, bot: false }));
const empezar = (semilla: string) => aplicar(null, { t: 'empezar', semilla, jugadores });
const hasta = (fase: EstadoPartida['fase'], e: EstadoPartida, tope = 20_000) => {
  for (let i = 0; i < tope && e.fase !== fase; i++) e = vencer(e);
  expect(e.fase).toBe(fase);
  return e;
};

describe('abandonar', () => {
  it('si solo faltaba quien se fue, se resuelve ya', () => {
    let e = hasta('elegir', empezar('a'));
    for (const j of e.jugadores.slice(1)) e = aplicar(e, { t: 'jugar', jugador: j.id, ir: j.pos, bomba: null });
    expect(e.fase).toBe('elegir');
    expect(abandona(e).fase).toBe('resolver');
  });

  it('si faltan otros, se los espera', () => {
    expect(abandona(hasta('elegir', empezar('a'))).fase).toBe('elegir');
  });

  it('en cualquier momento, un bot sigue y la partida llega al final', () => {
    for (let s = 0; s < 30; s++) {
      let e = empezar(`s${s}`);
      for (let i = 0; i < s && e.fase !== 'final'; i++) e = vencer(e);
      if (e.fase === 'final') continue;
      e = abandona(e);
      expect(e.jugadores[0]!.bot).toBe(true);
      e = hasta('final', e);
    }
  });

  it('con la partida terminada no hay qué abandonar', () => {
    expect(reducir(hasta('final', empezar('a')), { t: 'abandona', jugador: jugadorId('j0') }).ok).toBe(false);
  });
});
