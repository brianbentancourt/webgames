import { CELDAS, LETRAS, nombreCelda, type Barco, type Celda, type MarVista } from '@naval/core';

/** El mar de un equipo. Con `tirar`, las casillas libres se pueden tocar. */
export function Mar({
  mar,
  barcos = [],
  miras = [],
  mia = null,
  ultima = null,
  tirar,
  chico = false,
}: {
  mar: MarVista;
  /** Barcos a la vista: los propios, o todos al final. */
  barcos?: Barco[];
  /** Cuántos compañeros marcan cada casilla. */
  miras?: Celda[];
  mia?: Celda | null;
  ultima?: Celda | null;
  tirar?: (c: Celda) => void;
  chico?: boolean;
}) {
  const hundidas = new Set(mar.hundidos.flat());
  const conBarco = new Set(barcos.flat());
  return (
    <div className={`mar ${chico ? 'mar-chico' : ''}`}>
      <span />
      {LETRAS.map((l) => (
        <span key={l} className="rotulo">
          {l}
        </span>
      ))}
      {Array.from({ length: CELDAS }, (_, c) => {
        const tirada = mar.agua.includes(c) || mar.tocadas.includes(c);
        const otros = miras.filter((m) => m === c).length;
        const clases = [
          'celda',
          conBarco.has(c) && 'barco',
          mar.agua.includes(c) && 'agua',
          mar.tocadas.includes(c) && 'tocada',
          hundidas.has(c) && 'hundida',
          otros > 0 && 'marcada',
          mia === c && 'mia',
          ultima === c && 'ultima',
        ]
          .filter(Boolean)
          .join(' ');
        return [
          c % LETRAS.length === 0 && (
            <span key={`f${c}`} className="rotulo">
              {c / LETRAS.length + 1}
            </span>
          ),
          <button
            key={c}
            type="button"
            className={clases}
            aria-label={nombreCelda(c)}
            disabled={!tirar || tirada}
            onClick={() => tirar?.(c)}
          >
            {hundidas.has(c) ? '🔥' : mar.tocadas.includes(c) ? '💥' : mar.agua.includes(c) ? '•' : otros > 0 ? otros : ''}
          </button>,
        ];
      })}
    </div>
  );
}
