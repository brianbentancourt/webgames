/** La pista de costado. Cada uno se ubica por casilla y por altura en la pila; el resto es CSS. */

import { META, REGLAS, TODOS, personaje, type Toma, type Trampa, type VistaTV } from '@carpinchos/core';
import { Carpincho } from './Carpincho.js';

export function Charco({ tipo }: { tipo: Trampa['tipo'] }) {
  return tipo === 'barro' ? (
    <svg viewBox="0 0 60 26" aria-hidden>
      <path d="M4 17C2 9 13 8 18 8C24 3 37 3 42 8C52 7 59 12 56 18C54 25 40 24 30 24C18 25 6 24 4 17Z" fill="#5a3417" />
      <path d="M14 14C19 11 28 11 32 13M37 17C41 16 46 16 49 17" stroke="#8d5a2e" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  ) : (
    <svg viewBox="0 0 60 26" aria-hidden>
      <g stroke="#1f8a3b" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M12 24C12 16 8 11 5 8M20 24C20 13 19 8 17 3M30 24V2M40 24C40 13 41 8 44 3M48 24C48 16 52 11 56 8" />
      </g>
      <g stroke="#5fd068" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M16 24C16 17 14 13 12 10M25 24C25 16 25 12 24 8M35 24C35 16 36 12 38 9M44 24C44 18 46 14 49 12" />
      </g>
    </svg>
  );
}

/** Dos, uno arriba del otro: la regla que más cuesta contar con palabras. */
export const Torre = () => (
  <span className="torre" aria-hidden>
    <Carpincho quien={3} />
    <Carpincho quien={1} />
  </span>
);

export function PistaTV({ vista, toma }: { vista: VistaTV; toma: Toma }) {
  const dueño = (t: Trampa) => vista.jugadores.find((j) => j.id === t.de);
  return (
    <div className="pista">
      <div className="lomas" aria-hidden />
      <ol className="casillas">
        {Array.from({ length: REGLAS.casillas }, (_, i) => (
          <li key={i}>
            <span>{i + 1}</span>
          </li>
        ))}
      </ol>
      <div className="arco" style={{ '--casilla': META } as React.CSSProperties} aria-hidden>
        <span>META</span>
      </div>
      {vista.trampas.map((t) => (
        <span
          key={`${t.casilla}-${t.de}`}
          className={`trampa trampa-${t.tipo} ${toma.pisa === t.casilla ? 'pisada' : ''}`}
          style={{ '--casilla': t.casilla } as React.CSSProperties}
        >
          <span className="trampa-de">
            {personaje(dueño(t)?.asiento ?? 0).emoji} {t.tipo === 'barro' ? '−1' : '+1'}
          </span>
          <Charco tipo={t.tipo} />
        </span>
      ))}
      {TODOS.map((c) => {
        const l = toma.lugares[c]!;
        const salta = toma.saltan.includes(c);
        return (
          <div
            key={c}
            className={`corredor ${salta ? 'salta' : ''} ${l.casilla === 0 ? 'afuera' : ''}`}
            style={{ '--casilla': l.casilla, '--altura': l.altura, zIndex: 100 - l.casilla * 5 + l.altura + (salta ? 100 : 0) } as React.CSSProperties}
          >
            <div className="brinco" key={`${l.casilla}-${l.altura}`}>
              <Carpincho quien={c} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
