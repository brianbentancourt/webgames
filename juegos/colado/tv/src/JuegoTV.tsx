/**
 * La partida en la tele: el dibujo grande a la izquierda y, al lado, lo que está
 * pasando. No calcula reglas; pinta la vista que llega.
 */

import { personaje, type JugadorVista, type VistaTV } from '@colado/core';
import { useEffect, useState } from 'react';
import { sonidos } from './sonido.js';

const enLista = new Intl.ListFormat('es');

const jugador = (vista: VistaTV, id: string) => vista.jugadores.find((j) => j.id === id)!;
const nombre = (vista: VistaTV, id: string) => jugador(vista, id)?.nombre ?? '?';
const estiloDe = (j: JugadorVista | undefined) =>
  ({ '--color': personaje(j?.asiento ?? 0).color }) as React.CSSProperties;

function Segundos({ vista }: { vista: VistaTV }) {
  const [vence, setVence] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    setVence(vista.restanteMs === null ? null : Date.now() + vista.restanteMs);
    setAhora(Date.now());
  }, [vista.paso, vista.restanteMs]);
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const s = vence === null ? null : Math.max(0, Math.ceil((vence - ahora) / 1000));
  useEffect(() => {
    if (s !== null && s > 0 && s <= 4) sonidos.tic();
  }, [s]);
  if (s === null) return null;
  return <p className={`segundos ${s <= 4 ? 'urgente' : ''}`}>{s}</p>;
}

/** Cada trazo nuevo se dibuja solo; los que ya estaban no se vuelven a animar. */
function Lienzo({ vista }: { vista: VistaTV }) {
  return (
    <svg className="lienzo" viewBox="0 0 1000 1000" role="img" aria-label="El dibujo">
      {vista.trazos.map((t, i) => (
        <polyline
          key={`${vista.ronda}-${i}`}
          points={t.puntos.map((p) => p.join(',')).join(' ')}
          stroke={personaje(jugador(vista, t.jugador)?.asiento ?? 0).color}
          pathLength={1}
        />
      ))}
    </svg>
  );
}

/** La fila de jugadores, en el orden de la ronda. */
function Fila({ vista }: { vista: VistaTV }) {
  return (
    <ul className={`fila ${vista.orden.length > 7 ? 'apretada' : ''}`}>
      {vista.orden.map((id) => {
        const j = jugador(vista, id);
        const marca = vista.fase === 'votar' || vista.fase === 'ver' ? (j.listo ? '✓' : '…') : '';
        return (
          <li key={id} className={`${vista.dibuja === id ? 'activo' : ''} ${j.conectado ? '' : 'ausente'}`} style={estiloDe(j)}>
            <span>{personaje(j.asiento).emoji}</span>
            <span>{j.nombre}</span>
            <span className="fila-dato">
              {marca} ⭐ {j.total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Panel({ vista }: { vista: VistaTV }) {
  switch (vista.fase) {
    case 'ver':
      return (
        <>
          <p className="titulo">Miren su palabra</p>
          <p>Sin mostrarla. Este es el orden:</p>
          <Segundos vista={vista} />
          <Fila vista={vista} />
        </>
      );
    case 'dibujar':
      return (
        <>
          <p className="titulo">Dibuja {nombre(vista, vista.dibuja!)}</p>
          <p>
            Trazo {vista.turno + 1} de {vista.turnos}
          </p>
          <Segundos vista={vista} />
          <Fila vista={vista} />
        </>
      );
    case 'votar':
      return (
        <>
          <p className="titulo">¿Quién es el colado?</p>
          <p>Hablen y voten en el celu. Con empate, zafa.</p>
          <Segundos vista={vista} />
          <Fila vista={vista} />
        </>
      );
    case 'adivinar':
      return (
        <>
          <p className="titulo">¡Era {nombre(vista, vista.colado!)}!</p>
          <p>Si adivina la palabra, todavía suma.</p>
          <Segundos vista={vista} />
          <ul className="opciones">
            {vista.opciones.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      );
    case 'revelar': {
      const r = vista.resultado!;
      const colado = nombre(vista, vista.colado!);
      return (
        <>
          <p className="titulo">
            {r.que === 'zafa' ? `¡Zafó ${colado}!` : r.que === 'adivina' ? `${colado} adivinó` : `¡Agarraron a ${colado}!`}
          </p>
          <p className="palabra">{r.palabra}</p>
          <ul className={`fila revelacion ${vista.jugadores.length > 7 ? 'apretada' : ''}`}>
            {vista.jugadores.map((j) => (
              <li key={j.id} className={j.id === vista.colado ? 'activo' : ''} style={estiloDe(j)}>
                <span>{j.id === vista.colado ? '🕵️' : personaje(j.asiento).emoji}</span>
                <span>
                  {j.nombre}
                  <small>{r.votos[j.id] ? `votó a ${nombre(vista, r.votos[j.id]!)}` : 'no votó'}</small>
                </span>
                <span className="fila-dato">
                  +{r.sumas[j.id]} · ⭐ {j.total}
                </span>
              </li>
            ))}
          </ul>
        </>
      );
    }
    default:
      return null;
  }
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  useEffect(() => {
    if (vista.fase === 'dibujar') sonidos.turno();
    if (vista.fase === 'votar') sonidos.votar();
    if (vista.fase === 'adivinar') sonidos.suspenso();
    if (vista.fase === 'revelar') sonidos.revelar();
    if (vista.fase === 'final') sonidos.victoria();
  }, [vista.fase, vista.ronda, vista.turno]);

  useEffect(() => {
    if (vista.trazos.length > 0) sonidos.trazo();
  }, [vista.trazos.length]);

  if (vista.fase === 'intro') {
    return (
      <main className="aviso-pantalla intro-colado">
        <p className="intro-icono" aria-hidden>
          🕵️
        </p>
        <p className="aviso-titulo">Hay un colado</p>
        <p>Todos van a ver la misma palabra en el celu. Menos uno.</p>
        <p>Dibujen de a un trazo: lo justo para que les crean, sin regalar la palabra.</p>
      </main>
    );
  }

  if (vista.fase === 'final' && vista.final) {
    const ganadores = vista.final.ranking.filter((p) => p.puesto === 1);
    return (
      <main className="aviso-pantalla final-colado">
        <p className="aviso-titulo">
          {ganadores.length > 1 ? 'Empate: ' : '🏆 Ganó '}
          {enLista.format(ganadores.map((p) => nombre(vista, p.jugador)))}
        </p>
        <ul className={`fila podio ${vista.jugadores.length > 6 ? 'doble' : ''}`}>
          {vista.final.ranking.map((p) => (
            <li key={p.jugador} style={estiloDe(jugador(vista, p.jugador))}>
              <span>{p.puesto}º</span>
              <span>{nombre(vista, p.jugador)}</span>
              <span className="fila-dato">⭐ {p.total}</span>
            </li>
          ))}
        </ul>
        <p>Para la revancha, desde el celu.</p>
      </main>
    );
  }

  return (
    <main className="juego">
      <header className="juego-cabecera">
        <strong>{vista.categoria}</strong>
        <span>
          Ronda {vista.ronda} de {vista.rondas} · sala {codigo}
        </span>
      </header>
      <div className="juego-cuerpo">
        <Lienzo vista={vista} />
        <section className="panel">
          <Panel vista={vista} />
        </section>
      </div>
    </main>
  );
}
