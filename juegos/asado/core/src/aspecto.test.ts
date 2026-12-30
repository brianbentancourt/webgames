import { describe, expect, it } from 'vitest';
import { BICHOS, COLORES, repartir, seConfunden, type Aspecto } from './aspecto.js';
import { leerEntrante } from './esquema.js';

const zorro: Aspecto = { bicho: 0, color: 0, gorro: 1, detalle: 2, extra: 3 };
const distintos = (todos: Aspecto[]) => todos.every((a, i) => todos.every((b, k) => i === k || !seConfunden(a, b)));

describe('repartir', () => {
  it('sin elegir, cada asiento tiene su bicho y su color', () => {
    const todos = repartir(Array(10).fill(undefined));
    expect(todos.map((a) => a.bicho)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(new Set(todos.map((a) => a.color)).size).toBe(10);
  });

  it('lo elegido se respeta aunque se siente después, y el que no eligió se corre', () => {
    const [primero, segundo] = repartir([undefined, zorro]);
    expect(segundo).toEqual(zorro);
    expect(primero!.bicho).not.toBe(zorro.bicho);
  });

  it('si diez eligen lo mismo quedan diez distintos, con su gorro', () => {
    const todos = repartir(Array(10).fill(zorro));
    expect(distintos(todos)).toBe(true);
    expect(todos.every((a) => a.bicho === 0 && a.gorro === 1 && a.detalle === 2 && a.extra === 3)).toBe(true);
  });

  it('con mezcla de elegidos y no elegidos no se repite ninguno', () => {
    for (let c = 0; c < COLORES.length; c++) {
      expect(distintos(repartir([undefined, zorro, undefined, { ...zorro, bicho: 1, color: c }, undefined, zorro, undefined, undefined, { ...zorro, color: c }, undefined]))).toBe(true);
    }
  });
});

describe('el mensaje', () => {
  const leer = (aspecto: unknown) => leerEntrante(JSON.stringify({ t: 'aspecto', aspecto })).ok;
  it('acepta lo que existe y nada más', () => {
    expect(leer(zorro)).toBe(true);
    expect(leer({ ...zorro, bicho: BICHOS.length })).toBe(false);
    expect(leer({ ...zorro, gorro: -1 })).toBe(false);
    expect(leer({ ...zorro, color: 1.5 })).toBe(false);
    expect(leer({ ...zorro, extra: 99 })).toBe(false);
    expect(leer({ bicho: 1 })).toBe(false);
  });
});
