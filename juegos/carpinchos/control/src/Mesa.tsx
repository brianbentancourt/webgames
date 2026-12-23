/** Cuántas monedas tiene cada uno: al final, y durante la partida si no hay tele. */

import { CARPINCHOS, personaje, type VistaJugador } from '@carpinchos/core';

export function Mesa({ vista }: { vista: VistaJugador }) {
  const puestos = vista.final
    ? vista.final.ranking.map((p) => ({ j: vista.jugadores.find((x) => x.id === p.jugador)!, puesto: `${p.puesto}º` }))
    : [...vista.jugadores].sort((a, b) => b.monedas - a.monedas).map((j) => ({ j, puesto: '' }));
  return (
    <ol className="mesa posiciones">
      {puestos.map(({ j, puesto }) => (
        <li key={j.id} style={{ borderColor: personaje(j.asiento).color }}>
          <span>{puesto || personaje(j.asiento).emoji}</span>
          <span className="mesa-nombre">
            {puesto && `${personaje(j.asiento).emoji} `}
            {j.id === vista.yo.id ? 'Vos' : j.nombre}
            {!vista.final &&
              j.fichas.map((f, i) => (
                <i key={i} className="mesa-ficha" style={{ background: CARPINCHOS[f.carpincho]!.color }}>
                  {f.paga}
                </i>
              ))}
          </span>
          <strong className="mesa-total">{j.monedas}</strong>
        </li>
      ))}
    </ol>
  );
}
