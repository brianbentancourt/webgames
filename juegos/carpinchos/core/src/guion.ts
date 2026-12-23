/**
 * La movida contada de a poco. El servidor la manda ya resuelta; las pantallas la
 * pasan como una película: rueda el dado, avanza casilla por casilla y recién al
 * final el relator dice qué pasó. Lo usan la tele y, sin tele, el celular.
 */

import type { Carpincho } from './carpinchos.js';
import { TIEMPOS } from './config.js';
import { cuadros, lugares, mover, orden, type Lugar } from './pista.js';
import { anuncio, relato, relatoLargada } from './relato.js';
import type { VistaTV } from './vistas.js';

export type Sonido = 'dado' | 'sale' | 'salto' | 'barro' | 'pasto' | 'hinchada' | 'meta';

export interface Toma {
  lugares: Lugar[];
  frase: string | null;
  /** El dado en pantalla. Sin valor, todavía rueda. */
  dado: { de: Carpincho; valor: number | null } | null;
  /** Los que están en el aire. */
  saltan: readonly Carpincho[];
  /** La trampa que están pisando. */
  pisa: number | null;
  /** Ya se puede mostrar cómo quedó todo. */
  lista: boolean;
}

export interface Corte {
  en: number;
  toma: Partial<Toma>;
  suena?: Sonido;
}

type Escena = Pick<VistaTV, 'fase' | 'paso' | 'antes' | 'pista' | 'movidas' | 'llego' | 'jugadores'>;

/** Cómo se ve cuando no pasa nada, o justo antes de que empiece a pasar. */
export const quieta = (e: Escena): Toma => ({
  lugares: lugares(e.movidas.length > 0 ? e.antes : e.pista),
  frase: null,
  dado: null,
  saltan: [],
  pisa: null,
  lista: e.movidas.length === 0,
});

const ANTES_DE_LARGAR = 300;

export function guion(e: Escena): Corte[] {
  const [m] = e.movidas;
  if (m === undefined) return [];

  if (e.fase === 'largada') {
    let pista = e.antes;
    const cortes: Corte[] = e.movidas.map((x, i) => {
      pista = mover(pista, x.carpincho, x.dado, []).pista;
      return {
        en: ANTES_DE_LARGAR + i * TIEMPOS.entrada,
        toma: { lugares: lugares(pista), saltan: [x.carpincho], frase: '¡Largaron!' },
        suena: 'salto',
      };
    });
    cortes.push({
      en: ANTES_DE_LARGAR + e.movidas.length * TIEMPOS.entrada,
      toma: { saltan: [], lista: true, frase: relatoLargada(e.pista, e.paso) },
      suena: 'hinchada',
    });
    return cortes;
  }

  const quien = (id: string) => e.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const pasos = cuadros(e.antes, m);
  const tranco = m.cae - m.desde;
  const cortes: Corte[] = [
    { en: 0, toma: { frase: anuncio(m, e.paso), dado: { de: m.carpincho, valor: null } }, suena: 'dado' },
    { en: TIEMPOS.dado - 450, toma: { dado: { de: m.carpincho, valor: m.dado } }, suena: 'sale' },
    ...pasos.slice(0, tranco).map((l, i): Corte => ({
      en: TIEMPOS.dado + i * TIEMPOS.salto,
      toma: { lugares: l, saltan: m.grupo },
      suena: 'salto',
    })),
  ];
  let fin = TIEMPOS.dado + tranco * TIEMPOS.salto;
  if (m.trampa !== null) {
    cortes.push(
      { en: fin, toma: { saltan: [], pisa: m.trampa.casilla }, suena: m.abajo ? 'barro' : 'pasto' },
      { en: fin + TIEMPOS.trampa / 2, toma: { lugares: pasos.at(-1)!, saltan: m.grupo } },
    );
    fin += TIEMPOS.trampa;
  }
  const cambioDePunta = orden(e.antes)[0] !== orden(e.pista)[0];
  cortes.push({
    en: fin,
    toma: { saltan: [], pisa: null, lista: true, frase: relato(m, e.antes, e.pista, e.paso, quien) },
    ...(e.llego ? { suena: 'meta' as const } : cambioDePunta ? { suena: 'hinchada' as const } : {}),
  });
  return cortes;
}
