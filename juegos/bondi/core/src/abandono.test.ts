/** Irse a mitad de partida: nadie se queda esperando y se llega al final. */

import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { TIEMPOS } from './config.js';
import { elige, faltanVotar, reducir, type Comando } from './maquina.js';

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
  it('si solo faltaba quien se fue, el turno se cierra enseguida', () => {
    let e = hasta('elegir', empezar('a'));
    for (const j of e.jugadores.slice(1)) e = aplicar(e, { t: 'pasajero', jugador: j.id, carta: j.cartas[0]!, firme: true });
    const r = reducir(e, { t: 'abandona', jugador: 'j0' });
    expect(r.ok && r.efectos).toContainEqual({ t: 'agendar', enMs: TIEMPOS.gracia });
  });

  it('si tenía que vaciar un bondi, lo vacía el bot sin hacer esperar', () => {
    let e = empezar('a');
    for (let s = 0; elige(e) === null; s++) {
      if (e.fase === 'final') e = empezar(`b${s}`);
      e = vencer(e);
    }
    const r = reducir(e, { t: 'abandona', jugador: elige(e)!.id });
    expect(r.ok && r.efectos).toContainEqual({ t: 'agendar', enMs: TIEMPOS.bajarBot });
    expect(r.ok && vencer(r.estado).fase).toBe('subir');
  });

  it('en cualquier momento, un bot sigue y la partida llega al final', () => {
    for (let s = 0; s < 40; s++) {
      let e = empezar(`s${s}`);
      for (let i = 0; i < s * 3 && e.fase !== 'final'; i++) e = vencer(e);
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
