/** Qué tiene que sonar entre una vista y la siguiente. Sin audio, para poder probarlo. */

import { PULSOS, type Cuadro, type FaseTerraza, type Linea, type VistaTV } from '@asado/core';
import type { sonidos } from './sonido.js';

type Cual = keyof typeof sonidos;
export type Suena = [cual: Cual, cuanto?: number];

const AVISOS: Record<string, Cual> = {
  cayo: 'cayo', atras: 'atras', llego: 'llego', picotazo: 'picotazo', siguio: 'siguio', revento: 'revento', pase: 'pase', plaf: 'plaf', soga: 'soga', todos_abajo: 'todosAbajo',
};
/** Desde cuántos segundos avisa el fuego, igual que el marcador en rojo, y desde cuántos los cuenta. */
const POCO = 15;
const CONTADOS = 10;

const segundos = (pulsos: number) => Math.ceil(pulsos / PULSOS);

/** Cuántos hay debajo en la torre. */
function altura(l: Linea, todos: readonly Linea[]): number {
  let alto = 0;
  for (let o: Linea | undefined = l; o !== undefined && o[11] >= 0 && alto < todos.length; alto++) o = todos.find((x) => x[0] === o![11]);
  return alto;
}

function deUno(antes: Linea, l: Linea, todos: readonly Linea[]): Suena[] {
  const suena: Suena[] = [];
  const [n, , , , vy, , suelo, , , , pasada, sobre, burbuja, lleva, inmune] = l;
  if (lleva > antes[13]) suena.push(['empanada', lleva]);
  // Si lo cambiaron de lugar o lo revoleó una paloma, no saltó.
  if (pasada !== antes[10] || inmune > antes[14]) return suena;
  // Un salto es un tirón para arriba; caer de un andamio, no.
  if (suelo === 0 && burbuja === antes[12] && vy > 2 && vy - antes[4] > 2) suena.push(burbuja === 1 ? ['soplido'] : ['salto', n]);
  if (sobre >= 0 && antes[11] < 0) suena.push(['cabeza', altura(l, todos)]);
  return suena;
}

export class Oido {
  private cuadro: Cuadro | null = null;
  private fase: FaseTerraza | null = null;

  escuchar(v: VistaTV): Suena[] {
    const { cuadro: antes, fase: faseAntes } = this;
    const c = v.cuadro;
    const fase = v.mesa?.fase ?? faseAntes;
    this.cuadro = c;
    this.fase = fase;
    // Lo primero que se ve ya había pasado, y una vista repetida (alguien votó) no vuelve a sonar.
    if (antes === null || fase === null || c.k === antes.k) return [];
    if (fase === 'gano' || fase === 'perdio') return fase === faseAntes ? [] : [fase === 'gano' ? ['gano', v.final?.estrellas ?? 0] : ['perdio']];
    // Otra partida: arranca de cero.
    if (c.k < antes.k) return [];
    if (fase === 'jugando' && faseAntes === 'practica') return [['ya']];

    const suena: Suena[] = [];
    for (const l of c.j) {
      const suyo = antes.j.find((x) => x[0] === l[0]);
      if (suyo !== undefined) suena.push(...deUno(suyo, l, c.j));
    }
    if (c.t?.some(([id]) => !antes.t?.some((o) => o[0] === id))) suena.push(['tira']);
    for (const a of v.avisos ?? []) {
      if (a.t === 'picotazo' && a.de !== 'paloma') suena.push([a.de]);
      else if (a.t === 'guardo') suena.push(['guardo', a.cuantas]);
      else if (AVISOS[a.t] !== undefined) suena.push([AVISOS[a.t]!]);
    }
    if (c.espantadas.some((t, i) => t > antes.espantadas[i]!)) suena.push(['espanto']);
    if (c.pisadas.some((t, i) => t >= 0 && antes.pisadas[i]! < 0)) suena.push(['chapa']);
    if (c.reja > 0 && antes.reja === 0) suena.push(['rejaSube']);
    if (c.reja === 0 && antes.reja > 0) suena.push(['rejaBaja']);

    if (fase === 'practica') {
      const s = segundos(c.arranca);
      if (s !== segundos(antes.arranca) && s >= 1 && s <= 3) suena.push(['cuenta']);
      return suena;
    }
    const [s, tenia] = [segundos(c.f), segundos(antes.f)];
    if (s <= POCO && tenia > POCO) suena.push(['pocoFuego']);
    else if (s < tenia && s <= CONTADOS && s > 0) suena.push(['tic']);
    return suena;
  }
}
