import { describe, expect, it } from 'vitest';
import { PULSOS, nuevoCuerpo } from './fisica.js';
import { Partida, type Aviso } from './partida.js';
import { PARRILLA } from './terraza.js';
import { TIRO } from './tiro.js';

const con = (gente: number, empezada = true) => {
  const p = new Partida();
  for (let i = 0; i < gente; i++) p.entra(i, `J${i}`);
  if (empezada) p.empezar();
  // Las palomas lejos: cada prueba trae la suya.
  p.escena.espantadas.fill(1e9);
  Object.assign(p.escena, { vapores: [], macetas: [] });
  p.quedan.clear();
  return p;
};
const correr = (p: Partida, segundos: number): Aviso[] => Array.from({ length: segundos * PULSOS }, () => p.pulso()).flat();
const poner = (p: Partida, n: number, x: number, lleva = 0, y = 3) => {
  Object.assign(p.jugadores[n]!, { cuerpo: nuevoCuerpo(n, x, y), firme: { x, y }, lleva });
  if (x > 35) p.escena.camara = x - 12;
};
const flotando = (p: Partida, n: number, x: number, y: number) => {
  poner(p, n, x, 0, y);
  Object.assign(p.jugadores[n]!.cuerpo, { burbuja: true, suelo: false });
  p.jugadores[n]!.flota = PULSOS;
};
const clases = (avisos: Aviso[]) => avisos.map((a) => a.t);

describe('tirar empanadas', () => {
  it('gasta una, con su parte de lo que valía de más; sin empanadas no sale nada', () => {
    const p = con(1);
    poner(p, 0, 5, 4);
    p.jugadores[0]!.extra = 4;
    p.tira(0);
    expect(p.jugadores[0]).toMatchObject({ lleva: 3, extra: 3 });
    expect(p.tiros).toHaveLength(1);
    poner(p, 0, 5, 0);
    p.tiros = [];
    correr(p, 1);
    p.tira(0);
    expect(p.tiros).toHaveLength(0);
  });

  it('dos toques seguidos no gastan dos', () => {
    const p = con(1);
    poner(p, 0, 5, 4);
    p.tira(0);
    p.tira(0);
    expect(p.jugadores[0]!.lleva).toBe(3);
    for (let i = 0; i < TIRO.cada; i++) p.pulso();
    p.tira(0);
    expect(p.jugadores[0]!.lleva).toBe(2);
  });

  it('en el calentamiento es gratis', () => {
    const p = con(2, false);
    p.tira(0);
    expect(p.tiros).toHaveLength(1);
    correr(p, 2);
    expect(p.jugadores.map((j) => j.lleva)).toEqual([0, 0]);
  });

  it('espanta la paloma de adelante, y dos personas no gastan en la misma', () => {
    const p = con(2);
    p.escena.espantadas[0] = 0;
    poner(p, 0, 8, 2);
    poner(p, 1, 8.3, 2);
    p.tira(0);
    p.tira(1);
    expect(p.tiros.map((t) => t.a)).toEqual(['paloma0', '']);
    correr(p, 1);
    expect(p.escena.espantadas[0]).toBeGreaterThan(p.escena.tick);
    expect(p.jugadores[0]!.cuenta.espanto).toBe(1);
  });

  it('a la paloma de atrás no le tira: hay que darse vuelta', () => {
    const p = con(1);
    p.escena.espantadas[0] = 0;
    poner(p, 0, 19.2, 2);
    p.tira(0);
    expect(p.tiros[0]!.a).toBe('');
    correr(p, 1);
    p.mueve(0, -1);
    p.tira(0);
    expect(p.tiros[0]!.a).toBe('paloma0');
  });

  it('revienta la burbuja de lejos, también la de atrás, y pasa de largo al del medio', () => {
    const p = con(3);
    poner(p, 0, 26, 2);
    poner(p, 1, 23);
    flotando(p, 2, 20.5, 5);
    p.tira(0);
    const avisos = correr(p, 1);
    expect(avisos).toContainEqual({ t: 'revento', n: 2, por: 0 });
    expect(p.jugadores[1]!.lleva).toBe(0);
    expect(p.jugadores[0]!.cuenta.rescato).toBe(1);
  });

  it('la rescatada sobre un hueco aparece al lado de quien tiró, y no se vuelve a caer', () => {
    const p = con(2);
    poner(p, 0, 15, 2);
    flotando(p, 1, 18, 5.5);
    p.tira(0);
    const avisos = correr(p, 2);
    expect(clases(avisos)).toContain('revento');
    expect(clases(avisos)).not.toContain('cayo');
    expect(p.jugadores[1]!.cuerpo).toMatchObject({ burbuja: false, suelo: true });
  });

  it('de lejos tampoco se saltea la pared sin soga', () => {
    const p = con(2);
    poner(p, 0, 22, 2);
    flotando(p, 1, 27, 7);
    p.escena.camara = 8;
    p.tira(0);
    expect(clases(correr(p, 0.8))).toContain('revento');
    expect(p.jugadores[1]!.cuerpo.x).toBeLessThan(28);
    expect(p.jugadores[1]!.cuerpo.y).toBeLessThan(4);
  });

  it('se la pasa al compañero de adelante, y al que está en la parrilla se le guarda', () => {
    const p = con(2);
    poner(p, 0, 2, 3);
    poner(p, 1, 7);
    p.tira(0);
    expect(correr(p, 1)).toContainEqual({ t: 'pase', n: 1, por: 0 });
    expect(p.jugadores.map((j) => j.lleva)).toEqual([2, 1]);
    expect(p.jugadores[0]!.cuenta.convido).toBe(1);

    const { techo } = p.escena.terrazas.at(-1)!;
    poner(p, 0, PARRILLA - 6, 2, techo);
    poner(p, 1, PARRILLA, 0, techo);
    p.jugadores[1]!.llego = true;
    p.tira(0);
    expect(clases(correr(p, 1))).toEqual(expect.arrayContaining(['pase', 'guardo']));
    expect(p.guardadas).toBe(1);
  });

  it('la que no le pega a nada se pierde, y flotando no se tira', () => {
    const p = con(1);
    poner(p, 0, 3, 2);
    p.tira(0);
    expect(clases(correr(p, 2))).toEqual(['plaf']);
    expect(p.jugadores[0]!.cuenta.perdio).toBe(1);
    flotando(p, 0, 5, 6);
    p.jugadores[0]!.lleva = 2;
    p.tira(0);
    expect(p.tiros).toHaveLength(0);
  });
});
