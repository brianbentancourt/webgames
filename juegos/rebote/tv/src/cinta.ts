/**
 * La película que llega del servidor: un cuadro por pulso, 30 por segundo. La tele
 * dibuja a 60 y la red trae los cuadros a los saltos, así que se mira un poquito
 * atrasado y se dibuja entre un cuadro y el siguiente.
 */

import { PULSO_MS, leerMarcas, type Cuadro, type MesaTV, type Poder, type Suceso, type VistaTV } from '@rebote/core';

/**
 * Cuánto atrás se mira. Tapa los cuadros que llegan tarde, pero todo lo que tapa se
 * siente en el dedo: con buena red alcanza poco, y si llegan desparejos se estira solo.
 */
const COLCHON_MIN_MS = PULSO_MS + 8;
const COLCHON_MAX_MS = 130;
const GUARDADOS = 40;

export interface TanqueVisto {
  asiento: number;
  x: number;
  y: number;
  a: number;
  inmune: boolean;
  poder: Poder | null;
}

export interface BalaVista {
  id: number;
  x: number;
  y: number;
  de: number;
  pico: boolean;
}

interface Toma {
  cuadro: Cuadro;
  mesa: MesaTV | null;
}

const entre = (a: number, b: number, f: number) => (a + (b - a) * f) / 100;

/** De un ángulo a otro por el camino corto. */
function entreAngulos(a: number, b: number, f: number): number {
  const giro = ((((b - a) / 100 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return a / 100 + giro * f;
}

export class Cinta {
  /** La última mesa que ya se vio pasar: el mapa, las cajas y los puntos. */
  mesa: MesaTV | null = null;
  /** Cambia cuando arranca otra ronda: lo dibujado hasta ahí ya no va. */
  corte = 0;
  private tomas: Toma[] = [];
  private paso = -1;
  /** Por cada cuadro, cuánto tardó en llegar contado desde el pulso cero. */
  private demoras: number[] = [];
  private demora = 0;
  private colchon = 70;
  private pasados = 0;

  vaciar(): void {
    this.tomas = [];
    this.mesa = null;
    this.corte += 1;
  }

  llego({ cuadro, mesa, paso }: Pick<VistaTV, 'cuadro' | 'mesa' | 'paso'>, ahora: number): void {
    const ultima = this.tomas.at(-1);
    if (ultima === undefined || (paso !== this.paso && cuadro.tick <= ultima.cuadro.tick)) {
      this.tomas = [{ cuadro, mesa }];
      this.mesa = mesa ?? this.mesa;
      this.pasados = cuadro.tick;
      this.corte += 1;
    } else if (cuadro.tick > ultima.cuadro.tick) {
      this.tomas.push({ cuadro, mesa });
      if (this.tomas.length > GUARDADOS) this.tomas.shift();
    } else if (mesa !== null) {
      // El mismo pulso otra vez: alguien se conectó o se cayó.
      ultima.mesa = mesa;
      this.mesa = mesa;
    }
    this.paso = paso;

    const demora = ahora - cuadro.tick * PULSO_MS;
    // Entre ronda y ronda el mundo está quieto: esa pausa no es una demora.
    const reciente = this.demoras.length === 0 ? Infinity : Math.min(...this.demoras);
    if (Math.abs(demora - reciente) > 400) {
      this.demoras = [demora];
      this.demora = demora;
      return;
    }
    this.demoras.push(demora);
    if (this.demoras.length > 30) this.demoras.shift();
  }

  /** Lo que hay que dibujar ahora, y lo que pasó desde la última vez. */
  en(ahora: number): { tanques: TanqueVisto[]; balas: BalaVista[]; sucesos: Suceso[] } {
    if (this.tomas.length === 0) return { tanques: [], balas: [], sucesos: [] };
    const menor = Math.min(...this.demoras);
    this.demora += (menor - this.demora) * 0.1;
    const parejo = PULSO_MS + (Math.max(...this.demoras) - menor);
    this.colchon += (Math.max(COLCHON_MIN_MS, Math.min(COLCHON_MAX_MS, parejo)) - this.colchon) * 0.05;
    const t = (ahora - this.demora - this.colchon) / PULSO_MS;

    let i = 0;
    while (i + 1 < this.tomas.length && this.tomas[i + 1]!.cuadro.tick <= t) i++;
    const sucesos: Suceso[] = [];
    for (const { cuadro, mesa } of this.tomas.slice(0, i + 1)) {
      if (cuadro.tick <= this.pasados) continue;
      this.pasados = cuadro.tick;
      sucesos.push(...cuadro.sucesos);
      if (mesa !== null) this.mesa = mesa;
    }

    const a = this.tomas[i]!.cuadro;
    const b = this.tomas[i + 1]?.cuadro ?? a;
    const f = b === a ? 0 : Math.max(0, Math.min(1, (t - a.tick) / (b.tick - a.tick)));
    return {
      sucesos,
      tanques: a.tanques.map(([asiento, x, y, ang, marcas]) => {
        const sigue = b.tanques.find((o) => o[0] === asiento);
        // El que se rompió o apareció en otro lado no viaja hasta ahí.
        const [, x2, y2, ang2] = sigue && Math.hypot(sigue[1] - x, sigue[2] - y) < 100 ? sigue : [0, x, y, ang];
        return { asiento, x: entre(x, x2, f), y: entre(y, y2, f), a: entreAngulos(ang, ang2, f), ...leerMarcas(marcas) };
      }),
      balas: a.balas.map(([id, x, y, de, pico]) => {
        const [, x2, y2] = b.balas.find((o) => o[0] === id) ?? [0, x, y];
        return { id, x: entre(x, x2, f), y: entre(y, y2, f), de, pico: pico === 1 };
      }),
    };
  }
}
