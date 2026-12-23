import { describe, expect, it } from 'vitest';
import { REGLAS } from './config.js';
import type { EstadoPartida } from './estado.js';
import { reducir, type Comando } from './maquina.js';
import { ROCA, deslizar, trabado, vacio, type Celdas } from './tablero.js';

/** Un tablero escrito por niveles: `.` vacío, `R` roca. */
const tablero = (dibujo: string): Celdas =>
  dibujo
    .trim()
    .split(/\s+/)
    .map((c, i) => (c === '.' ? null : { id: 100 + i, nivel: c === 'R' ? ROCA : Number(c) }));

const niveles = (c: Celdas) => c.map((f) => (f === null ? '.' : f.nivel === ROCA ? 'R' : String(f.nivel))).join('');

const correr = (e: EstadoPartida | null, c: Comando) => {
  const r = reducir(e, c);
  if (!r.ok) throw new Error(r.motivo);
  return r;
};

const MESA = [
  { id: 'a', nombre: 'Ana', bot: false },
  { id: 'b', nombre: 'Beto', bot: false },
];

const jugando = (semilla = 's') =>
  correr(correr(null, { t: 'empezar', semilla, jugadores: MESA }).estado, { t: 'vencio_fase' }).estado;

const con = (e: EstadoPartida, a: string, b: string): EstadoPartida => ({
  ...e,
  jugadores: [
    { ...e.jugadores[0]!, celdas: tablero(a) },
    { ...e.jugadores[1]!, celdas: tablero(b) },
  ],
});

describe('deslizar', () => {
  it('cada bola se junta una sola vez por movimiento', () => {
    const m = deslizar(tablero('1 1 1 1  2 . 2 2  . . . .  . . . .'), 'izquierda');
    expect(niveles(m.celdas)).toBe('22..32..........');
  });

  it('una roca corta el paso y no se junta con otra', () => {
    const m = deslizar(tablero('1 R 1 .  R R . .  . . . .  . . . .'), 'izquierda');
    expect(niveles(m.celdas)).toBe('1R1.RR..........');
    expect(m.cambio).toBe(false);
  });

  it('una fusión rompe las rocas pegadas', () => {
    const m = deslizar(tablero('1 1 . .  R . . .  . . . .  . . . .'), 'izquierda');
    expect(m.rotas).toBe(1);
    expect(niveles(m.celdas)).toBe('2...............');
  });

  it('detecta el tablero trabado', () => {
    expect(trabado(tablero('1 2 1 2  2 1 2 1  1 2 1 2  2 1 2 1'))).toBe(true);
    expect(trabado(vacio())).toBe(false);
  });
});

