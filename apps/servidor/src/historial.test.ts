import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Historial } from './historial.js';

const sentados = [
  { id: 'a', nombre: 'Ana', bot: false },
  { id: 'b', nombre: 'Beto', bot: false },
  { id: 'bot-0', nombre: 'Tuerca', bot: true },
];
const datos = { juego: 'unamas', revancha: false, sinTele: false, sentados };

describe('historial', () => {
  let carpeta: string;
  let reloj = 0;
  let ultimo: Historial;
  const abrir = () => (ultimo = new Historial(join(carpeta, 'datos', 'partidas.jsonl'), () => reloj));
  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'historial-'));
    reloj = 1_000_000;
  });
  afterEach(async () => {
    await ultimo.guardado();
    rmSync(carpeta, { recursive: true, force: true });
  });

  it('guarda la partida y la encuentra al volver a arrancar', async () => {
    const h = abrir();
    h.empieza('ABCD', datos);
    reloj += 60_000;
    h.termina('ABCD', ['a']);
    await h.guardado();
    expect(abrir().partidas).toEqual(h.partidas);
    expect(h.partidas[0]).toMatchObject({ duracionMs: 60_000, completa: true, personas: ['Ana', 'Beto'], bots: 1, ganaron: ['Ana'] });
  });

  it('no cuenta lo que estuvo en pausa', () => {
    const h = abrir();
    h.empieza('ABCD', datos);
    reloj += 10_000;
    h.pausa('ABCD');
    reloj += 90_000;
    h.sigue('ABCD');
    reloj += 5_000;
    h.pausa('ABCD');
    reloj += 90_000;
    h.termina('ABCD');
    expect(h.partidas[0]).toMatchObject({ duracionMs: 15_000, completa: false, ganaron: [] });
  });

  it('si gana un bot, o empatan todos, no ganó ninguna persona', () => {
    const h = abrir();
    for (const ganadores of [['bot-0'], ['a', 'b', 'bot-0']]) {
      h.empieza('ABCD', datos);
      h.termina('ABCD', ganadores);
    }
    expect(h.partidas.map((p) => p.ganaron)).toEqual([[], []]);
  });

  it('en un juego cooperativo, si ganan todos, ganaron todos', () => {
    const h = abrir();
    h.empieza('ABCD', { ...datos, juego: 'asado', sentados: sentados.slice(0, 2) });
    h.termina('ABCD', ['a', 'b']);
    expect(h.partidas[0]!.ganaron).toEqual(['Ana', 'Beto']);
  });

  it('cerrar una sala que no estaba jugando no anota nada', () => {
    const h = abrir();
    h.empieza('ABCD', datos);
    h.termina('ABCD', ['a']);
    h.termina('ABCD');
    h.termina('WXYZ');
    expect(h.partidas).toHaveLength(1);
  });

  it('una línea rota no tira el resto', async () => {
    const h = abrir();
    h.empieza('ABCD', datos);
    h.termina('ABCD', ['a']);
    await h.guardado();
    appendFileSync(join(carpeta, 'datos', 'partidas.jsonl'), '{"juego": "una');
    expect(abrir().partidas).toHaveLength(1);
  });
});
