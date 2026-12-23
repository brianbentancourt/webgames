/** La partida en la tele: los dos tableros, el reloj y cómo viene cada uno. */

import { useEffect, useRef } from 'react';
import { REGLAS, TIEMPOS, personaje, type Esquina, type JugadorVista, type VistaTV } from '@avalancha/core';
import { sonidos } from './sonido.js';
import { Tablero } from './Tablero.js';

const MOTIVOS = {
  meta: `armó la bola ${REGLAS.meta}`,
  trabado: 'dejó al rival sin movimientos',
  tiempo: 'se quedó sin tiempo con la bola más grande',
} as const;

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Lado({ j, amenaza, blanco }: { j: JugadorVista; amenaza: boolean; blanco: Esquina | null }) {
  return (
    <section className="lado" data-amenaza={amenaza} style={{ '--color': personaje(j.asiento).color } as React.CSSProperties}>
      <header>
        <span className="lado-emoji">{personaje(j.asiento).emoji}</span>
        <span className="lado-nombre">
          {j.nombre}
          {!j.conectado && ' 📵'}
        </span>
        <span className="lado-rondas">
          {Array.from({ length: REGLAS.rondasParaGanar }, (_, i) => (i < j.rondas ? '●' : '○')).join(' ')}
        </span>
      </header>
      <div className="lado-tablero">
        <Tablero celdas={j.celdas} golpes={j.golpes} blanco={blanco} />
      </div>
      <footer>
        <span>{j.puntos} puntos</span>
        {j.enEspera > 0 && <span className="lado-espera">🪨 ×{j.enEspera} sin lugar</span>}
      </footer>
    </section>
  );
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  const { fase, jugadores, cierre, final, avalancha } = vista;
  const lado = (i: 0 | 1) => {
    const j = jugadores[i];
    if (!j) return null;
    const amenaza = avalancha?.hacia === j.id;
    return <Lado j={j} amenaza={amenaza} blanco={amenaza ? (jugadores[1 - i]?.esquina ?? null) : null} />;
  };
  const nombre = (id: string | null) => jugadores.find((j) => j.id === id)?.nombre ?? '';

  useEffect(() => {
    document.title = codigo ? `Avalancha · ${codigo}` : 'Avalancha';
  }, [codigo]);

  // Lo que pasa en los tableros suena cuando sube la cuenta, no en cada vista.
  const golpes = jugadores.reduce((s, j) => s + j.golpes, 0);
  const hacia = avalancha?.hacia ?? null;
  const rocas = avalancha?.rocas ?? 0;
  const vueltas = avalancha?.vueltas ?? 0;
  const mayor = Math.max(0, ...jugadores.flatMap((j) => j.celdas.map((c) => c?.nivel ?? 0)));
  const antes = useRef({ golpes, hacia, rocas, mayor });
  useEffect(() => {
    if (golpes > antes.current.golpes) sonidos.golpe();
    else if (hacia !== null && hacia !== antes.current.hacia) {
      if (vueltas > 0) sonidos.devuelta(vueltas);
      else sonidos.rocas();
    } else if (rocas > antes.current.rocas) sonidos.rocas();
    else if (rocas < antes.current.rocas && fase === 'jugando') sonidos.frena();
    else if (mayor > antes.current.mayor && mayor >= 5) sonidos.crece();
    antes.current = { golpes, hacia, rocas, mayor };
  }, [golpes, hacia, rocas, vueltas, mayor, fase]);

  useEffect(() => {
    if (fase === 'jugando') sonidos.largada();
    if (fase === 'resumen') sonidos.ronda();
    if (fase === 'final') sonidos.victoria();
  }, [fase]);

  useEffect(() => {
    if (fase === 'jugando' && vista.quedan > 0 && vista.quedan <= 10) sonidos.tic();
  }, [fase, vista.quedan]);

  return (
    <main className="juego">
      {lado(0)}
      <div className="centro">
        <p className="centro-ronda">ronda {Math.max(1, vista.ronda)}</p>
        <p className="centro-reloj" data-apura={fase === 'jugando' && vista.quedan <= 15}>
          {reloj(vista.quedan)}
        </p>
        {/* Siempre está, aunque vacío: si no, el centro salta con cada ataque. */}
        <div className="vuelo" data-hacia={avalancha ? jugadores.findIndex((j) => j.id === hacia) : undefined}>
          {avalancha && (
            <>
              <span className="vuelo-flecha" key={vueltas}>
                {jugadores[0]?.id === hacia ? '◀' : '▶'}
              </span>
              <span className="vuelo-rocas">🪨×{rocas}</span>
              <span className="vuelo-quedan">cae en {avalancha.quedan}</span>
              <span className="vuelo-vueltas">{vueltas > 0 && (vueltas === 1 ? '¡devuelta!' : `¡${vueltas} devoluciones!`)}</span>
            </>
          )}
        </div>
        <p className="centro-meta">gana quien arme la bola {REGLAS.meta}</p>
        <p className="centro-codigo">{codigo}</p>
      </div>
      {lado(1)}

      {fase === 'intro' && (
        <div className="velo">
          <h2 className="intro-titulo">Cómo se juega</h2>
          <ol className="reglas reglas-intro">
            <li>👆 Deslizá en tu celu: dos bolas iguales se juntan y crecen.</li>
            <li>🪨 Armar una bola 5 o más le tira una avalancha al otro.</li>
            <li>🎯 Tocá una esquina de su tablero en tu celu: ahí van a caer las rocas.</li>
            <li>🛡️ ¿Te viene una? Una bola {REGLAS.nivelFreno} frena una roca; una más grande la devuelve entera.</li>
            <li>💥 Las rocas que cayeron se rompen juntando bolas al lado.</li>
            <li>🏔️ Gana la ronda la primera bola {REGLAS.meta}, o quien no se trabe.</li>
          </ol>
          <p className="final-pie">Se gana con {REGLAS.rondasParaGanar} rondas · arranca en {TIEMPOS.intro / 1000} s</p>
        </div>
      )}

      {fase === 'resumen' && cierre && (
        <div className="cartel">
          <p>{cierre.ganador ? `¡Ronda para ${nombre(cierre.ganador)}!` : 'Ronda empatada'}</p>
          {cierre.ganador && <small>{MOTIVOS[cierre.motivo]}</small>}
        </div>
      )}

      {final && (
        <div className="velo">
          <h2 className="final-titulo">{final.campeon ? `🏆 ${nombre(final.campeon)}` : 'Empate'}</h2>
          <ol className="tabla-final">
            {jugadores.map((j) => (
              <li key={j.id}>
                <span>{personaje(j.asiento).emoji}</span>
                <strong>{j.nombre}</strong>
                <span>{j.rondas === 1 ? '1 ronda' : `${j.rondas} rondas`}</span>
                <span>{j.puntos} puntos</span>
                <span>mejor bola {j.stats.mayor}</span>
                <span>{j.stats.rocasTiradas === 1 ? '1 roca tirada' : `${j.stats.rocasTiradas} rocas tiradas`}</span>
                <span>{j.stats.devueltas === 1 ? '1 devolución' : `${j.stats.devueltas} devoluciones`}</span>
              </li>
            ))}
          </ol>
          <p className="final-pie">
            {final.voto.otraVez.length > 0
              ? `Quieren revancha: ${final.voto.otraVez.map(nombre).join(', ')}`
              : 'Pidan revancha desde el celu'}
          </p>
        </div>
      )}
    </main>
  );
}