describe('la partida', () => {
  it('los dos arrancan con el mismo tablero', () => {
    const e = jugando();
    expect(niveles(e.jugadores[0]!.celdas)).toBe(niveles(e.jugadores[1]!.celdas));
  });

  it('armar una bola grande le tira una avalancha al rival, que tarda en caer', () => {
    const e = con(jugando(), '4 4 . .  . . . .  . . . .  . . . .', '1 . . .  . . . .  . . . .  . . . .');
    const r = correr(e, { t: 'mover', jugador: 'a', dir: 'izquierda' });
    expect(niveles(r.estado.jugadores[1]!.celdas)).not.toContain('R');
    expect(r.estado.avalancha).toEqual({ hacia: 'b', rocas: 1, quedan: REGLAS.segundosVuelo, vueltas: 0 });
    let e2 = r.estado;
    for (let i = 0; i < REGLAS.segundosVuelo; i++) e2 = correr(e2, { t: 'vencio_fase' }).estado;
    expect(niveles(e2.jugadores[1]!.celdas)).toContain('R');
    expect(e2.avalancha).toBeNull();
    expect(r.estado.jugadores[0]!.puntos).toBe(32);
    // Un movimiento no toca el reloj.
    expect(r.efectos).toEqual([{ t: 'publicar' }]);
  });

  const QUIETO = '1 . . .  . . . .  . . . .  . . . .';
  const conAvalancha = (a: string, rocas: number): EstadoPartida => ({
    ...con(jugando(), a, QUIETO),
    avalancha: { hacia: 'a', rocas, quedan: 2, vueltas: 0 },
  });

  it('una bola mediana frena una roca; frenar la última la deshace', () => {
    let e = conAvalancha('3 3 . .  . . . .  . . . .  . . . .', 2);
    e = correr(e, { t: 'mover', jugador: 'a', dir: 'izquierda' }).estado;
    expect(e.avalancha).toEqual({ hacia: 'a', rocas: 1, quedan: 2, vueltas: 0 });
    const ultima = conAvalancha('3 3 . .  . . . .  . . . .  . . . .', 1);
    expect(correr(ultima, { t: 'mover', jugador: 'a', dir: 'izquierda' }).estado.avalancha).toBeNull();
    // Reducir no toca el estado que entró.
    expect(ultima.avalancha!.rocas).toBe(1);
  });

  it('una bola grande la devuelve entera, más grande y más rápida', () => {
    const e = conAvalancha('4 4 . .  . . . .  . . . .  . . . .', 2);
    const r = correr(e, { t: 'mover', jugador: 'a', dir: 'izquierda' }).estado;
    expect(r.avalancha).toEqual({ hacia: 'b', rocas: 3, quedan: REGLAS.segundosVuelo - 1, vueltas: 1 });
    expect(r.jugadores[0]!.stats.devueltas).toBe(1);
  });

  it('volver a atacar la agranda sin demorarla', () => {
    const e = conAvalancha('4 4 . .  . . . .  . . . .  . . . .', 2);
    const r = correr({ ...e, avalancha: { ...e.avalancha!, hacia: 'b' } }, { t: 'mover', jugador: 'a', dir: 'izquierda' });
    expect(r.estado.avalancha).toEqual({ hacia: 'b', rocas: 3, quedan: 2, vueltas: 0 });
  });

  it('las rocas caen en la esquina que eligió el rival', () => {
    let e = conAvalancha(QUIETO, 3);
    e = correr(e, { t: 'esquina', jugador: 'b', esquina: 3 }).estado;
    e = correr(correr(e, { t: 'vencio_fase' }).estado, { t: 'vencio_fase' }).estado;
    expect(niveles(e.jugadores[0]!.celdas)).toBe('1..........R..RR');
  });

  it('llegar a la meta gana la ronda', () => {
    const n = REGLAS.meta - 1;
    const e = con(jugando(), `${n} ${n} . .  . . . .  . . . .  . . . .`, '1 . . .  . . . .  . . . .  . . . .');
    const r = correr(e, { t: 'mover', jugador: 'a', dir: 'izquierda' });
    expect(r.estado.fase).toBe('resumen');
    expect(r.estado.cierre).toEqual({ ganador: 'a', motivo: 'meta' });
  });

  it('un movimiento que no cambia nada se rechaza', () => {
    const e = con(jugando(), '1 . . .  . . . .  . . . .  . . . .', '1 . . .  . . . .  . . . .  . . . .');
    expect(reducir(e, { t: 'mover', jugador: 'a', dir: 'arriba' })).toEqual({ ok: false, motivo: 'jugada_invalida' });
  });

  it('contra el bot, una partida llega sola al final', () => {
    let e = correr(null, {
      t: 'empezar',
      semilla: 'bots',
      jugadores: [
        { id: 'x', nombre: 'X', bot: true },
        { id: 'y', nombre: 'Y', bot: true },
      ],
    }).estado;
    for (let i = 0; i < 2000 && e.fase !== 'final'; i++) e = correr(e, { t: 'vencio_fase' }).estado;
    expect(e.fase).toBe('final');
  });
});
