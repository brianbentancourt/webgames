/** Cuántas quejas tiene cada uno: al final, entre viajes, y durante el viaje si no hay tele. */

import { personaje, quejasEn, type Etapa, type VistaJugador } from '@bondi/core';

export function Mesa({ vista, etapa }: { vista: VistaJugador; etapa: Etapa }) {
  const orden = vista.jugadores.map((j) => ({ j, quejas: quejasEn(vista, j, etapa) })).sort((a, b) => a.quejas - b.quejas);
  return (
    <ol className="mesa posiciones">
      {orden.map(({ j, quejas }) => (
        <li key={j.id} style={{ borderColor: personaje(j.asiento).color }}>
          <span>{orden.findIndex((o) => o.quejas === quejas) + 1}º</span>
          <span className="mesa-nombre">
            {personaje(j.asiento).emoji} {j.asiento === vista.yo.asiento ? 'Vos' : j.nombre}
          </span>
          <strong className="mesa-total">{quejas}</strong>
        </li>
      ))}
    </ol>
  );
}
