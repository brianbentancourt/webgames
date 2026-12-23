/** La pista en miniatura: para elegir dónde va la trampa y, sin tele, para seguir la carrera. */

import { CARPINCHOS, REGLAS, personaje, type Lugar, type Trampa, type VistaJugador } from '@carpinchos/core';

export function Pistita({
  vista,
  lugares,
  elegibles = [],
  elegir,
}: {
  vista: VistaJugador;
  lugares: Lugar[];
  elegibles?: readonly number[];
  elegir?: (casilla: number) => void;
}) {
  const icono = (t: Trampa) => (t.tipo === 'barro' ? '🟤' : '🌿');
  return (
    <ol className="pistita">
      {Array.from({ length: REGLAS.casillas + 1 }, (_, i) => {
        const casilla = i + 1;
        const trampa = vista.trampas.find((t) => t.casilla === casilla);
        const aca = lugares
          .map((l, c) => ({ ...l, c }))
          .filter((l) => l.casilla === casilla)
          .sort((a, b) => b.altura - a.altura);
        const puede = elegibles.includes(casilla);
        const contenido = (
          <>
            <span className="pistita-pila">
              {aca.map(({ c }) => (
                <i key={c} style={{ background: CARPINCHOS[c]!.color }} title={CARPINCHOS[c]!.nombre} />
              ))}
              {trampa && (
                <b>
                  {icono(trampa)}
                  <small>{personaje(vista.jugadores.find((j) => j.id === trampa.de)?.asiento ?? 0).emoji}</small>
                </b>
              )}
            </span>
            <span className="pistita-numero">{casilla > REGLAS.casillas ? '🏁' : casilla}</span>
          </>
        );
        return (
          <li key={casilla} className={puede ? 'puede' : ''}>
            {elegir && puede ? (
              <button type="button" aria-label={`casilla ${casilla}`} onClick={() => elegir(casilla)}>
                {contenido}
              </button>
            ) : (
              contenido
            )}
          </li>
        );
      })}
    </ol>
  );
}
