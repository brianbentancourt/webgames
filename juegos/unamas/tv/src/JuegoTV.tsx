/**
 * La mesa. Arriba una sola frase, abajo un renglón por persona con sus cartas.
 * Lo que pasó en un reparto viene en orden: cada cosa aparece con su demora.
 */

import { useEffect, useState } from 'react';
import {
  REGLAS,
  TIEMPOS,
  cierreDeRonda,
  cuentaDe,
  noticia,
  personaje,
  puntosDe,
  type JugadorId,
  type JugadorVista,
  type VistaTV,
} from '@unamas/core';
import { Carta } from './Carta.js';
import { Confeti, useContado } from './efectos.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

const demoraDe = (i: number) => 200 + i * TIEMPOS.porEvento;

const nombreDe = (vista: VistaTV, id: JugadorId) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';

const lista = (n: string[]) => (n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);

/** Cuántos eventos del reparto ya "pasaron" en la pantalla. */
function useRevelados(vista: VistaTV): number {
  const [hasta, setHasta] = useState({ paso: -1, n: 0 });
  useEffect(() => {
    const relojes = vista.eventos.map((_, i) =>
      setTimeout(() => setHasta({ paso: vista.paso, n: i + 1 }), demoraDe(i)),
    );
    return () => relojes.forEach(clearTimeout);
    // Un reparto es un paso: la misma vista repetida no vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  return hasta.paso === vista.paso ? hasta.n : 0;
}

/**
 * La mesa como se la va viendo: el servidor manda el reparto ya resuelto, y
 * mostrarlo así adelantaba los puntos y los sellos a las cartas.
 */
function hastaAhora(vista: VistaTV, revelados: number): VistaTV {
  const faltan = vista.eventos.slice(revelados);
  if (faltan.length === 0) return vista;
  return {
    ...vista,
    jugadores: vista.jugadores.map((j) => {
      const suyos = faltan.filter((e) => e.jugador === j.id);
      if (suyos.length === 0) return j;
      const tapadas = new Set(suyos.flatMap((e) => (e.t === 'carta' ? [e.carta.id] : [])));
      const mano = j.mano.filter((c) => !tapadas.has(c.id));
      const cambia = suyos.some((e) => e.t !== 'carta' && e.t !== 'salvado' && e.t !== 'remolino');
      const situacion = cambia ? 'jugando' : j.situacion;
      const golpeTapado = suyos.some((e) => e.t === 'hielo' || e.t === 'remolino');
      return {
        ...j,
        mano,
        situacion,
        golpe: golpeTapado ? null : j.golpe,
        puntos: situacion === 'quemado' ? 0 : puntosDe(mano),
      };
    }),
  };
}

function Cartel({ vista, segundos, revelados }: { vista: VistaTV; segundos: number | null; revelados: number }) {
  const reloj = (
    <span className={`reloj ${segundos !== null && segundos <= 4 ? 'reloj-urgente' : ''}`}>
      {segundos === null ? '' : Math.ceil(segundos)}
    </span>
  );

  if (vista.fase === 'elegir' || vista.fase === 'apuntar') {
    const humanos = vista.jugadores.filter((j) => !j.bot && j.situacion === 'jugando' && !j.eligio);
    const tiran = lista(vista.apuntando.map((p) => nombreDe(vista, p.de)));
    return (
      <div className="cartel cartel-elegir">
        {reloj}
        <div>
          <p className="cartel-titulo">
            {vista.fase === 'elegir' ? '¿Una más o te plantás?' : `${tiran} elige a quién tirarle`}
          </p>
          <p className="cartel-texto">
            {vista.fase === 'apuntar'
              ? vista.apuntando.map((p) => (p.tipo === 'hielo' ? '🧊' : '🌪️')).join(' ')
              : humanos.length === 0
                ? 'deciden los demás'
                : humanos.length > 2
                  ? `faltan ${humanos.length}`
                  : `falta${humanos.length > 1 ? 'n' : ''} ${lista(humanos.map((j) => j.nombre))}`}
          </p>
        </div>
      </div>
    );
  }

  if (vista.fase === 'resumen') {
    const { ronda, carrera } = cierreDeRonda(vista.jugadores, vista.meta);
    return (
      <div className="cartel">
        <p className="cartel-titulo">{ronda}</p>
        <p className="cartel-texto">{carrera}</p>
      </div>
    );
  }

  const lineas = vista.eventos.slice(0, revelados).flatMap((e) => noticia(e, (id) => nombreDe(vista, id)) ?? []);
  return (
    <div className="cartel cartel-noticias" key={vista.paso}>
      {lineas.length === 0 ? (
        <p className="cartel-titulo">{vista.ronda === 0 ? '¡Una más! Miren su celu.' : 'Van las cartas…'}</p>
      ) : (
        lineas.slice(-3).map((texto) => (
          <p key={texto} className="noticia">
            {texto}
          </p>
        ))
      )}
    </div>
  );
}

function Fila({ vista, j }: { vista: VistaTV; j: JugadorVista }) {
  const p = personaje(j.asiento);
  const quemado = j.situacion === 'quemado';
  const plantado = j.situacion === 'plantado';
  const ultima = j.mano.at(-1);
  const total = useContado(j.total);
  const enRonda = useContado(quemado ? 0 : j.puntos);
  const primero = j.total > 0 && j.total === Math.max(...vista.jugadores.map((x) => x.total));
  const suma = cuentaDe(j.mano);
  const apretada = vista.jugadores.length > 5;
  const conSuma = !quemado && suma.includes(' ') && !apretada;
  const golpe =
    j.golpe &&
    (j.golpe.tipo === 'hielo'
      ? `🧊 lo congeló ${nombreDe(vista, j.golpe.de)}`
      : `🌪️ remolino de ${nombreDe(vista, j.golpe.de)}`);

  return (
    <li
      className={`fila fila-${j.situacion} ${j.golpe?.tipo === 'hielo' ? 'fila-congelada' : ''} ${j.conectado ? '' : 'fila-ausente'}`}
      style={{ '--color': p.color } as React.CSSProperties}
    >
      {j.golpe && (
        <span className={`golpe-paso golpe-${j.golpe.tipo}`} aria-hidden>
          {j.golpe.tipo === 'hielo' ? '❄️' : '🌪️'}
        </span>
      )}
      <span className="fila-emoji">{p.emoji}</span>
      <span className="fila-nombre">
        {primero && '👑 '}
        {j.nombre}
        {j.bot && <small> bot</small>}
        {vista.fase === 'elegir' && j.eligio && !j.bot && <em> ✓</em>}
        {/* Abajo de las cartas no entra: se montaría sobre la fila siguiente. */}
        {apretada && j.golpe && (
          <small className="fila-golpe">
            {' '}
            {j.golpe.tipo === 'hielo' ? '🧊' : '🌪️'} {j.golpe.de === j.id ? 'propio' : `de ${nombreDe(vista, j.golpe.de)}`}
          </small>
        )}
      </span>
      <span className="fila-medio">
      <span className="fila-cartas">
        {/* Cuántas son, para que se solapen en abanico cuando no entran. */}
        <span className="naipes" style={{ '--n': j.mano.length } as React.CSSProperties}>
          {j.mano.map((c) => (
            <Carta
              key={c.id}
              carta={c}
              repetida={quemado && ultima?.tipo === 'numero' && c.tipo === 'numero' && c.n === ultima.n}
              girando={j.golpe?.tipo === 'remolino'}
            />
          ))}
        </span>
        {(quemado || plantado) && (
          <span key={j.situacion} className="sello">
            {quemado ? '🔥 afuera' : j.golpe?.tipo === 'hielo' ? `🧊 guarda ${j.puntos}` : `✋ guarda ${j.puntos}`}
          </span>
        )}
      </span>
      {(conSuma || (golpe && !apretada)) && (
        <span className="fila-suma">
          {conSuma && (
            <>
              {suma} = <strong>{j.puntos}</strong>
            </>
          )}
          {conSuma && golpe && ' · '}
          {!apretada && golpe}
        </span>
      )}
      </span>
      <span className="fila-ronda">
        <small>ronda</small>
        <strong>{quemado ? 0 : `+${enRonda}`}</strong>
      </span>
      <span className="fila-total">
        <small>total</small>
        <strong key={j.total}>{total}</strong>
        {vista.fase === 'resumen' && plantado && j.puntos > 0 && (
          <span className="vuela" aria-hidden>
            +{j.puntos}
          </span>
        )}
        <span className="barra-meta">
          <span style={{ width: `${Math.min(100, (total / vista.meta) * 100)}%` }} />
        </span>
      </span>
    </li>
  );
}

function Final({ vista }: { vista: VistaTV }) {
  const f = vista.final!;
  const ganadores = f.ranking.filter((p) => p.puesto === 1).map((p) => nombreDe(vista, p.jugador));
  return (
    <div className="velo">
      {/* Cuando el ganador ya entró: es el último del podio. */}
      <Confeti desdeMs={(f.ranking.length - 1) * 400 + 200} />
      <h2 className="final-titulo">{ganadores.length === 1 ? `¡Ganó ${ganadores[0]}!` : `Empate: ${lista(ganadores)}`}</h2>
      <ol className="podio">
        {f.ranking.map((p, i) => {
          const j = vista.jugadores.find((x) => x.id === p.jugador)!;
          return (
            <li
              key={p.jugador}
              className={p.puesto === 1 ? 'primero' : ''}
              style={{ animationDelay: `${(f.ranking.length - 1 - i) * 400}ms` }}
            >
              <span>{p.puesto}º</span>
              <span>{personaje(j.asiento).emoji}</span>
              <span className="podio-nombre">{j.nombre}</span>
              <strong>{p.total}</strong>
            </li>
          );
        })}
      </ol>
      <ul className="premios">
        {f.premios.map((p) => (
          <li key={p.titulo}>
            <strong>{p.titulo}</strong>
            <span>{p.nombre}</span>
            <small>{p.detalle}</small>
          </li>
        ))}
      </ul>
      <p className="final-pie">
        {f.voto.otraVez.length === 0
          ? '¿Otra? Elijan en el celu: revancha o volver a la sala.'
          : `Quieren otra: ${lista(f.voto.otraVez.map((id) => nombreDe(vista, id)))}${
              f.voto.faltan.length > 0 ? ` · ${f.voto.faltan.length === 1 ? 'falta 1' : `faltan ${f.voto.faltan.length}`}` : ''
            }`}
      </p>
    </div>
  );
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  const segundos = useRestante(vista.restanteMs, vista.paso);
  const entero = segundos === null ? null : Math.ceil(segundos);
  const eligiendo = vista.fase === 'elegir' || vista.fase === 'apuntar';
  const revelados = useRevelados(vista);
  const mesa = hastaAhora(vista, revelados);

  useEffect(() => {
    if (eligiendo && entero !== null && entero <= 4 && entero > 0) sonidos.tic();
  }, [eligiendo, entero]);

  useEffect(() => {
    vista.eventos.forEach((e, i) => {
      const en = demoraDe(i) / 1000;
      if (e.t === 'carta') sonidos.carta(en);
      else if (e.t === 'quemado') sonidos.quemado(en);
      else if (e.t === 'hielo') sonidos.hielo(en);
      else if (e.t === 'completo') sonidos.completo(en);
      else if (e.t === 'planta') sonidos.planta(en);
    });
    if (vista.fase === 'final') sonidos.completo();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  return (
    <div className="juego">
      <header className="barra">
        <h1>¡Una más!</h1>
        <span className="turno">
          {vista.ronda > 0 && `ronda ${vista.ronda} · quedan ${vista.quedan} cartas`}
          {codigo && <small> · sala {codigo}</small>}
        </span>
      </header>
      {vista.fase !== 'final' && vista.fase !== 'intro' && (
        <div className="mazo" aria-hidden>
          <span>🃏</span>
        </div>
      )}
      {vista.fase !== 'final' && vista.fase !== 'intro' && <Cartel vista={vista} segundos={segundos} revelados={revelados} />}
      <ul
        className={`filas ${vista.jugadores.length > 5 || matchMedia('(orientation: portrait)').matches ? 'filas-dos' : ''} ${vista.jugadores.length <= 4 ? 'filas-grandes' : ''}`}
      >
        {mesa.jugadores.map((j) => (
          <Fila key={j.id} vista={mesa} j={j} />
        ))}
      </ul>
      {vista.fase === 'intro' && (
        <div className="velo">
          <h2 className="intro-titulo">Cómo se juega</h2>
          <ol className="reglas reglas-intro">
            <li>
              <span>🃏</span>
              <strong>En tu celu:</strong> pedís otra carta o te plantás. Todos a la vez.
            </li>
            <li>
              <span>➕</span>
              <strong>Tus cartas suman:</strong> un 7, un 9 y un 4 son 20 puntos.
            </li>
            <li>
              <span>🔥</span>
              <strong>Si te sale un número que ya tenés,</strong> esa ronda hacés 0.
            </li>
            <li>
              <span>✋</span>
              <strong>Plantándote</strong> guardás los puntos. Gana el primero en llegar a {vista.meta}.
            </li>
            <li>
              <span>🌈</span>
              <strong>{REGLAS.distintos} números distintos:</strong> {REGLAS.premioCompleto} puntos de regalo.
            </li>
          </ol>
          <p className="intro-especiales">🧊 planta a otro · 🌪️ le hace comer {REGLAS.remolino} cartas · 🍀 te salva una vez · ×2 duplica tus números</p>
        </div>
      )}
      {vista.fase === 'final' && vista.final && <Final vista={vista} />}
    </div>
  );
}
