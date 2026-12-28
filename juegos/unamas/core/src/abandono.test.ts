/** Irse a mitad de partida: un bot sigue en el lugar y nadie se queda esperando. */

import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { faltanVotar, reducir, type Comando } from './maquina.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}

const jugadores = ['j0', 'j1', 'j2'].map((id) => ({ id, nombre: id, bot: false }));
const empezar = (semilla: string) => aplicar(null, { t: 'empezar', semilla, jugadores });
const hasta = (fase: EstadoPartida['fase'], e: EstadoPartida) => {
  for (let i = 0; i < 400 && e.fase !== fase; i++) e = aplicar(e, { t: 'vencio_fase' });
  return e;
};
const abandona = (e: EstadoPartida, jugador = 'j0') => aplicar(e, { t: 'abandona', jugador });

describe('abandonar', () => {
  it('sigue un bot, con los mismos puntos y cartas', () => {
    const antes = hasta('elegir', empezar('a'));
    const despues = abandona(antes);
    expect(despues.fase).toBe('elegir');
    expect(despues.jugadores[0]).toEqual({ ...antes.jugadores[0], bot: true });
    expect(despues.jugadores.slice(1)).toEqual(antes.jugadores.slice(1));
  });

  it('si solo faltaba quien se fue, se reparte ya', () => {
    let e = hasta('elegir', empezar('a'));
    for (const jugador of ['j1', 'j2']) e = aplicar(e, { t: 'pedir', jugador, otra: true });
    expect(e.fase).toBe('elegir');
    expect(abandona(e).fase).toBe('repartir');
  });

  it('si estaba por tirar una carta, la tira el bot', () => {
    const base = hasta('elegir', empezar('a'));
    const e: EstadoPartida = { ...base, fase: 'apuntar', pendientes: [{ de: 'j0', carta: { id: 999, tipo: 'mosquito' }, a: null }] };
    const despues = abandona(e);
    expect(despues.fase).toBe('repartir');
    expect(despues.jugadores.filter((j) => j.id !== 'j0' && j.golpe?.tipo === 'mosquito')).toHaveLength(1);
  });

  it('en cualquier momento, la partida llega al final y no espera su voto', () => {
    for (let s = 0; s < 60; s++) {
      let e = empezar(`s${s}`);
      for (let i = 0; i < s % 15 && e.fase !== 'final'; i++) e = aplicar(e, { t: 'vencio_fase' });
      if (e.fase === 'final') continue;
      e = hasta('final', abandona(e));
      expect(e.fase).toBe('final');
      expect(faltanVotar(e).map((j) => j.id)).toEqual(['j1', 'j2']);
    }
  });

  it('con la partida terminada no hay qué abandonar', () => {
    expect(reducir(hasta('final', empezar('a')), { t: 'abandona', jugador: 'j0' }).ok).toBe(false);
  });
});
