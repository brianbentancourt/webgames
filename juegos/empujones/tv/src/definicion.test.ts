import { describe, expect, it } from 'vitest';
import { crearRng } from '@empujones/core';
import { Definicion } from './definicion.js';

/**
 * Dibuja un rato en una pantalla que tarda `tarda(parte)` por cuadro. Después de cada
 * cambio repinta todo, y los primeros cuadros le cuestan mucho más.
 */
const dibujar = (d: Definicion, tarda: (parte: number, ms: number) => number, segundos = 20) => {
  let parte = 0;
  let nuevos = 0;
  for (let ms = 0; ms < segundos * 1000; ) {
    if (d.parte !== parte) nuevos = 4;
    parte = d.parte;
    const t = tarda(parte, ms) * (nuevos-- > 0 ? 3 : 1);
    d.paso(t);
    ms += t;
  }
  return d.parte;
};
/** A 60 por segundo, un dibujo que no llega espera al cuadro que sigue. */
const enCuadros = (ms: number) => Math.ceil(ms / 16.7) * 16.7;

describe('la definición se ajusta a la tele', () => {
  it('si dibuja seguido no toca nada', () => {
    expect(dibujar(new Definicion(), () => 16.7)).toBe(1);
  });

  it('una tele lenta baja hasta que llega', () => {
    expect(dibujar(new Definicion(), (p) => enCuadros(30 * p * p))).toBe(0.7);
    expect(dibujar(new Definicion(), (p) => enCuadros(60 * p * p))).toBe(0.5);
  });

  it('una muy lenta baja aunque ande a los saltos y no llegue nunca', () => {
    for (let n = 0; n < 50; n++) {
      const rng = crearRng(`tele ${n}`);
      const aLosSaltos = (p: number) => enCuadros((30 + 90 * p * p) * (0.4 + 1.6 * rng.siguiente()));
      expect(dibujar(new Definicion(), aLosSaltos)).toBe(0.5);
    }
    expect(dibujar(new Definicion(), (p) => 700 * p * p, 40)).toBe(0.5);
  });

  it('una pantalla de 30 por segundo se queda con la definición entera', () => {
    for (let n = 0; n < 50; n++) {
      const rng = crearRng(`treinta ${n}`);
      expect(dibujar(new Definicion(), () => 32 + 3 * rng.siguiente())).toBe(1);
    }
  });

  it('un tirón, un mal segundo o una pestaña tapada no la bajan', () => {
    let n = 0;
    expect(dibujar(new Definicion(), () => (++n % 40 === 0 ? 200 : n % 41 === 0 ? 5000 : 16.7), 60)).toBe(1);
    expect(dibujar(new Definicion(), (_, ms) => (ms % 10_000 > 5000 && ms % 10_000 < 5900 ? 60 : 16.7), 60)).toBe(1);
  });
});
