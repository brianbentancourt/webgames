/** Cómo viene cada uno: entre un minijuego y otro, y al final. */

import { cara, type VistaJugador } from '@empujones/core';

export function Mesa({ vista }: { vista: VistaJugador }) {
  const orden = [...vista.jugadores].sort((a, b) => b.puntos - a.puntos);
  return (
    <ol className="mesa posiciones">
      {orden.map((j) => (
        <li key={j.id} style={{ borderColor: cara(j.aspecto).color }}>
          <span>{orden.findIndex((o) => o.puntos === j.puntos) + 1}º</span>
          <span className="mesa-nombre">
            {cara(j.aspecto).emoji} {j.id === vista.yo.id ? 'Vos' : j.nombre}
            {!vista.final && vista.modo === 'corta' && <small>+{j.enRonda} en este</small>}
          </span>
          <strong className="mesa-total">{j.puntos}{vista.modo === 'tablero' && ' 🏆'}</strong>
        </li>
      ))}
    </ol>
  );
}
