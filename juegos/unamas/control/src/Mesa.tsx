/** Sin tele: lo que pasó y cómo está cada uno, en el celular. */

import { aspecto, noticia, personaje, type VistaJugador } from '@unamas/core';

export function Mesa({ vista }: { vista: VistaJugador }) {
  const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const noticias = vista.eventos.flatMap((e) => noticia(e, nombre) ?? []);
  const tiran = vista.apuntando.map((p) => `${nombre(p.de)} elige a quién tirarle ${p.tipo === 'hielo' ? '🧊' : '🌪️'}`);

  // Al final es una tabla de posiciones: el que ganó, arriba.
  if (vista.final) {
    return (
      <ol className="mesa posiciones">
        {vista.final.ranking.map((p) => {
          const j = vista.jugadores.find((x) => x.id === p.jugador)!;
          return (
            <li key={j.id} style={{ borderColor: personaje(j.asiento).color }}>
              <span>{p.puesto}º</span>
              <span>
                {personaje(j.asiento).emoji} {j.id === vista.yo.id ? 'Vos' : j.nombre}
              </span>
              <strong className="mesa-total">{p.total}</strong>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <section className="mesa">
      {[...noticias, ...tiran].map((t, i) => (
        <p key={i} className="noticia">
          {t}
        </p>
      ))}
      <p className="mesa-encabezado">
        <span>Ronda {vista.ronda}</span>
        <span>esta ronda</span>
        <span>total</span>
      </p>
      <ul>
        {vista.jugadores.map((j) => (
          <li key={j.id} className={`mesa-${j.situacion}`} style={{ borderColor: personaje(j.asiento).color }}>
            <span className="mesa-nombre">
              {personaje(j.asiento).emoji} {j.id === vista.yo.id ? 'Vos' : j.nombre}
              {j.eligio && !j.bot && ' ✓'}
              {j.golpe && (j.golpe.tipo === 'hielo' ? ' 🧊' : ' 🌪️')}
            </span>
            <span className="mesa-ronda">
              {j.situacion === 'quemado' ? '🔥 0' : `${j.situacion === 'plantado' && !j.golpe ? '✋ ' : ''}+${j.puntos}`}
            </span>
            <strong className="mesa-total">{j.total}</strong>
            {/* Tus cartas ya están grandes arriba. */}
            {j.id !== vista.yo.id && (
              <span className="mesa-cartas">
                {j.mano.map((c) => (
                  <span key={c.id} style={{ background: aspecto(c).color }}>
                    {aspecto(c).grande}
                  </span>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
