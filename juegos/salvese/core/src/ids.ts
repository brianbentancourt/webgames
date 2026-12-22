/** Identificadores con marca de tipo: strings en runtime, distintos para el compilador. */

declare const marca: unique symbol;

type Marcado<T extends string> = string & { readonly [marca]: T };

export type SalaId = Marcado<'SalaId'>;
export type JugadorId = Marcado<'JugadorId'>;

export const salaId = (v: string) => v as SalaId;
export const jugadorId = (v: string) => v as JugadorId;
