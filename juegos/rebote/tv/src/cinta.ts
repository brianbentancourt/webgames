/**
 * Lo que llega del servidor, llevado al presente. Cada cuadro dice dónde estaba cada uno
 * y a qué velocidad iba: la tele sigue sola desde ahí y, si el cuadro que viene la
 * desmiente, corrige de a poco para que no se vea un salto.
 *
 * Lo más parejo sería dibujar un poco atrasado, siempre entre dos cuadros que ya
 * llegaron. Así era, y todo ese atraso se sentía en el dedo (D32).
 */

import {
  PULSO_MS,
  REGLAS,
  avanzarBala,
  distancia,
  girar,
  leerMarcas,
  sacarDeParedes,
  type Cuadro,
  type MesaTV,
  type Poder,
  type Suceso,
  type VistaTV,
} from '@rebote/core';

/** Si la red se traba, hasta acá se sigue solo. Después se espera quieto. */
const ADIVINA_MAX_MS = 120;
/** En este rato se corrigen dos tercios de una diferencia. */
const CORREGIR_MS = 50;
/** El dibujo gira más rápido que el tanque: lo alcanza sin pegar saltos. */
const GIRO = REGLAS.tanque.giro * 1.6;
/** Con la pestaña tapada no se dibuja, y al volver no tiene que explotar todo junto. */
const SUCESOS_MAX = 40;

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

export class Cinta {
  /** La última mesa que llegó: el mapa, las cajas y los puntos. */
  mesa: MesaTV | null = null;
  /** Cambia cuando arranca otra ronda: lo dibujado hasta ahí ya no va. */
  corte = 0;
  private cuadro: Cuadro | null = null;
  private paso = -1;
  /** Lo que pasó desde el último dibujo. */
  private sucesos: Suceso[] = [];
  /** Cómo quedó dibujado cada tanque la última vez, y cuándo fue. */
  private dibujados = new Map<number, TanqueVisto>();
  private antes = 0;
  /** Por cada cuadro, cuánto tardó en llegar contado desde el pulso cero. */
  private demoras: number[] = [];
  private demora = 0;

  vaciar(): void {
    this.cuadro = null;
    this.mesa = null;
    this.sucesos = [];
    this.corte += 1;
  }

  llego({ cuadro, mesa, paso }: VistaTV, ahora: number): void {
    const ultimo = this.cuadro;
    if (ultimo === null || (paso !== this.paso && cuadro.tick <= ultimo.tick)) {
      this.dibujados.clear();
      this.sucesos = [];
      this.corte += 1;
    } else if (cuadro.tick > ultimo.tick) {
      // Si es el mismo pulso otra vez, alguien se conectó o se cayó: eso ya sonó.
      this.sucesos = [...this.sucesos, ...cuadro.sucesos].slice(-SUCESOS_MAX);
    }
    this.cuadro = cuadro;
    this.mesa = mesa ?? this.mesa;
    this.paso = paso;

    const demora = ahora - cuadro.tick * PULSO_MS;
    // Entre ronda y ronda el mundo está quieto: esa pausa no es una demora.
    if (this.demoras.length === 0 || Math.abs(demora - Math.min(...this.demoras)) > 400) {
      this.demoras = [demora];
      this.demora = demora;
      return;
    }
    this.demoras.push(demora);
    if (this.demoras.length > 60) this.demoras.shift();
  }

  /** Lo que hay que dibujar ahora, y lo que pasó desde la última vez. */
  en(ahora: number): { tanques: TanqueVisto[]; balas: BalaVista[]; sucesos: Suceso[] } {
    const { cuadro, mesa, sucesos, dibujados } = this;
    this.sucesos = [];
    if (cuadro === null || mesa === null) return { tanques: [], balas: [], sucesos };

    // El cuadro que llegó más rápido marca la hora: los demás vienen atrasados.
    this.demora += (Math.min(...this.demoras) - this.demora) * 0.1;
    const salio = this.demora + cuadro.tick * PULSO_MS;
    /** Segundos desde que salió este cuadro, y cuántos de esos pasaron desde el dibujo anterior. */
    const hace = Math.min(ADIVINA_MAX_MS, ahora - salio) / 1000;
    const nuevo = hace - Math.min(ADIVINA_MAX_MS, this.antes - salio) / 1000;
    const dt = (ahora - this.antes) / 1000;
    const queda = Math.exp((-dt * 1000) / CORREGIR_MS);
    this.antes = ahora;

    const tanques = cuadro.tanques.map(([asiento, x, y, ang, marcas, vx, vy]): TanqueVisto => {
      const p = { x: (x + vx * hace) / 100, y: (y + vy * hace) / 100 };
      sacarDeParedes(mesa.mapa, p, REGLAS.tanque.radio);
      const t = { asiento, ...p, a: ang / 100, ...leerMarcas(marcas) };
      const d = dibujados.get(asiento);
      // El que vuelve aparece de una en su lugar nuevo: no viaja hasta ahí.
      if (d === undefined || distancia(d, p) > 1) return t;
      t.x += (d.x + (vx / 100) * nuevo - p.x) * queda;
      t.y += (d.y + (vy / 100) * nuevo - p.y) * queda;
      t.a = girar(d.a, t.a, GIRO * dt);
      return t;
    });
    this.dibujados = new Map(tanques.map((t) => [t.asiento, t]));

    const balas = cuadro.balas.map(([id, x, y, de, pico, ang]): BalaVista => {
      const v = REGLAS.bala.velocidad;
      const b = { x: x / 100, y: y / 100, vx: Math.cos(ang / 100) * v, vy: Math.sin(ang / 100) * v, rebotes: 0 };
      for (let falta = hace; falta > 0; falta -= PULSO_MS / 1000) {
        const golpe = avanzarBala(mesa.mapa, b, Math.min(falta, PULSO_MS / 1000));
        // Contra un ladrillo o un barril no sigue: qué pasó lo dice el servidor.
        if (golpe !== null && golpe.que !== '#') break;
      }
      return { id, x: b.x, y: b.y, de, pico: pico === 1 };
    });

    return { tanques, balas, sucesos };
  }
}
