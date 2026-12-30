/** Elegir cómo se ve tu macaco. Cada toque se guarda y se ve en la tele. */

import { useState } from 'react';
import { BICHOS, COLORES, DETALLES, EXTRAS, GORROS, OPCIONES, seConfunden, type Aspecto } from '@asado/core';
import { Macaco } from '../../tv/src/VerMacaco.js';

const CLAVE = 'asado.aspecto';
const PARTES = Object.keys(OPCIONES) as (keyof Aspecto)[];
const NOMBRES: Record<keyof Aspecto, readonly string[]> = { bicho: BICHOS, color: COLORES.map((c) => c.nombre), gorro: GORROS, detalle: DETALLES, extra: EXTRAS };

/** El de la última vez, si sigue existiendo todo lo que tenía puesto. */
export function aspectoGuardado(): Aspecto | null {
  try {
    const a = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Aspecto | null;
    if (a === null || !PARTES.every((p) => Number.isInteger(a[p]) && a[p] >= 0 && a[p] < OPCIONES[p])) return null;
    return { bicho: a.bicho, color: a.color, gorro: a.gorro, detalle: a.detalle, extra: a.extra };
  } catch {
    return null;
  }
}
export const guardarAspecto = (a: Aspecto): void => localStorage.setItem(CLAVE, JSON.stringify(a));

const alAzar = (): Aspecto => Object.fromEntries(PARTES.map((p) => [p, Math.floor(Math.random() * OPCIONES[p])])) as unknown as Aspecto;

export function Vestir({
  aspecto,
  otros,
  elegir,
  cerrar,
}: {
  aspecto: Aspecto;
  otros: Aspecto[];
  elegir: (a: Aspecto) => void;
  cerrar: () => void;
}) {
  const [parte, setParte] = useState<keyof Aspecto>('bicho');
  const ocupado = (a: Aspecto) => otros.some((o) => seConfunden(o, a));
  const sortear = () => {
    let a = alAzar();
    while (ocupado(a)) a = alAzar();
    elegir(a);
  };

  return (
    <div className="modal-overlay" onClick={cerrar}>
      <div className="modal-contenido vestir" role="dialog" aria-label="Tu macaco" onClick={(e) => e.stopPropagation()}>
        <div className="vestir-muestra">
          <Macaco aspecto={aspecto} className="vestir-grande" />
          <button type="button" className="vestir-azar" onClick={sortear}>
            🎲 al azar
          </button>
        </div>
        <div className="vestir-partes" role="tablist">
          {PARTES.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={p === parte} onClick={() => setParte(p)}>
              {p}
            </button>
          ))}
        </div>
        <div className="vestir-opciones">
          {NOMBRES[parte].map((nombre, i) => {
            const quedaria = { ...aspecto, [parte]: i };
            return (
              <button
                key={nombre}
                type="button"
                aria-label={nombre}
                aria-pressed={aspecto[parte] === i}
                // Otro ya es igual: en la tele no se sabría cuál es cuál.
                disabled={ocupado(quedaria)}
                onClick={() => elegir(quedaria)}
              >
                <Macaco aspecto={quedaria} className="vestir-opcion" />
              </button>
            );
          })}
        </div>
        <button type="button" onClick={cerrar}>
          así queda
        </button>
      </div>
    </div>
  );
}
