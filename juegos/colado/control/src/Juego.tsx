/**
 * El celular durante la partida. El lienzo está siempre a la vista; abajo, la
 * única cosa que hay para hacer en este momento.
 */

import { personaje, simplificar, type MensajeEntrante, type Punto, type Trazo, type VistaJugador } from '@colado/core';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { useSonidos } from '../../tv/src/sonar.js';
import { sonidos } from './sonido.js';

type Mandar = (m: MensajeEntrante) => void;

/** Cuánto antes de que venza el turno se manda solo lo que haya dibujado. */
const MARGEN_ENVIO_MS = 800;

const enLista = new Intl.ListFormat('es');

const jugador = (vista: VistaJugador, id: string) => vista.jugadores.find((j) => j.id === id);
const nombreDe = (vista: VistaJugador, id: string) =>
  id === vista.yo.id ? 'vos' : (jugador(vista, id)?.nombre ?? '?');
const colorDe = (vista: VistaJugador, id: string) => personaje(jugador(vista, id)?.asiento ?? 0).color;

function Segundos({ vista }: { vista: VistaJugador }) {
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

const enSvg = (puntos: readonly Punto[]) => puntos.map((p) => p.join(',')).join(' ');

function Lienzo({
  vista,
  borrador,
  dibujar,
  tope,
}: {
  vista: VistaJugador;
  borrador?: Punto[];
  /** Si está, se puede dibujar: recibe el trazo a medida que crece. */
  dibujar?: ((puntos: Punto[]) => void) | undefined;
  /** Ancho máximo: es cuadrado, así que también le pone techo al alto. */
  tope: string;
}) {
  const trazando = useRef<Punto[] | null>(null);
  const punto = (e: PointerEvent<SVGSVGElement>): Punto => {
    const caja = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - caja.left) / caja.width) * 1000, ((e.clientY - caja.top) / caja.height) * 1000];
  };
  const linea = (t: Trazo, i: number) => (
    <polyline key={i} points={enSvg(t.puntos)} stroke={colorDe(vista, t.jugador)} />
  );
  return (
    <svg
      className={`lienzo ${dibujar ? 'activo' : ''}`}
      style={{ maxWidth: tope }}
      viewBox="0 0 1000 1000"
      role="img"
      aria-label="El dibujo"
      onPointerDown={(e) => {
        if (!dibujar) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        trazando.current = [punto(e)];
        dibujar(simplificar(trazando.current));
      }}
      onPointerMove={(e) => {
        if (!dibujar || !trazando.current) return;
        trazando.current.push(punto(e));
        dibujar(simplificar(trazando.current));
      }}
      onPointerUp={() => (trazando.current = null)}
      onPointerCancel={() => (trazando.current = null)}
    >
      {vista.trazos.map(linea)}
      {borrador && borrador.length > 0 && linea({ jugador: vista.yo.id, puntos: borrador }, -1)}
    </svg>
  );
}

/** Quién dibuja de qué color. */
function Leyenda({ vista }: { vista: VistaJugador }) {
  return (
    <ul className="leyenda">
      {vista.orden.map((id) => (
        <li key={id} style={{ borderColor: colorDe(vista, id) }}>
          {nombreDe(vista, id)}
          {vista.fase === 'votar' && jugador(vista, id)?.listo && ' ✓'}
        </li>
      ))}
    </ul>
  );
}

/** La palabra solo se ve mientras se aprieta: en un sillón se ven las pantallas. */
function Secreto({ vista }: { vista: VistaJugador }) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <button
      type="button"
      className="secreto"
      onPointerDown={() => setAbierto(true)}
      onPointerUp={cerrar}
      onPointerLeave={cerrar}
      onPointerCancel={cerrar}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!abierto ? '👁 apretá para ver tu palabra' : vista.yo.soyColado ? 'sos el colado' : vista.yo.palabra}
    </button>
  );
}

