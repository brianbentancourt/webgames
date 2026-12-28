/** Cómo está cada uno, con sus cartas, en el celular. Sin tele, también lo que pasó. */

import { useEffect, useState } from 'react';
import {
  ATAQUES,
  aspecto,
  demorasEnPantalla,
  hastaAhora,
  noticia,
  personaje,
  type Carta,
  type JugadorId,
  type VistaJugador,
} from '@unamas/core';

/**
 * El reparto contado de a una carta. Con tele va al mismo tiempo que allá, para no
 * adelantar quién se quema; sin tele, al ritmo de los sonidos.
 */
export function useReparto(vista: VistaJugador): { ahora: VistaJugador; contados: number } {
  const [hasta, setHasta] = useState({ paso: vista.paso, n: 0 });
  useEffect(() => {
    const relojes = demorasEnPantalla(vista).map((ms, i) =>
      setTimeout(() => setHasta({ paso: vista.paso, n: i + 1 }), ms),
    );
    return () => relojes.forEach(clearTimeout);
    // Un reparto es un paso: la misma vista repetida no vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  const contados = hasta.paso === vista.paso ? hasta.n : 0;
  return { ahora: hastaAhora(vista, contados), contados };
}

/** Las cartas de otro, chiquitas. `quema` marca las que te sacarían de la ronda si te las llevás. */
export function Cartitas({ mano, quema }: { mano: Carta[]; quema?: (c: Carta) => boolean }) {
  return (
    <span className="cartitas">
      {mano.map((c) => {
        const a = aspecto(c);
        return (
          <span key={c.id} className={quema?.(c) ? 'cartita-quema' : ''} style={{ background: a.color, color: a.tinta }}>
            {a.grande}
          </span>
        );
      })}
    </span>
  );
}

/** `salvo`: los que ya se ven en otro lado de la pantalla. */
export function Mesa({
  vista,
  sinTele,
  contados = vista.eventos.length,
  salvo = [],
}: {
  vista: VistaJugador;
  sinTele: boolean;
  /** Cuántas cosas del reparto ya se contaron. */
  contados?: number;
  salvo?: JugadorId[];
}) {
  const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const noticias = vista.eventos.slice(0, contados).flatMap((e) => noticia(e, nombre) ?? []);
  const tiran = vista.apuntando.map((p) => `${nombre(p.de)} elige a quién tirarle ${ATAQUES[p.tipo].icono}`);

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

  // Lo tuyo ya está grande arriba.
  const otros = vista.jugadores.filter((j) => j.id !== vista.yo.id && !salvo.includes(j.id));
  return (
    <section className={`mesa mesa-ronda-actual ${otros.length > 5 ? 'mesa-muchos' : ''}`}>
      {sinTele &&
        [...noticias, ...tiran].map((t, i) => (
          <p key={i} className="noticia">
            {t}
          </p>
        ))}
      {otros.length > 0 && (
        <p className="mesa-encabezado">
          <span>Ronda {vista.ronda}</span>
          <span>esta ronda</span>
          <span>total</span>
        </p>
      )}
      <ul>
        {otros.map((j) => (
          <li key={j.id} className={`mesa-${j.situacion}`} style={{ borderColor: personaje(j.asiento).color }}>
            <span className="mesa-nombre">
              {personaje(j.asiento).emoji} {j.nombre}
              {j.bot && ' 🤖'}
              {j.eligio && !j.bot && ' ✓'}
              {j.golpe && ` ${ATAQUES[j.golpe.tipo].icono}`}
            </span>
            <span className="mesa-ronda">
              {j.situacion === 'quemado'
                ? '🔥 0'
                : `${j.situacion === 'plantado' && j.golpe?.tipo !== 'hielo' ? '✋ ' : ''}+${j.puntos}`}
            </span>
            <strong className="mesa-total">{j.total}</strong>
            <Cartitas mano={j.mano} />
          </li>
        ))}
      </ul>
    </section>
  );
}
