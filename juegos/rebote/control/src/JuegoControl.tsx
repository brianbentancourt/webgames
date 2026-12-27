/** El celular durante la partida: casi todo el tiempo es un joystick. */

import { useEffect, useState } from 'react';
import {
  NOMBRE_PODER,
  RONDAS,
  lista,
  personaje,
  type Aviso,
  type MensajeEntrante,
  type VistaJugador,
} from '@rebote/core';
import { Mando } from './Mando.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Pantalla } from './Pantalla.js';
import { Mesa } from './Mesa.js';

type Mandar = (m: MensajeEntrante) => void;

/** Segundos que faltan para algo que el servidor contó en milisegundos. */
function useCuenta(faltaMs: number | null): number | null {
  const [vence, setVence] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    setAhora(Date.now());
    setVence(faltaMs === null ? null : Date.now() + faltaMs);
  }, [faltaMs]);
  useEffect(() => {
    if (vence === null) return;
    const id = setInterval(() => setAhora(Date.now()), 100);
    return () => clearInterval(id);
  }, [vence]);
  return vence === null || faltaMs === null ? null : Math.max(1, Math.ceil((vence - ahora) / 1000));
}

function textoDe(a: Aviso): string {
  if (a.t === 'rompi') return `¡Le diste a ${a.quien}! +${a.puntos}`;
  return a.t === 'solo' ? `🤦 ¡En contra!${a.puntos < 0 ? ` ${a.puntos}` : ''}` : `💥 Te dio ${a.quien}`;
}

