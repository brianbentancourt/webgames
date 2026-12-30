import { describe, expect, it } from 'vitest';
import { REGLAS, avanzar as avanzarTodos, nuevoCuerpo, tocar, type Cuerpo } from './fisica.js';
import { armarEscena } from './terraza.js';

const escena = armarEscena(2);
const avanzar = (c: Cuerpo) => avanzarTodos([c], escena);
const correr = (c: Cuerpo, pulsos: number) => Array.from({ length: pulsos }, () => avanzar(c)).flat();
const nuevo = () => nuevoCuerpo(0, 1.5, 3);
const enBorde = (): Cuerpo => ({ ...nuevo(), x: 8.5, vx: REGLAS.velocidad, dir: 1 });
/** Corre hasta quedar en el aire sin haber saltado. */
const pasarse = () => {
  const c = enBorde();
  while (c.suelo) avanzar(c);
  return c;
};

describe('el salto', () => {
  it('sube 2,2 cuerpos y dura tres cuartos de segundo', () => {
    const c = nuevo();
    tocar(c);
    let alto = 0;
    let pulsos = 0;
    do {
      avanzar(c);
      alto = Math.max(alto, c.y - 3);
      pulsos += 1;
    } while (!c.suelo);
    expect(alto).toBeCloseTo(REGLAS.alto, 1);
    expect(pulsos / 60).toBeCloseTo(0.75, 1);
  });

  it('despega en el mismo pulso en que se atiende el toque', () => {
    const c = nuevo();
    tocar(c);
    avanzar(c);
    expect(c.y).toBeGreaterThan(3);
  });

  it('vale hasta 160 ms después del borde, y no más', () => {
    const justo = pasarse();
    correr(justo, 8);
    tocar(justo);
    expect(avanzar(justo).some((s) => s.t === 'salto')).toBe(true);

    const tarde = pasarse();
    correr(tarde, 12);
    tocar(tarde);
    const pasó = correr(tarde, 10);
    expect(pasó.some((s) => s.t === 'salto')).toBe(false);
    expect(pasó.find((s) => s.t === 'perdido')).toMatchObject({ tarde: expect.any(Number) });
  });

  it('guarda el toque hecho apenas antes de aterrizar, y olvida el que fue muy antes', () => {
    const saltosTocandoEn = (pulso: number) => {
      const c = nuevo();
      tocar(c);
      const antes = correr(c, pulso);
      tocar(c);
      return [...antes, ...correr(c, 60)].filter((s) => s.t === 'salto').length;
    };
    expect(saltosTocandoEn(40)).toBe(2);
    expect(saltosTocandoEn(25)).toBe(1);
  });

  it('no hay doble salto', () => {
    const c = nuevo();
    tocar(c);
    correr(c, 10);
    tocar(c);
    expect(avanzar(c).some((s) => s.t === 'salto')).toBe(false);
  });
});

it.each([0, 1, 4, 6])('el hueco después de la terraza %i se pasa saltando antes del borde y desde apenas después', (i) => {
  const { hasta, techo } = escena.terrazas[i]!;
  for (const desde of [hasta - 0.3, hasta + 0.5]) {
    const aca = { ...escena, cornisas: [], palomas: [], camara: Math.max(0, hasta - 12) };
    const c: Cuerpo = { ...nuevoCuerpo(0, hasta - 1.2, techo), vx: REGLAS.velocidad, dir: 1 };
    while (c.x < desde) avanzarTodos([c], aca);
    tocar(c);
    const piso = Array.from({ length: 60 }, () => avanzarTodos([c], aca)).flat().find((s) => s.t === 'piso');
    expect(piso).toMatchObject({ terraza: i + 1 });
  }
});
