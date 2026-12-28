/** Irse a mitad de partida: nadie se queda esperando y se llega al final. */

import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { dibuja, faltanVotar, siguen, reducir, type Comando } from './maquina.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const abandona = (e: EstadoPartida, jugador = 'j0') => aplicar(e, { t: 'abandona', jugador });
const jugadores = Array.from({ length: 5 }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));
const empezar = (semilla: string) => aplicar(null, { t: 'empezar', semilla, jugadores });
const hasta = (fase: EstadoPartida['fase'], e: EstadoPartida, tope = 20_000) => {
  for (let i = 0; i < tope && e.fase !== fase; i++) e = vencer(e);
  expect(e.fase).toBe(fase);
  return e;
};
const otroQue = (e: EstadoPartida, ...no: string[]) => e.jugadores.find((j) => !no.includes(j.id))!.id;

describe('abandonar', () => {
  it('se saltean sus turnos y no se lo puede votar', () => {
    let e = hasta('dibujar', empezar('a'));
    const seFue = otroQue(e, e.colado, dibuja(e)!);
    e = abandona(e, seFue);
    while (e.fase === 'dibujar') {
      expect(dibuja(e)).not.toBe(seFue);
      e = vencer(e);
    }
    expect(e.fase).toBe('votar');
    expect(reducir(e, { t: 'votar', jugador: otroQue(e, seFue), a: seFue }).ok).toBe(false);
    for (const j of siguen(e)) e = aplicar(e, { t: 'votar', jugador: j.id, a: otroQue(e, seFue, j.id) });
    expect(e.fase).not.toBe('votar');
  });

  it('si le tocaba dibujar, pasa al siguiente', () => {
    let e = hasta('dibujar', empezar('a'));
    while (dibuja(e) === e.colado) e = vencer(e);
    const turno = e.turno;
    expect(abandona(e, dibuja(e)!).turno).toBe(turno + 1);
  });

  it('quien lo había votado vuelve a elegir', () => {
    let e = hasta('votar', empezar('a'));
    const seFue = otroQue(e, e.colado);
    const vota = otroQue(e, seFue);
    e = abandona(aplicar(e, { t: 'votar', jugador: vota, a: seFue }), seFue);
    expect(e.fase).toBe('votar');
    expect(e.votos).toEqual({});
  });

  it('sin el colado, la ronda arranca de nuevo con otra palabra', () => {
    const antes = hasta('dibujar', empezar('a'));
    const e = abandona(antes, antes.colado);
    expect(e).toMatchObject({ fase: 'ver', ronda: antes.ronda, repetida: true, trazos: [] });
    expect(e.colado).not.toBe(antes.colado);
    expect(e.palabra).not.toBe(antes.palabra);
    expect(e.orden).not.toContain(antes.colado);
  });

  it('si ya lo habían agarrado, cobran', () => {
    let e = hasta('votar', empezar('a'));
    for (const j of e.jugadores) e = aplicar(e, { t: 'votar', jugador: j.id, a: j.id === e.colado ? otroQue(e, j.id) : e.colado });
    expect(e.fase).toBe('adivinar');
    e = abandona(e, e.colado);
    expect(e.fase).toBe('revelar');
    expect(e.desenlace!.que).toBe('atrapado');
  });

  it('con menos de tres se termina', () => {
    let e = hasta('dibujar', empezar('a'));
    for (const id of ['j0', 'j1']) e = abandona(e, id);
    expect(e.fase).not.toBe('final');
    expect(abandona(e, 'j2').fase).toBe('final');
  });

  it('en cualquier momento, se llega al final sin esperar su voto', () => {
    for (let s = 0; s < 60; s++) {
      let e = empezar(`s${s}`);
      for (let i = 0; i < s; i++) e = vencer(e);
      if (e.fase === 'final') continue;
      e = hasta('final', abandona(e));
      expect(faltanVotar(e).some((j) => j.id === 'j0')).toBe(false);
    }
  });
});
