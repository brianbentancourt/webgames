import { expect, it } from 'vitest';
import { leerEntrante } from './esquema.js';

it('solo se mandan las reacciones de la lista', () => {
  expect(leerEntrante(JSON.stringify({ t: 'reaccion', cual: '😂' })).ok).toBe(true);
  expect(leerEntrante(JSON.stringify({ t: 'reaccion', cual: 'cualquier texto' })).ok).toBe(false);
});