/** El último aviso, un ratito. El teléfono vibra: los ojos están en la tele. */
function useAviso(aviso: Aviso | null): Aviso | null {
  const [visto, setVisto] = useState<Aviso | null>(null);
  // El que ya estaba cuando entró (recargó la página) no se repite.
  const [desde] = useState(aviso?.n ?? 0);
  const n = aviso?.n ?? 0;
  useEffect(() => {
    if (aviso === null || n <= desde) return;
    navigator.vibrate?.(aviso.t === 'rompi' ? 45 : [90, 50, 140]);
    setVisto(aviso);
    const id = setTimeout(() => setVisto(null), 2400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return visto;
}

/** `pantalla`: el código de la sala cuya pista hay que mostrar acá. `null`: hay tele. */
function Jugar({ vista, mandar, pantalla }: { vista: VistaJugador; mandar: Mandar; pantalla: string | null }) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const { emoji, color } = personaje(yo.asiento);
  const aviso = useAviso(vista.yo.aviso);
  const espera = useCuenta(vista.fase === 'jugando' ? vista.yo.vuelveMs : null);
  const poder = vista.yo.poder === null ? null : NOMBRE_PODER[vista.yo.poder];

  let cartel: string;
  if (vista.fase === 'intro') cartel = pantalla ? 'Izquierda mueve, derecha tira' : 'Mirá la tele: ahí se explica';
  else if (vista.fase === 'listos') cartel = pantalla ? `Sos ${emoji}: buscate en la pista` : `Buscá a ${emoji} en la tele`;
  else if (aviso !== null) cartel = textoDe(aviso);
  else if (poder !== null) cartel = `${poder.emoji} ${poder.nombre}: ${poder.que}`;
  else cartel = yo.corona ? '👑 Vas primero: todos te buscan' : `Vas ${vista.yo.puesto}º`;

  return (
    <div className={`jugar ${pantalla ? 'con-pantalla' : ''}`}>
      <header className="jugar-barra">
        <span className="ficha">
          <span className="ficha-cara" style={{ background: color }} aria-hidden>
            {emoji}
          </span>
          <span className="ficha-nombre">{yo.nombre}</span>
        </span>
        <span className={`cartel ${aviso ? aviso.t : ''}`}>{cartel}</span>
        <strong className="jugar-puntos">
          {yo.puntos}
          <small>{yo.puntos === 1 ? 'punto' : 'puntos'}</small>
        </strong>
      </header>
      {pantalla && <Pantalla codigo={pantalla} />}
      <Mando color={color} mandar={mandar} espera={espera}>
        {vista.yo.dormido && (
          <p className="dormido">
            <span>💤</span>
            Tocá para volver a la pista
          </p>
        )}
      </Mando>
    </div>
  );
}

/** Qué sigue: otra, a la sala, o me voy. */
function Despues({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const { voto } = vista.final!;
  const yaVote = voto.otraVez.includes(vista.yo.id);
  const nombres = (ids: string[]) =>
    ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?').join(', ');

  const salir = () => {
    mandar({ t: 'salir' });
    localStorage.removeItem('rebote.sesion');
    localStorage.removeItem('rebote.sala');
    // Un respiro para que el aviso salga antes de irse de la página.
    setTimeout(() => location.assign('/'), 200);
  };

  // Sin un div que los agrupe: la barra de abajo se fija contra toda la pantalla.
  return (
    <>
      {voto.otraVez.length > 0 && (
        <p className="voto">
          Quieren otra: {nombres(voto.otraVez)}
          {voto.faltan.length > 0 && <small>{voto.faltan.length === 1 ? 'falta 1' : `faltan ${voto.faltan.length}`}</small>}
        </p>
      )}
      <div className="acciones">
        <button type="button" className="grande" disabled={yaVote} onClick={() => mandar({ t: 'revancha' })}>
          {yaVote ? 'esperando a los demás…' : '🔁 revancha'}
        </button>
        {yaVote && voto.sinEsperar && (
          <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
            arrancar sin esperar
          </button>
        )}
      </div>
      <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
        volver a la sala
        <small>para cambiar jugadores o bots</small>
      </button>
      <CambiarJuego mandar={mandar} />
      <button type="button" className="salir" onClick={salir}>
        salir del juego
      </button>
    </>
  );
}

function Final({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const f = vista.final!;
  const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const ganadores = f.ranking.filter((p) => p.puesto === 1);
  const titulo =
    ganadores.length > 1
      ? `Empate: ${lista(ganadores.map((p) => nombre(p.jugador)))}`
      : f.puesto === 1
        ? '¡Ganaste!'
        : `¡Ganó ${nombre(ganadores[0]!.jugador)} con ${ganadores[0]!.total}!`;
  return (
    <>
      <div className="estado">
        <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🏁'}</span>
        <p className="estado-titulo">{titulo}</p>
        {(f.puesto > 1 || ganadores.length > 1) && (
          <p>
            Saliste {f.puesto}º de {f.de}
          </p>
        )}
      </div>
      <Mesa vista={vista} />
      <ul className="premios-celu">
        {f.todos.map((p) => (
          <li key={p.titulo} className="premio-celu">
            {p.titulo}: {p.nombre}
            <small>{p.detalle}</small>
          </li>
        ))}
      </ul>
      <Despues vista={vista} mandar={mandar} />
    </>
  );
}

export function JuegoControl({
  vista,
  mandar,
  lejos,
  codigo,
}: {
  vista: VistaJugador;
  mandar: Mandar;
  lejos: boolean;
  codigo: string;
}) {
  if (vista.fase === 'intro' || vista.fase === 'listos' || vista.fase === 'jugando') {
    return <Jugar vista={vista} mandar={mandar} pantalla={lejos ? codigo : null} />;
  }
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const sigue = RONDAS[vista.ronda];
  return (
    <Marco
      ficha={{ ...personaje(yo.asiento), nombre: yo.nombre }}
      derecha={
        <span className="mi-oro">
          {yo.puntos}
          <small>puntos</small>
        </span>
      }
    >
      {vista.fase === 'final' && vista.final ? (
        <Final vista={vista} mandar={mandar} />
      ) : (
        <>
          <div className="estado">
            <p className="estado-titulo">{sigue ? `Vas ${vista.yo.puesto}º` : '¡Tiempo!'}</p>
            <p>{sigue ? `Ahora viene: ${sigue.titulo}` : lejos ? 'Se viene el podio.' : 'Mirá la tele: se viene el podio.'}</p>
          </div>
          {sigue && <Mesa vista={vista} />}
        </>
      )}
    </Marco>
  );
}
