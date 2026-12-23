/**
 * Un tablero. Cada ficha es un elemento aparte, ubicado por fila y columna: como
 * conserva su id al deslizarse, el recorrido lo anima el CSS solo. Lo usa también
 * el celular.
 */

import { REGLAS, ROCA, type Celdas, type Esquina } from '@avalancha/core';
import './tablero.css';

export function Tablero({
  celdas,
  golpes = 0,
  blanco = null,
}: {
  celdas: Celdas;
  golpes?: number;
  /** La esquina donde están por caer las rocas. */
  blanco?: Esquina | null;
}) {
  const fichas = celdas
    .flatMap((f, i) => (f ? [{ ...f, fila: Math.floor(i / REGLAS.lado), col: i % REGLAS.lado }] : []))
    // El orden en el DOM no cambia: si se reordena, se corta la transición.
    .sort((a, b) => a.id - b.id);

  return (
    <div className="tablero" data-golpe={golpes === 0 ? undefined : golpes % 2}>
      {celdas.map((_, i) => (
        <span key={i} className="hueco" style={{ '--fila': Math.floor(i / REGLAS.lado), '--col': i % REGLAS.lado } as React.CSSProperties} />
      ))}
      {blanco !== null && <span className="blanco" data-esquina={blanco} />}
      {fichas.map((f) => (
        <span key={f.id} className="ficha-pos" style={{ '--fila': f.fila, '--col': f.col } as React.CSSProperties}>
          {/* La clave por nivel repite el "pop" cuando la bola crece. */}
          {f.nivel === ROCA ? (
            <span className="roca" />
          ) : (
            <span key={f.nivel} className="bola" data-nivel={f.nivel}>
              {f.nivel}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
