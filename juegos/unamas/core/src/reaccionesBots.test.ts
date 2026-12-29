import { describe, expect, it } from 'vitest';
import type { EstadoPartida } from './estado.js';
import { demorasEnPantalla } from './guion.js';
import { reducir, type Comando } from './maquina.js';
import { REACCIONES } from './reacciones.js';
import { reaccionesDeBots } from './reaccionesBots.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}

/** Todos los pasos de una partida entre una persona, que nunca elige, y tres bots. */
function pasos(semilla: string): EstadoPartida[] {
  const jugadores = ['ana', 'b1', 'b2', 'b3'].map((id) => ({ id, nombre: id, bot: id !== 'ana' }));
  const todos = [aplicar(null, { t: 'empezar', semilla, jugadores })];
  while (todos.at(-1)!.fase !== 'final') todos.push(aplicar(todos.at(-1)!, { t: 'vencio_fase' }));
  return todos;
}

describe('los bots reaccionan', () => {
  const partidas = Array.from({ length: 30 }, (_, i) => pasos(`s${i}`));
  const todos = partidas.flat();

  it('solo los bots, una vez cada uno y no más de dos por paso', () => {
    for (const e of todos) {
      const r = reaccionesDeBots(e);
      expect(r.length).toBeLessThanOrEqual(2);
      expect(new Set(r.map((x) => x.jugador)).size).toBe(r.length);
      expect(r.every((x) => x.jugador !== 'ana' && REACCIONES.includes(x.cual))).toBe(true);
    }
  });

  it('nadie llora antes de que se cuente que se quemó', () => {
    let vistas = 0;
    for (const e of todos.filter((x) => x.fase === 'repartir')) {
      for (const r of reaccionesDeBots(e).filter((x) => x.cual === '😭')) {
        const i = e.eventos.findIndex((x) => x.t === 'quemado' && x.jugador === r.jugador);
        expect(r.enMs).toBeGreaterThan(demorasEnPantalla(e)[i]!);
        vistas++;
      }
    }
    expect(vistas).toBeGreaterThan(0);
  });

  it('se los ve seguido, pero no a cada rato', () => {
    const porPartida = todos.reduce((n, e) => n + reaccionesDeBots(e).length, 0) / partidas.length;
    const rondas = partidas.reduce((n, p) => n + p.at(-1)!.ronda, 0) / partidas.length;
    expect(porPartida / rondas).toBeGreaterThan(0.7);
    expect(porPartida / rondas).toBeLessThan(4);
  });
});
