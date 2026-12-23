/**
 * El tablero. A la izquierda el mapa, a la derecha quién va ganando, arriba una
 * sola frase: qué hacer ahora o qué acaba de pasar.
 */

import { useEffect } from 'react';
import type { JugadorId, VistaTV } from '@salvese/core';
import { personaje } from '@salvese/core';
import { useEscena, type Escena } from './escena.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';
import { Tablero } from './Tablero.js';

const nombres = (vista: VistaTV, ids: JugadorId[]) => {
  const n = ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?');
  return n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
};

/** Lo que hay que gritar de este turno, en orden de importancia. */
function titulares(vista: VistaTV, escena: Escena): string[] {
  const r = vista.resolucion;
  if (!r || !escena.llegaron) return ['¡Allá van!'];
  const lineas: string[] = [];

  if (escena.explotaron) {
    for (const g of [...r.golpeados].sort((a, b) => b.cuanto - a.cuanto)) {
      lineas.push(`💥 ¡${nombres(vista, [g.jugador])} voló! −${g.cuanto}`);
    }
    if (r.bombas.length > 0 && r.golpeados.length === 0) lineas.push('💨 Las bombas no agarraron a nadie');
  }
  for (const c of r.choques) {
    lineas.push(
      c.robo
        ? `🤜 Choque: a ${nombres(vista, [c.robo.victima])} le sacaron ${c.robo.cuanto}`
        : `🤜 ${nombres(vista, c.jugadores)} chocaron`,
    );
  }
  if (r.cofre) {
    const quienes = r.movimientos
      .filter((m) => m.ruta.at(-1)!.x === r.cofre!.x && m.ruta.at(-1)!.y === r.cofre!.y)
      .map((m) => m.jugador);
    lineas.push(quienes.length > 0 ? `🎁 ¡Cofre para ${nombres(vista, quienes)}!` : '🎁 El cofre quedó tirado');
  }
  if (lineas.length === 0) lineas.push(r.bombas.length > 0 ? '💣 ¡Bombas en camino!' : 'Juntando oro…');
  return lineas.slice(0, 3);
}

function Cartel({ vista, escena, segundos }: { vista: VistaTV; escena: Escena; segundos: number | null }) {
  // El título de la intro va en el velo de las reglas; acá solo se guarda el lugar.
  if (vista.fase === 'intro') return <div className="cartel" />;
  if (vista.fase === 'elegir') {
    const faltan = vista.jugadores.filter((j) => !j.bot && !j.eligio);
    return (
      <div className="cartel cartel-elegir">
        <span className={`reloj ${segundos !== null && segundos <= 5 ? 'reloj-urgente' : ''}`}>
          {segundos === null ? '' : Math.ceil(segundos)}
        </span>
        <div>
          <p className="cartel-titulo">{vista.cofre ? `🎁 ¡Cae un cofre de ${vista.cofre.v}!` : '¿Adónde van?'}</p>
          <p className="cartel-texto">
            {faltan.length === 0
              ? 'ya está'
              : faltan.length > 2
                ? `faltan ${faltan.length}`
                : `falta${faltan.length > 1 ? 'n' : ''} ${faltan.map((j) => j.nombre).join(' y ')}`}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="cartel cartel-noticias">
      {titulares(vista, escena).map((t) => (
        <p key={t} className="noticia">
          {t}
        </p>
      ))}
    </div>
  );
}

function Marcador({ vista, escena }: { vista: VistaTV; escena: Escena }) {
  const orden = [...vista.jugadores].sort((a, b) => escena.puntos.get(b.id)! - escena.puntos.get(a.id)!);
  const punta = escena.puntos.get(orden[0]!.id)!;
  return (
    <ol className="marcador">
      {orden.map((j) => {
        const p = personaje(j.asiento);
        const oro = escena.puntos.get(j.id)!;
        return (
          <li key={j.id} style={{ '--color': p.color } as React.CSSProperties}>
            <span className="marcador-emoji">{p.emoji}</span>
            <span className="marcador-nombre">
              {oro === punta && punta > 0 ? '👑 ' : ''}
              {j.nombre}
              {j.bot && <small> bot</small>}
            </span>
            <span className={j.bombaLista ? 'marcador-bomba' : 'marcador-bomba apagada'}>💣</span>
            <strong key={oro} className="marcador-oro">
              {oro}
            </strong>
          </li>
        );
      })}
    </ol>
  );
}

function Intro() {
  return (
    <div className="velo">
      <h2 className="final-titulo">¡A juntar oro!</h2>
      <p className="intro-bajada">Miren su celu.</p>
      <ol className="reglas reglas-intro">
        <li>
          <span>🏃</span>
          <strong>Corré</strong> hasta 3 casillas y juntá oro. Todos a la vez.
        </li>
        <li>
          <span>💣</span>
          <strong>O tirá una bomba</strong> donde creas que va a estar otro. Vuela la mitad de su oro.
        </li>
        <li>
          <span>🤜</span>
          <strong>Si chocan</strong>, al más rico le roban.
        </li>
      </ol>
    </div>
  );
}

function Final({ vista }: { vista: VistaTV }) {
  const f = vista.final!;
  const ganadores = f.ranking.filter((p) => p.puesto === 1).map((p) => p.jugador);
  return (
    <div className="velo velo-final">
      <h2 className="final-titulo">
        {ganadores.length === 1 ? `¡Ganó ${nombres(vista, ganadores)}!` : `Empate: ${nombres(vista, ganadores)}`}
      </h2>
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
              <strong>{p.oro}</strong>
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
      <p className="final-pie">¿Revancha? Pídanla desde el celu.</p>
    </div>
  );
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  const escena = useEscena(vista);
  const segundos = useRestante(vista.restanteMs, vista.paso);
  const entero = segundos === null ? null : Math.ceil(segundos);

  useEffect(() => {
    if (vista.fase === 'elegir') sonidos.turno();
    if (vista.fase === 'final') sonidos.fanfarria();
  }, [vista.fase]);

  useEffect(() => {
    if (vista.fase === 'elegir' && entero !== null && entero <= 5 && entero > 0) sonidos.tic();
  }, [vista.fase, entero]);

  return (
    <div className={`juego ${vista.dorado ? 'juego-dorado' : ''}`}>
      <header className="barra">
        <h1>Sálvese quien pueda</h1>
        {vista.dorado && vista.fase !== 'final' && <span className="dorado">⭐ hora dorada: el oro vale doble</span>}
        <span className="turno">
          {vista.turno > 0 && vista.fase !== 'final' ? `turno ${vista.turno} de ${vista.turnos}` : ''}
          {codigo && <small> · sala {codigo}</small>}
        </span>
      </header>
      <Cartel vista={vista} escena={escena} segundos={segundos} />
      <div className="mesa">
        <Tablero vista={vista} escena={escena} />
        <Marcador vista={vista} escena={escena} />
      </div>
      {vista.fase === 'intro' && <Intro />}
      {vista.fase === 'final' && vista.final && <Final vista={vista} />}
    </div>
  );
}
