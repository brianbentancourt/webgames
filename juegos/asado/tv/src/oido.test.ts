import { describe, expect, it } from 'vitest';
import { PULSOS, type Aviso, type Cuadro, type FaseTerraza, type Linea, type VistaTV } from '@asado/core';
import { Oido } from './oido.js';

/** Alguien parado; `cambios` por posición en la línea. */
const linea = (n: number, cambios: Record<number, number> = {}): Linea =>
  [n, 5, 3, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0].map((v, i) => (i in cambios ? cambios[i]! : v)) as Linea;
const SALTA = { 4: 13, 6: 0, 8: 1 };

function vista(k: number, j: Linea[], mas: Partial<Cuadro> = {}, fase?: FaseTerraza, avisos?: Aviso[]): VistaTV {
  const cuadro: Cuadro = { k, f: 50 * PULSOS, arranca: 0, cam: 0, v: 0, tick: k, m: [], reja: 0, pisadas: [-1], espantadas: [0], j, ...mas };
  return {
    paso: 1, cuadro, ...(avisos ? { avisos } : {}),
    ...(fase ? { mesa: { fase, gente: [], empanadas: [], metas: [], escena: {} as never } } : {}),
    ...(fase === 'gano' ? { final: { estrellas: 2, faltaron: [], premios: [], quierenOtra: [], faltanVotar: 1 } } : {}),
  };
}
/** Lo que suena con la última de estas vistas, ya empezada la partida. */
function suena(...vistas: VistaTV[]) {
  const o = new Oido();
  o.escuchar(vista(1, [linea(0), linea(1)], {}, 'jugando'));
  return vistas.map((v) => o.escuchar(v)).at(-1);
}

describe('qué suena', () => {
  it('lo primero que se ve no suena: al recargar no se repite lo que ya pasó', () => {
    expect(new Oido().escuchar(vista(9, [linea(0, SALTA)], {}, 'jugando', [{ t: 'cayo', n: 0 }]))).toEqual([]);
  });

  it('un salto suena una vez, y otra si salta apenas pisa', () => {
    const sube = vista(2, [linea(0, SALTA), linea(1)]);
    expect(suena(sube)).toEqual([['salto', 0]]);
    expect(suena(sube, vista(3, [linea(0, { ...SALTA, 4: 12.4 }), linea(1)]))).toEqual([]);
    expect(suena(vista(2, [linea(0, { ...SALTA, 4: -12 }), linea(1)]), vista(3, [linea(0, SALTA), linea(1)]))).toEqual([['salto', 0]]);
  });

  it('caerse, picotazo y volver de la burbuja no son saltos', () => {
    expect(suena(vista(2, [linea(0, { 4: -1, 6: 0 }), linea(1)]))).toEqual([]);
    expect(suena(vista(2, [linea(0, { ...SALTA, 14: 60 }), linea(1)], {}, undefined, [{ t: 'picotazo', n: 0, cuantas: 2, de: 'paloma' }]))).toEqual([['picotazo']]);
    expect(suena(vista(2, [linea(0, { ...SALTA, 14: 60 }), linea(1)], {}, undefined, [{ t: 'picotazo', n: 0, cuantas: 0, de: 'maceta' }]))).toEqual([['maceta']]);
    expect(suena(vista(2, [linea(0, { 12: 1, 10: 1 }), linea(1)], {}, undefined, [{ t: 'cayo', n: 0 }]))).toEqual([['cayo']]);
  });

  it('flotando, tocar es un soplido', () => {
    expect(suena(vista(2, [linea(0, { 6: 0, 12: 1, 4: -1 })]), vista(3, [linea(0, { 6: 0, 12: 1, 4: 3.4 })]))).toEqual([['soplido']]);
  });

  it('empanadas, tanque y torre dicen cuánto', () => {
    expect(suena(vista(2, [linea(0, { 13: 3 }), linea(1)]))).toEqual([['empanada', 3]]);
    expect(suena(vista(2, [linea(0), linea(1)], {}, undefined, [{ t: 'guardo', n: 0, cuantas: 7 }]))).toEqual([['guardo', 7]]);
    expect(suena(vista(2, [linea(0), linea(1, { 11: 0 })]))).toEqual([['cabeza', 1]]);
  });

  it('una empanada en el aire suena al salir, no mientras vuela', () => {
    const j = [linea(0)];
    const t: Cuadro['t'] = [[1, 5, 4, 11, 4]];
    expect(suena(vista(2, j, { t }))).toEqual([['tira']]);
    expect(suena(vista(2, j, { t }), vista(3, j, { t }))).toEqual([]);
    expect(suena(vista(2, j, {}, undefined, [{ t: 'plaf', n: 0 }]))).toEqual([['plaf']]);
  });

  it('chapa, paloma y reja', () => {
    const j = [linea(0), linea(1)];
    expect(suena(vista(2, j, { pisadas: [2] }))).toEqual([['chapa']]);
    expect(suena(vista(2, j, { espantadas: [400] }))).toEqual([['espanto']]);
    expect(suena(vista(2, j, { reja: 90 }))).toEqual([['rejaSube']]);
    expect(suena(vista(2, j, { reja: 1 }), vista(3, j, { reja: 0 }))).toEqual([['rejaBaja']]);
  });

  it('el fuego avisa una vez a los 15 y cuenta los últimos 10', () => {
    const o = new Oido();
    const oidos: string[] = [];
    for (let f = 20 * PULSOS, k = 1; f >= 0; f--, k++) oidos.push(...o.escuchar(vista(k, [], { f }, k === 1 ? 'jugando' : undefined)).map((s) => s[0]));
    expect(oidos.filter((s) => s === 'pocoFuego')).toHaveLength(1);
    expect(oidos.filter((s) => s === 'tic')).toHaveLength(10);
  });

  it('tres, dos, uno, ya, el final una sola vez, y la revancha arranca callada', () => {
    const o = new Oido();
    const oidos: string[] = [];
    const oir = (v: VistaTV) => oidos.push(...o.escuchar(v).map((s) => s[0]));
    for (let a = 5 * PULSOS, k = 1; a > 0; a--, k++) oir(vista(k, [linea(0)], { arranca: a }, k === 1 ? 'practica' : undefined));
    oir(vista(400, [linea(0)], {}, 'jugando'));
    expect(oidos).toEqual(['cuenta', 'cuenta', 'cuenta', 'ya']);
    const fin = vista(401, [linea(0)], {}, 'gano', [{ t: 'llego', n: 0 }]);
    expect(o.escuchar(fin)).toEqual([['gano', 2]]);
    expect(o.escuchar(fin)).toEqual([]);
    expect(o.escuchar(vista(0, [linea(0, SALTA)], { arranca: 300 }, 'practica'))).toEqual([]);
  });
});
