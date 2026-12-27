import { describe, expect, it } from 'vitest';
import { ALTO, ANCHO, PULSO_MS, REGLAS, type Cuadro, type MesaTV, type Suceso, type VistaTV } from '@rebote/core';
import { Cinta } from './cinta.js';

const PISO = '.'.repeat(ANCHO * ALTO);
const mesa = (mapa = PISO) => ({ mapa, nombreMapa: '', numeroMapa: 0, cajas: [], jugadores: [] }) as MesaTV;
const vista = (tick: number, c: Partial<Cuadro>, m: MesaTV | null = null, paso = 1) =>
  ({ paso, cuadro: { tick, tanques: [], balas: [], sucesos: [], ...c }, mesa: m }) as VistaTV;

const V = REGLAS.tanque.velocidad;
/** Un tanque en el pulso `n` que va para la derecha (o la izquierda) por la fila 6. */
const tanque = (x: number, sentido: number): Cuadro['tanques'][number] => [0, Math.round(x * 100), 650, 0, 0, sentido * V * 100, 0];
const PASO = (V * PULSO_MS) / 1000;

/** Una cinta que ya vio pasar un rato de un tanque andando derecho, y dibujó cada cuadro. */
function andando(hasta = 30) {
  const cinta = new Cinta();
  for (let n = 0; n <= hasta; n++) {
    cinta.llego(vista(n, { tanques: [tanque(5 + n * PASO, 1)] }, n === 0 ? mesa() : null), n * PULSO_MS);
    cinta.en(n * PULSO_MS);
  }
  return cinta;
}

describe('la tele dibuja el presente', () => {
  it('lo que llega se ve en el mismo dibujo', () => {
    const cinta = andando();
    const antes = cinta.en(30 * PULSO_MS).tanques[0]!.x;
    expect(antes).toBeCloseTo(5 + 30 * PASO, 1);
    // Pega la vuelta: ya en ese dibujo va para el otro lado.
    cinta.llego(vista(31, { tanques: [tanque(5 + 29 * PASO, -1)] }), 31 * PULSO_MS);
    expect(cinta.en(31 * PULSO_MS).tanques[0]!.x).toBeLessThan(antes);
  });

  it('si un cuadro se atrasa sigue de largo, y si no llega más se queda quieto', () => {
    const cinta = andando();
    const x = (ms: number) => cinta.en(30 * PULSO_MS + ms).tanques[0]!.x;
    expect(x(50)).toBeCloseTo(5 + 30 * PASO + V * 0.05, 1);
    x(500);
    expect(x(900)).toBeCloseTo(x(1500), 3);
    expect(x(1600)).toBeLessThan(5 + 30 * PASO + V * 0.13);
  });

  it('una corrección no pega un salto', () => {
    const cinta = andando();
    // Seis pulsos sin noticias, y en el medio había frenado.
    let antes = cinta.en(36 * PULSO_MS).tanques[0]!.x;
    cinta.llego(vista(36, { tanques: [[0, Math.round((5 + 31 * PASO) * 100), 650, 0, 0, 0, 0]] }), 36 * PULSO_MS);
    for (let ms = 16; ms < 400; ms += 16) {
      const x = cinta.en(36 * PULSO_MS + ms).tanques[0]!.x;
      expect(Math.abs(x - antes)).toBeLessThan(0.12);
      antes = x;
    }
    expect(antes).toBeCloseTo(5 + 31 * PASO, 1);
  });

  it('el que vuelve aparece en su lugar nuevo, sin viajar', () => {
    const cinta = andando();
    cinta.llego(vista(31, { tanques: [tanque(20, 0)] }), 31 * PULSO_MS);
    expect(cinta.en(31 * PULSO_MS).tanques[0]!.x).toBeCloseTo(20);
  });

  it('adivinando, nadie se mete en una pared y las balas pican', () => {
    const mapa = [...PISO];
    for (let y = 0; y < ALTO; y++) mapa[y * ANCHO + 10] = '#';
    const cinta = new Cinta();
    cinta.llego(vista(0, { tanques: [tanque(9.6, 1)], balas: [[7, 980, 350, 0, 0, 0]] }, mesa(mapa.join(''))), 0);
    const { tanques, balas } = cinta.en(100);
    expect(tanques[0]!.x).toBeLessThanOrEqual(10 - REGLAS.tanque.radio + 1e-6);
    expect(balas[0]!.x).toBeLessThan(9.8);
  });

  it('cada suceso sale una vez, aunque el pulso venga repetido', () => {
    const cinta = andando();
    const sucesos: Suceso[] = [{ t: 'pica', x: 1, y: 1 }];
    cinta.llego(vista(31, { sucesos }), 31 * PULSO_MS);
    expect(cinta.en(31 * PULSO_MS).sucesos).toHaveLength(1);
    cinta.llego(vista(31, { sucesos }, mesa()), 31 * PULSO_MS + 5);
    expect(cinta.en(31 * PULSO_MS + 6).sucesos).toHaveLength(0);
  });
});
