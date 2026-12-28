/** Irse a mitad de partida: nadie se queda esperando y se llega al final. */

import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { faltanVotar, reducir, type Comando } from './maquina.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const abandona = (e: EstadoPartida, jugador = 'j0') => aplicar(e, { t: 'abandona', jugador });
const jugadores = Array.from({ length: 3 }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));
const empezar = (semilla: string) => aplicar(null, { t: 'empezar', semilla, jugadores });
const hasta = (fase: EstadoPartida['fase'], e: EstadoPartida, tope = 20_000) => {
  for (let i = 0; i < tope && e.fase !== fase; i++) e = vencer(e);
  expect(e.fase).toBe(fase);
  return e;
};

describe('abandonar', () => {
  it('el tanque lo maneja un bot, aunque se hubiera dormido', () => {
    let e = hasta('jugando', empezar('a'));
    e = { ...e, jugadores: e.jugadores.map((j) => (j.id === 'j0' ? { ...j, dormido: true } : j)) };
    e = abandona(e);
    const antes = { ...e.jugadores[0]!.tanque };
    for (let i = 0; i < 80; i++) e = vencer(e);
    expect(e.jugadores[0]!.dormido).toBe(false);
    const { x, y } = e.jugadores[0]!.tanque;
    expect([x, y]).not.toEqual([antes.x, antes.y]);
  });

  it('en cualquier momento, un bot sigue y la partida llega al final', () => {
    for (let s = 0; s < 3; s++) {
      let e = empezar(`s${s}`);
      for (let i = 0; i < s * 700 && e.fase !== 'final'; i++) e = vencer(e);
      if (e.fase === 'final') continue;
      e = abandona(e);
      expect(e.jugadores[0]!.bot).toBe(true);
      e = hasta('final', e);
      expect(faltanVotar(e).some((j) => j.id === 'j0')).toBe(false);
    }
  });

  it('con la partida terminada no hay qué abandonar', () => {
    expect(reducir(hasta('final', empezar('a')), { t: 'abandona', jugador: 'j0' }).ok).toBe(false);
  });
});
