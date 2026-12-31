/**
 * Lo que llega del servidor, llevado al presente, igual que en Rebote (D32): cada cuadro
 * dice dónde estaba cada uno y a qué velocidad iba; la tele sigue sola desde ahí y, si el
 * que viene la desmiente, corrige de a poco para que no se vea un salto.
 */

import { PULSO_MS, REGLAS, conParedes, distancia, entre, leerMarcas, normal, type Cuadro, type Marcas, type Suceso, type VistaConMesa, type VistaTV } from '@empujones/core';

/** Si la red se traba, hasta acá se sigue solo. Después se espera quieto. */
const ADIVINA_MAX_MS = 120;
/** En este rato se corrigen dos tercios de una diferencia. */
const CORREGIR_MS = 50;
/** Con la pestaña tapada no se dibuja, y al volver no tiene que explotar todo junto. */
const SUCESOS_MAX = 40;

export interface Visto extends Marcas {
  asiento: number;
  x: number;
  y: number;
  a: number;
  /** Baldosas por segundo. */
  vx: number;
  vy: number;
  carga: number;
}

/** Una pelota, o un carpincho que nadie tiene. */
export interface Suelto {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  de: number;
}

export class Cinta {
  /** La última vista entera que llegó. */
  vista: VistaConMesa | null = null;
  /** Cambia cuando arranca otra cosa: lo dibujado hasta ahí ya no va. */
  corte = 0;
  mecha = 0;
  /** Cuándo llegó la última mesa: sus relojes cuentan desde ahí. */
  mesaEn = 0;
  private cuadro: Cuadro | null = null;
  private paso = -1;
  private sucesos: Suceso[] = [];
  private dibujados = new Map<number, Visto>();
  private antes = 0;
  /** Por cada cuadro, cuánto tardó en llegar contado desde el pulso cero. */
  private demoras: number[] = [];
  private demora = 0;

  vaciar(): void {
    this.cuadro = null;
    this.vista = null;
    this.sucesos = [];
    this.corte += 1;
  }

  llego(v: VistaTV, ahora: number): void {
    const { cuadro, paso } = v;
    const ultimo = this.cuadro;
    if (ultimo === null || (v.mesa !== null && paso !== this.paso && (v.fase === 'practica' || v.fase === 'listos'))) {
      this.dibujados.clear();
      this.sucesos = [];
      this.corte += 1;
    } else if (cuadro.tick > ultimo.tick) {
      // Si es el mismo pulso otra vez, alguien se conectó o votó: eso ya sonó.
      this.sucesos = [...this.sucesos, ...cuadro.sucesos].slice(-SUCESOS_MAX);
    }
    this.cuadro = cuadro;
    this.mecha = cuadro.mecha;
    if (v.mesa !== null) {
      this.vista = v;
      this.mesaEn = ahora;
    }
    this.paso = paso;

    const demora = ahora - cuadro.tick * PULSO_MS;
    // Entre un minijuego y otro el mundo está quieto: esa pausa no es una demora.
    if (this.demoras.length === 0 || Math.abs(demora - Math.min(...this.demoras)) > 400) {
      this.demoras = [demora];
      this.demora = demora;
      return;
    }
    this.demoras.push(demora);
    if (this.demoras.length > 60) this.demoras.shift();
  }

  /** Lo que hay que dibujar ahora, y lo que pasó desde la última vez. */
  en(ahora: number): { gente: Visto[]; sueltos: Suelto[]; sucesos: Suceso[] } {
    const { cuadro, vista, sucesos, dibujados } = this;
    this.sucesos = [];
    if (cuadro === null || vista === null) return { gente: [], sueltos: [], sucesos };

    this.demora += (Math.min(...this.demoras) - this.demora) * 0.1;
    const salio = this.demora + cuadro.tick * PULSO_MS;
    const corre = vista.fase === 'jugando' || vista.fase === 'practica';
    const hace = corre ? entre(ahora - salio, 0, ADIVINA_MAX_MS) / 1000 : 0;
    const nuevo = corre ? hace - entre(this.antes - salio, 0, ADIVINA_MAX_MS) / 1000 : 0;
    const dt = (ahora - this.antes) / 1000;
    const queda = Math.exp((-dt * 1000) / CORREGIR_MS);
    this.antes = ahora;
    const { suelo } = vista.mesa;
    const paredes = conParedes(vista.minijuego);

    const gente = cuadro.gente.map(([asiento, x, y, ang, marcas, vx, vy, carga]): Visto => {
      const m = leerMarcas(marcas);
      const t: Visto = { asiento, x: (x + vx * hace) / 100, y: (y + vy * hace) / 100, a: ang / 100, vx: vx / 100, vy: vy / 100, carga, ...m };
      if (paredes && !m.paloma) {
        t.x = entre(t.x, suelo.x0 + REGLAS.radio, suelo.x1 - REGLAS.radio);
        t.y = entre(t.y, suelo.y0 + REGLAS.radio, suelo.y1 - REGLAS.radio);
      }
      const d = dibujados.get(asiento);
      // El que aparece en otro lado no viaja hasta ahí.
      if (d === undefined || d.paloma !== t.paloma || distancia(d, t) > 1.5) return t;
      t.x += (d.x + t.vx * nuevo - t.x) * queda;
      t.y += (d.y + t.vy * nuevo - t.y) * queda;
      t.a = d.a + normal(t.a - d.a) * Math.min(1, dt * 25);
      return t;
    });
    this.dibujados = new Map(gente.map((g) => [g.asiento, g]));
    // Una pelota que pica cambia de rumbo de golpe: acá corregir de a poco se vería mal.
    const sueltos = cuadro.sueltos.map(([id, x, y, vx, vy, de]): Suelto => ({ id, x: (x + vx * hace) / 100, y: (y + vy * hace) / 100, vx: vx / 100, vy: vy / 100, de }));
    return { gente, sueltos, sucesos };
  }
}
