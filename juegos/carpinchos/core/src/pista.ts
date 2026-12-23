/**
 * La pista y cómo se mueven. Una casilla es una pila: el primero de la lista está
 * abajo. El que avanza se lleva a todos los que tiene encima.
 */

import { REGLAS } from './config.js';
import type { Carpincho } from './carpinchos.js';

/** Casilla 0 es la largada; `META` es haber cruzado. */
export type Pista = Carpincho[][];

export const META = REGLAS.casillas + 1;

export interface Trampa {
  casilla: number;
  /** El pasto adelanta una; el barro atrasa una. */
  tipo: 'pasto' | 'barro';
  de: string;
}

export interface Movida {
  carpincho: Carpincho;
  dado: number;
  /** Él y los que llevaba encima, de abajo hacia arriba. */
  grupo: Carpincho[];
  desde: number;
  /** Dónde cayó antes de pisar nada. */
  cae: number;
  trampa: Trampa | null;
  hasta: number;
  /** Los que ya estaban en la casilla donde terminó. */
  conQuien: Carpincho[];
  /** Con el barro se resbala y queda debajo de los que estaban. */
  abajo: boolean;
}

export const pistaVacia = (): Pista => Array.from({ length: META + 1 }, () => []);

export const casillaDe = (pista: Pista, c: Carpincho) => pista.findIndex((pila) => pila.includes(c));

/** Del primero al último: manda la casilla y, en la misma, el que está más arriba. */
export const orden = (pista: Pista): Carpincho[] => [...pista].reverse().flatMap((pila) => [...pila].reverse());

/** Alguno ya cruzó. */
export const terminada = (pista: Pista) => pista[META]!.length > 0;

/** Mueve sin tocar la pista que entra. En la largada van todos sueltos: nadie carga a nadie. */
export function mover(
  pista: Pista,
  carpincho: Carpincho,
  dado: number,
  trampas: readonly Trampa[],
): { pista: Pista; movida: Movida } {
  const desde = casillaDe(pista, carpincho);
  const pila = pista[desde]!;
  const i = pila.indexOf(carpincho);
  const grupo = desde === 0 ? [carpincho] : pila.slice(i);
  const quedan = desde === 0 ? pila.filter((c) => c !== carpincho) : pila.slice(0, i);

  const cae = Math.min(META, desde + dado);
  const trampa = trampas.find((t) => t.casilla === cae) ?? null;
  const hasta = trampa === null ? cae : cae + (trampa.tipo === 'pasto' ? 1 : -1);
  const abajo = trampa?.tipo === 'barro';

  const nueva = pista.map((p, casilla) => (casilla === desde ? quedan : p));
  const conQuien = nueva[hasta]!;
  nueva[hasta] = abajo ? [...grupo, ...conQuien] : [...conQuien, ...grupo];
  return { pista: nueva, movida: { carpincho, dado, grupo, desde, cae, trampa, hasta, conQuien, abajo } };
}

/** Dónde se puede tirar algo: casillas vacías, sin otra trampa al lado y por delante de alguien. */
export function casillasLibres(pista: Pista, trampas: readonly Trampa[]): number[] {
  const ultimo = pista.findIndex((pila) => pila.length > 0);
  return pista.flatMap((pila, casilla) =>
    casilla > Math.max(1, ultimo) &&
    casilla < META &&
    pila.length === 0 &&
    !trampas.some((t) => Math.abs(t.casilla - casilla) <= 1)
      ? [casilla]
      : [],
  );
}

/**
 * La probabilidad de cada uno de ir primero cuando termine la vuelta. Exacta: prueba
 * todos los dados que faltan en todos los órdenes. Distintos caminos llegan a la
 * misma pista, así que se recuerda lo ya calculado.
 */
export function probabilidades(pista: Pista, bolsa: readonly Carpincho[], trampas: readonly Trampa[]): number[] {
  const cuantos = pista.flat().length;
  const vistas = new Map<string, number[]>();

  const recorrer = (p: Pista, quedan: readonly Carpincho[]): number[] => {
    const suma = new Array<number>(cuantos).fill(0);
    if (quedan.length === 0 || terminada(p)) {
      suma[orden(p)[0]!] = 1;
      return suma;
    }
    let clave = `${quedan.join('')}#`;
    for (let casilla = 0; casilla < p.length; casilla++) if (p[casilla]!.length > 0) clave += `${casilla}:${p[casilla]!.join('')},`;
    const ya = vistas.get(clave);
    if (ya) return ya;
    const caminos = quedan.length * REGLAS.carasDado;
    for (const c of quedan) {
      const resto = quedan.filter((x) => x !== c);
      for (let dado = 1; dado <= REGLAS.carasDado; dado++) {
        const sub = recorrer(mover(p, c, dado, trampas).pista, resto);
        for (let i = 0; i < cuantos; i++) suma[i]! += sub[i]! / caminos;
      }
    }
    vistas.set(clave, suma);
    return suma;
  };

  return recorrer(pista, bolsa);
}

/** Lo que paga una ficha. Cero es que ya no puede ganar la vuelta. */
export const pagaPor = (p: number) =>
  p <= 0 ? 0 : Math.max(REGLAS.base, Math.min(REGLAS.pagaMax, Math.round(REGLAS.base / p)));

/** Con uno solo que pueda ganar la vuelta no hay nada que apostar. */
export const definida = (pagos: readonly number[]) => pagos.filter((p) => p > 0).length <= 1;

export interface Lugar {
  casilla: number;
  altura: number;
}

/** Dónde está cada carpincho. */
export const lugares = (pista: Pista): Lugar[] => {
  const res: Lugar[] = [];
  pista.forEach((pila, casilla) =>
    pila.forEach((c, altura) => {
      res[c] = { casilla, altura: casilla === 0 ? 0 : altura };
    }),
  );
  return res;
};

/**
 * La movida cuadro por cuadro, casilla a casilla, para animarla. Al pasar por
 * encima de otros van sobre ellos. El último cuadro es la pista como quedó.
 */
export function cuadros(antes: Pista, m: Movida): Lugar[][] {
  const base = lugares(antes);
  const sinGrupo = antes.map((pila) => pila.filter((c) => !m.grupo.includes(c)));
  const conGrupoEn = (casilla: number, desdeAltura: number): Lugar[] =>
    base.map((l, c) => (m.grupo.includes(c) ? { casilla, altura: desdeAltura + m.grupo.indexOf(c) } : l));

  const res: Lugar[][] = [];
  for (let casilla = m.desde + 1; casilla <= m.cae; casilla++) res.push(conGrupoEn(casilla, sinGrupo[casilla]!.length));
  if (m.trampa !== null) {
    // En el barro queda abajo: a los que estaban los levanta.
    res.push(
      m.abajo
        ? conGrupoEn(m.hasta, 0).map((l, c) =>
            m.conQuien.includes(c) ? { casilla: m.hasta, altura: m.grupo.length + m.conQuien.indexOf(c) } : l,
          )
        : conGrupoEn(m.hasta, m.conQuien.length),
    );
  }
  return res;
}
