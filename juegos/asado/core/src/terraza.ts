/** El recorrido, según cuántos sean. */

import { PULSOS, type Escena, type Muro, type Terraza } from './fisica.js';

export interface Punto {
  x: number;
  y: number;
}

export const PARRILLA = 137;
/** Donde se guarda, y donde se vuelve si caen todos. */
export const TANQUES = [20.5, 47.5, 90.5] as const;
/** Desde dónde se vuelve: los tanques y, más adelante, una bandera. */
export const VUELTAS = [...TANQUES, 101] as const;

/** Con cuatro o más la pared pide dos abajo; con menos, uno. */
const cuantosPide = (gente: number) => (gente >= 4 ? 3 : 2);
/** Sosteniendo entre varios, la reja se cierra enseguida. Solo, hay que correr. */
const dejaAbierta = (gente: number) => Math.round((gente === 1 ? 2.6 : 0.7) * PULSOS);

export function armarEscena(gente: number): Escena {
  const pide = cuantosPide(gente);
  // La pared mide 3 cuerpos con uno abajo y 4 con dos.
  const a = 3 + pide + 1;
  const terrazas: Terraza[] = [
    { desde: 0, hasta: 9, techo: 3 },
    { desde: 10.5, hasta: 17, techo: 3 },
    { desde: 19, hasta: 28, techo: 3 },
    { desde: 28, hasta: 34, techo: a },
    { desde: 46, hasta: 53, techo: a - 1 },
    { desde: 55, hasta: 75, techo: a - 2 },
    { desde: 89, hasta: 97, techo: a - 1 },
    { desde: 99.5, hasta: 108, techo: 3 },
    { desde: 108, hasta: 113, techo: a },
    { desde: 128, hasta: 140, techo: a - 1 },
  ];
  const cajon = Math.max(0, pide - gente);
  const chapas = [
    { desde: 35.5, hasta: 37.1, techo: a },
    { desde: 39, hasta: 40.6, techo: a + 0.6 },
    { desde: 42.5, hasta: 44.1, techo: a },
    { desde: 114.5, hasta: 116.1, techo: a },
    { desde: 124.5, hasta: 126.1, techo: a + 0.5 },
  ];
  const palomas = [
    { desde: 12, hasta: 16.2, y: 3, ciclo: 5 },
    { desde: 30, hasta: 33.4, y: a, ciclo: 4 },
    { desde: 49.8, hasta: 52.4, y: a - 1, ciclo: 3.6 },
    { desde: 62.5, hasta: 65.5, y: a - 2, ciclo: 3.4 },
    { desde: 72.3, hasta: 74.6, y: a - 2, ciclo: 3 },
    { desde: 92.5, hasta: 96.2, y: a - 1, ciclo: 3.8 },
    { desde: 109.5, hasta: 112.3, y: a, ciclo: 3.2 },
    { desde: 129.5, hasta: 134.5, y: a - 1, ciclo: 5 },
  ];
  const vapores = [
    { x: 22.7, y: 3, ciclo: 3.4, corrido: 0 },
    { x: 57.6, y: a - 2, ciclo: 3, corrido: 1 },
    { x: 102.6, y: 3, ciclo: 3.4, corrido: 2 },
    { x: 131.5, y: a - 1, ciclo: 2.8, corrido: 0.5 },
  ];
  const macetas = [
    { x: 7, y: 3, ciclo: 3.2, corrido: 0 },
    { x: 31.5, y: a, ciclo: 3, corrido: 1.2 },
    { x: 69.2, y: a - 2, ciclo: 2.8, corrido: 0.4 },
    { x: 95, y: a - 1, ciclo: 3, corrido: 2 },
    { x: 134.6, y: a - 1, ciclo: 2.6, corrido: 1.5 },
  ];
  return {
    terrazas,
    cornisas: [
      { desde: 12, hasta: 15, techo: 5 },
      { desde: 49.5, hasta: 51.5, techo: a + 1 },
      { desde: 53, hasta: 54.4, techo: a + 2.6 },
    ],
    chapas,
    pisadas: chapas.map(() => -1),
    moviles: [
      { desde: 76.3, hasta: 78.7, techo: a - 2, dx: 4, dy: 0, ciclo: 5 },
      { desde: 84.5, hasta: 86.9, techo: a - 3, dx: 0, dy: 2.4, ciclo: 4 },
      { desde: 117.4, hasta: 119.6, techo: a, dx: 3, dy: 0, ciclo: 4.5 },
    ],
    palomas,
    vapores,
    macetas,
    espantadas: palomas.map(() => 0),
    muros: [
      { terraza: 3, soga: false, cajon: { x: 23.5, alto: cajon } },
      { terraza: 8, soga: false, cajon: { x: 103.5, alto: cajon } },
    ],
    reja: { x: 67, piso: a - 2, botones: [60, 71], dura: dejaAbierta(gente), queda: 0 },
    tick: 0,
    camara: 0,
    ancho: 140,
  };
}

const pideMuro = (e: Escena, m: Muro) => e.terrazas[m.terraza]!.techo - e.terrazas[m.terraza - 1]!.techo - 1;

/** Si alguien se va en el medio, el cajón cubre su lugar y la reja espera más. */
export function ajustarCajon(e: Escena, gente: number): void {
  for (const m of e.muros) m.cajon.alto = Math.max(0, pideMuro(e, m) - gente);
  if (e.reja !== null) e.reja.dura = dejaAbierta(gente);
}

/** Unas 40 más 6 por persona. Las más ricas están donde es más fácil caerse. */
export function armarEmpanadas(e: Escena, gente: number): Punto[] {
  const t = (i: number) => e.terrazas[i]!.techo;
  const c = (i: number) => e.cornisas[i]!.techo;
  const ch = (i: number) => e.chapas[i]!.techo;
  const filas: [desde: number, hasta: number, y: number, cuantas: number][] = [
    [5, 8, t(0) + 0.5, 3],
    [12.3, 14.7, c(0) + 0.5, 4],
    [22, 26, t(2) + 0.5, 2],
    [36, 36.6, ch(0) + 1.6, 2],
    [39.5, 40.1, ch(1) + 1.6, 2],
    [43, 43.6, ch(2) + 1.6, 2],
    [49.8, 51.2, c(1) + 0.5, 5],
    [53.2, 54.2, c(2) + 0.5, 3],
    [68.5, 74, t(5) + 0.5, 3],
    [79, 82, t(5) + 2, 4],
    [85.2, 86.2, t(6) + 2.2, 3],
    [91.5, 95, t(6) + 1.8, 3],
    [109, 112, t(8) + 0.5, 3],
    [115, 115.6, ch(3) + 1.6, 2],
    [119, 121.5, t(8) + 1.8, 3],
    [125, 125.6, ch(4) + 1.6, 2],
  ];
  const factor = (40 + 6 * gente) / 46;
  return filas.flatMap(([desde, hasta, y, n]) => {
    const total = Math.round(n * factor);
    // De a una cada medio cuerpo como mucho: las que no entran van en otra fila arriba.
    const porFila = Math.floor((hasta - desde) / 0.5) + 1;
    return Array.from({ length: total }, (_, i) => {
      const fila = Math.floor(i / porFila);
      const enEsta = Math.min(porFila, total - fila * porFila);
      return { x: enEsta === 1 ? (desde + hasta) / 2 : desde + ((hasta - desde) * (i % porFila)) / (enEsta - 1), y: y + fila * 0.5 };
    });
  });
}
