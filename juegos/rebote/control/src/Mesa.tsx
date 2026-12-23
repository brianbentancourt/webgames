/** Cómo viene cada uno: entre ronda y ronda, y al final. */

import { personaje, type VistaJugador } from '@rebote/core';

export function Mesa({ vista }: { vista: VistaJugador }) {
  const orden = [...vista.jugadores].sort((a, b) => b.puntos - a.puntos);
  return (
    <ol className="mesa posiciones">
      {orden.map((j) => (
        <li key={j.id} style={{ borderColor: personaje(j.asiento).color }}>
          <span>{orden.findIndex((o) => o.puntos === j.puntos) + 1}º</span>
          <span className="mesa-nombre">
            {personaje(j.asiento).emoji} {j.id === vista.yo.id ? 'Vos' : j.nombre}
            {!vista.final && <small>+{j.enRonda} en esta ronda</small>}
          </span>
          <strong className="mesa-total">{j.puntos}</strong>
        </li>
      ))}
    </ol>
  );
}