function Turno({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const meToca = vista.dibuja === vista.yo.id;
  const [borrador, setBorrador] = useState<Punto[]>([]);
  const [mandado, setMandado] = useState(false);
  const actual = useRef(borrador);
  actual.current = borrador;
  /** Con el dedo apoyado se sigue el mismo trazo; al levantarlo queda cerrado. */
  const cerrado = useRef(false);

  const enviar = () => {
    if (actual.current.length === 0) return;
    setMandado(true);
    mandar({ t: 'trazo', puntos: actual.current.map(([x, y]) => [x, y]) });
  };

  useEffect(() => {
    if (!meToca || vista.restanteMs === null) return;
    const reloj = setTimeout(enviar, Math.max(0, vista.restanteMs - MARGEN_ENVIO_MS));
    return () => clearTimeout(reloj);
  }, [meToca, vista.restanteMs]);

  const puede = meToca && !mandado;
  return (
    <>
      <div className="titulo-reloj">
        <p className="estado-titulo">{meToca ? '¡Te toca! Un solo trazo' : `Dibuja ${nombreDe(vista, vista.dibuja!)}`}</p>
        <Segundos vista={vista} />
      </div>
      <div onPointerDownCapture={(e) => cerrado.current && e.stopPropagation()} onPointerUp={() => (cerrado.current = actual.current.length > 0)}>
        <Lienzo
          vista={vista}
          borrador={borrador}
          dibujar={puede ? setBorrador : undefined}
          tope={`max(200px, calc(100dvh - ${meToca ? 300 : 240}px))`}
        />
      </div>
      <div className="acciones">
        <Secreto vista={vista} />
        {meToca && (
          <div className="botonera">
            <button
              type="button"
              disabled={borrador.length === 0 || mandado}
              onClick={() => {
                setBorrador([]);
                cerrado.current = false;
              }}
            >
              borrar
            </button>
            <button type="button" className="elegido" disabled={borrador.length === 0 || mandado} onClick={enviar}>
              mandar
            </button>
          </div>
        )}
      </div>
      <Leyenda vista={vista} />
    </>
  );
}

function Votar({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const otros = vista.jugadores.filter((j) => j.id !== vista.yo.id && !j.seFue);
  return (
    <>
      <div className="titulo-reloj">
        <p className="estado-titulo">¿Quién es el colado?</p>
        <Segundos vista={vista} />
      </div>
      <Lienzo vista={vista} tope={`max(130px, calc(100dvh - ${270 + Math.ceil(otros.length / 2) * 52}px))`} />
      {/* El borde de cada botón es el color de su trazo: hace de leyenda. */}
      <div className="botonera votacion">
        {otros.map((j) => (
          <button
            key={j.id}
            type="button"
            className={vista.yo.voto === j.id ? 'elegido' : ''}
            style={{ borderLeftColor: personaje(j.asiento).color }}
            onClick={() => mandar({ t: 'votar', a: j.id })}
          >
            {personaje(j.asiento).emoji} {j.nombre}
            {j.listo && ' ✓'}
          </button>
        ))}
      </div>
      <Secreto vista={vista} />
    </>
  );
}

function Adivinar({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  return (
    <>
      <div className="titulo-reloj">
        <p className="estado-titulo">
          {vista.yo.soyColado ? 'Te agarraron. ¿Cuál era?' : `Era ${nombreDe(vista, vista.colado!)}. Ahora adivina…`}
        </p>
        <Segundos vista={vista} />
      </div>
      <Lienzo vista={vista} tope={`max(170px, calc(100dvh - ${190 + Math.ceil(vista.opciones.length / 2) * 66}px))`} />
      {vista.yo.soyColado ? (
        <div className="botonera">
          {vista.opciones.map((p) => (
            <button key={p} type="button" onClick={() => mandar({ t: 'adivinar', palabra: p })}>
              {p}
            </button>
          ))}
        </div>
      ) : (
        <p className="faltan">{vista.opciones.join(' · ')}</p>
      )}
    </>
  );
}

function Revelar({ vista }: { vista: VistaJugador }) {
  const r = vista.resultado!;
  const colado = nombreDe(vista, vista.colado!);
  const titulo =
    r.que === 'zafa'
      ? vista.yo.soyColado ? '¡Zafaste!' : `Zafó ${colado}`
      : r.que === 'adivina'
        ? vista.yo.soyColado ? '¡Adivinaste!' : `${colado} adivinó la palabra`
        : vista.yo.soyColado ? 'Te agarraron' : `¡Agarraron a ${colado}!`;
  return (
    <>
      <div className="estado">
        <p className="estado-titulo">{titulo}</p>
        <p>
          La palabra era <strong>{r.palabra}</strong>
        </p>
      </div>
      <Lienzo vista={vista} tope="max(150px, 36dvh)" />
      <ul className="puntajes">
        {vista.jugadores.map((j) => (
          <li key={j.id} style={{ borderColor: personaje(j.asiento).color }}>
            <span>
              {j.nombre}
              {j.id === vista.colado && ' 🕵️'}
              <small> {!r.votos[j.id] ? 'no votó' : r.votos[j.id] === vista.yo.id ? 'te votó' : `votó a ${nombreDe(vista, r.votos[j.id]!)}`}</small>
            </span>
            <strong>+{r.sumas[j.id]}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

function Final({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const f = vista.final!;
  const yaVote = f.otraVez.includes(vista.yo.id);
  const ganadores = f.ranking.filter((p) => p.puesto === 1);
  return (
    <>
      <div className="estado">
        <span className="estado-icono">🏆</span>
        <p className="estado-titulo">
          {ganadores.length > 1 ? 'Empate: ' : 'Ganó '}
          {enLista.format(ganadores.map((p) => nombreDe(vista, p.jugador)))}
        </p>
      </div>
      <ul className="puntajes">
        {f.ranking.map((p) => (
          <li key={p.jugador} style={{ borderColor: colorDe(vista, p.jugador) }}>
            <span>
              {p.puesto}º {nombreDe(vista, p.jugador)}
            </span>
            <strong>{p.total}</strong>
          </li>
        ))}
      </ul>
      {f.otraVez.length > 0 && (
        <p className="faltan">Quieren otra: {f.otraVez.map((id) => nombreDe(vista, id)).join(', ')}</p>
      )}
      {f.quedan < 3 && <p className="faltan">Quedan menos de 3: volvé a la sala para sumar gente.</p>}
      <div className="acciones">
        <button type="button" className="grande" disabled={yaVote} onClick={() => mandar({ t: 'revancha' })}>
          {yaVote ? 'esperando a los demás…' : '🔁 revancha'}
        </button>
        {yaVote && f.sinEsperar && (
          <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
            arrancar sin esperar
          </button>
        )}
      </div>
      <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
        volver a la sala
      </button>
      <CambiarJuego mandar={mandar} />
      <button type="button" className="salir" onClick={() => irse(mandar)}>
        salir del juego
      </button>
    </>
  );
}

function Pantalla({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  switch (vista.fase) {
    case 'intro':
      return (
        <div className="estado">
          <span className="estado-icono">🕵️</span>
          <p className="estado-titulo">Hay un colado</p>
          <p>Todos van a ver la misma palabra, menos uno. Dibujen de a un trazo y descubran quién es.</p>
          <p>{sinTele ? 'Ya arranca.' : 'El ? tiene todas las reglas.'}</p>
        </div>
      );
    case 'ver': {
      const listo = jugador(vista, vista.yo.id)?.listo ?? false;
      return (
        <>
          <p className="estado-titulo">Mirá tu palabra sin que te vean</p>
          {vista.repetida && <p>Se fue el colado: hay otro y otra palabra.</p>}
          <Segundos vista={vista} />
          <Secreto vista={vista} />
          <button type="button" className="grande" disabled={listo} onClick={() => mandar({ t: 'visto' })}>
            {listo ? 'esperando a los demás…' : 'ya la vi'}
          </button>
        </>
      );
    }
    case 'dibujar':
      // Cada turno arranca de cero.
      return <Turno key={vista.paso} vista={vista} mandar={mandar} />;
    case 'votar':
      return <Votar vista={vista} mandar={mandar} />;
    case 'adivinar':
      return <Adivinar vista={vista} mandar={mandar} />;
    case 'revelar':
      return <Revelar vista={vista} />;
    case 'final':
      return <Final vista={vista} mandar={mandar} />;
  }
}

export function Juego(props: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  const { vista, mandar, sinTele } = props;
  useSonidos(vista);
  const yo = jugador(vista, vista.yo.id)!;
  const meToca = vista.dibuja === vista.yo.id;

  // Que el teléfono avise cuando es el turno.
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca, vista.turno]);

  return (
    <Marco ficha={{ ...personaje(yo.asiento), nombre: yo.nombre }} derecha={
        <>
          <span>⭐ {yo.total}</span>
          {sinTele && <BotonSonido />}
          {vista.fase !== 'final' && <Abandonar mandar={mandar} alcanzan={vista.jugadores.filter((j) => !j.seFue).length > 3} />}
        </>
      }>
      {vista.fase !== 'intro' && vista.fase !== 'final' && (
        <p className="categoria">
          {vista.categoria} · ronda {vista.ronda} de {vista.rondas}
        </p>
      )}
      <Pantalla {...props} />
    </Marco>
  );
}
