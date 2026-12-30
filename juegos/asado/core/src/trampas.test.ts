import { describe, expect, it } from 'vitest';
import { PULSOS, macetaEn, nuevoCuerpo, vaporEn, type Trampa } from './fisica.js';
import { Partida } from './partida.js';
import { TANQUES, VUELTAS, armarEscena } from './terraza.js';

const trampa: Trampa = { x: 6, y: 3, ciclo: 3, corrido: 0 };
const con = (cual: 'vapores' | 'macetas', x: number) => {
  const p = new Partida();
  p.entra(0, 'J');
  p.empezar();
  p.quedan.clear();
  Object.assign(p.escena, { palomas: [], espantadas: [], vapores: [], macetas: [], [cual]: [trampa] });
  Object.assign(p.jugadores[0]!, { cuerpo: nuevoCuerpo(0, x, 3), lleva: 5 });
  return p;
};
/** En qué segundo le pegó, o `null`. */
const cuando = (p: Partida, segundos: number) => {
  for (let i = 1; i <= segundos * PULSOS; i++) if (p.pulso().some((a) => a.t === 'picotazo')) return i / PULSOS;
  return null;
};

describe('vapor y macetas', () => {
  it('avisan antes: el vapor humea y la maceta marca la sombra', () => {
    const vapor = Array.from({ length: 3 * PULSOS }, (_, i) => vaporEn(trampa, i));
    const sale = vapor.findIndex((v) => v.sale);
    expect(vapor.filter((v) => v.sale)).toHaveLength(PULSOS);
    expect(vapor.slice(sale - 30, sale).every((v) => v.avisa > 0)).toBe(true);
    const maceta = Array.from({ length: 3 * PULSOS }, (_, i) => macetaEn(trampa, i));
    const cae = maceta.findIndex((m) => m.y !== null);
    expect(maceta.slice(cae - 50, cae).every((m) => m.avisa > 0)).toBe(true);
    expect(maceta.at(-1)!.y).toBeCloseTo(3.6, 0);
  });

  it('revolean y sacan tres, y corrido un cuerpo no pasa nada', () => {
    for (const cual of ['vapores', 'macetas'] as const) {
      const p = con(cual, 6);
      expect(cuando(p, 3)).toBeGreaterThan(1.3);
      expect(p.jugadores[0]!.lleva).toBe(2);
      expect(cuando(con(cual, 7.2), 6)).toBeNull();
    }
  });

  it('ninguna cae donde se guarda ni donde se vuelve', () => {
    const e = armarEscena(4);
    for (const t of [...e.vapores, ...e.macetas]) {
      expect(e.terrazas.some((o) => o.techo === t.y && o.desde < t.x && t.x < o.hasta)).toBe(true);
      for (const x of [...TANQUES, ...VUELTAS, ...e.reja!.botones]) expect(Math.abs(t.x - x)).toBeGreaterThan(1.5);
    }
  });
});
