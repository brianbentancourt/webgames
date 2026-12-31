/** El celular durante la partida: casi todo el tiempo es un joystick. */

import { useEffect, useState } from 'react';
import { MALDADES, MINIJUEGOS, cara, lista, type Aspecto, type Aviso, type MensajeEntrante, type VistaJugador } from '@empujones/core';
import { Vestir } from '../../../asado/control/src/Vestir.js';
import { Mando } from './Mando.js';
import { Abandonar, irse } from './Abandonar.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Pantalla } from './Pantalla.js';
import { Mesa } from './Mesa.js';

type Mandar = (m: MensajeEntrante) => void;

const VIBRA: Partial<Record<Aviso['t'], number | number[]>> = {
  pegue: 40,
  me_pegaron: [90, 40, 90],
  cai: [250],
  papa: [120, 60, 120, 60, 120],
  explote: [400],
  guarde: 30,
};

/** El último aviso, un ratito. El teléfono vibra: los ojos están en la tele. */
function useAviso(aviso: Aviso | null): Aviso | null {
  const [visto, setVisto] = useState<Aviso | null>(null);
  // El que ya estaba cuando entró (recargó la página) no se repite.
  const [desde] = useState(aviso?.n ?? 0);
  const n = aviso?.n ?? 0;
  useEffect(() => {
    if (aviso === null || n <= desde) return;
    navigator.vibrate?.(VIBRA[aviso.t] ?? 0);
    setVisto(aviso);
    const id = setTimeout(() => setVisto(null), 1800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return visto;
}

/** `pantalla`: el código de la sala que hay que mostrar acá. `null`: hay tele. */
function Jugar({ vista, mandar, pantalla }: { vista: VistaJugador; mandar: Mandar; pantalla: string | null }) {
  const yo = vista.jugadores[vista.yo.asiento]!;
  const { emoji, color } = cara(yo.aspecto);
  const m = MINIJUEGOS[vista.minijuego];
  const aviso = useAviso(vista.yo.aviso);
  const paloma = yo.en === 'paloma' || yo.en === 'cayendo';

  let cartel: string;
  if (aviso !== null) cartel = aviso.texto;
  else if (vista.fase === 'fin') cartel = yo.puesto === 1 ? '🏆 ¡Lo ganaste!' : `Saliste ${yo.puesto}º: +${yo.enRonda}`;
  else if (vista.yo.papa) cartel = '🥔 ¡La tenés vos! Empujá a alguien';
  else if (paloma) cartel = '🐦 Sos paloma: soltales algo encima';
  else if (vista.fase === 'practica') cartel = `Prueben: ${m.linea}`;
  else if (vista.fase === 'listos') cartel = pantalla ? `Sos ${emoji}` : `Buscate en la tele: sos ${emoji}`;
  else if (yo.maldad !== null) cartel = `${MALDADES[yo.maldad].emoji} Te tocó ${MALDADES[yo.maldad].nombre}`;
  else if (vista.minijuego === 'manotazo') cartel = vista.yo.carga > 0 ? `🌭 Llevás ${vista.yo.carga}: al plato` : `En tu plato hay ${yo.guardados}`;
  else cartel = m.linea;

  return (
    <div className={`jugar ${pantalla ? 'con-pantalla' : ''} ${vista.yo.papa ? 'quema' : ''}`}>
      <header className="jugar-barra">
        <span className="ficha">
          <span className="ficha-cara" style={{ background: color }} aria-hidden>
            {emoji}
          </span>
          <span className="ficha-nombre">{yo.nombre}</span>
        </span>
        <span className={`cartel ${aviso?.t ?? (vista.yo.papa ? 'papa' : '')}`}>{cartel}</span>
        <strong className="jugar-puntos">
          {yo.puntos}
          <small>{yo.puntos === 1 ? 'punto' : 'puntos'}</small>
        </strong>
        <Abandonar mandar={mandar} />
      </header>
      {pantalla && <Pantalla codigo={pantalla} />}
      <Mando color={color} mandar={mandar} accion={paloma ? '💩' : '👊'}>
        {yo.dormido && (
          <p className="dormido">
            <span>💤</span>
            Tocá para volver
          </p>
        )}
      </Mando>
    </div>
  );
}

/** Al último le toca elegir; los demás miran. */
function Maldecir({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const m = vista.maldad!;
  const [de, para] = [vista.jugadores[m.de]!, vista.jugadores[m.para]!];
  const soyYo = vista.yo.asiento === m.para;
  useEffect(() => {
    if (vista.yo.asiento === m.de && m.elegida === null) navigator.vibrate?.([80, 50, 80]);
  }, [vista.yo.asiento, m.de, m.elegida]);

  if (m.elegida !== null) {
    const { emoji, nombre, que } = MALDADES[m.elegida];
    return (
      <div className="estado">
        <span className="estado-icono">{emoji}</span>
        <p className="estado-titulo">{soyYo ? `Te tocó: ${nombre}` : `${nombre} para ${para.nombre}`}</p>
        <p>{soyYo ? `En el próximo, el que ${que} sos vos.` : `En el próximo, ${que}.`}</p>
      </div>
    );
  }
  if (vista.yo.asiento !== m.de) {
    return (
      <div className="estado">
        <span className="estado-icono">😈</span>
        <p className="estado-titulo">{soyYo ? `${de.nombre} te está eligiendo una maldad` : `${de.nombre} elige una maldad`}</p>
        <p>{soyYo ? 'Es por ir primero.' : `Es para ${para.nombre}, que va primero.`}</p>
      </div>
    );
  }
  return (
    <>
      <div className="estado">
        <p className="estado-titulo">😈 Elegí una maldad</p>
        <p>Es para {para.nombre}, que va primero.</p>
      </div>
      <div className="elegir-maldad">
        {m.opciones.map((o) => (
          <button key={o} type="button" onClick={() => mandar({ t: 'maldad', cual: o })}>
            <span>{MALDADES[o].emoji}</span>
            <strong>{MALDADES[o].nombre}</strong>
            <small>{MALDADES[o].que}</small>
          </button>
        ))}
      </div>
    </>
  );
}

/** Qué sigue: otra, a la sala, o me voy. */
function Despues({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const { voto } = vista.final!;
  const yaVote = voto.otraVez.includes(vista.yo.id);
  const nombres = (ids: string[]) =>
    ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?').join(', ');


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
      <button type="button" className="salir" onClick={() => irse(mandar)}>
        salir del juego
      </button>
    </>
  );
}

function Final({ vista, mandar, elegir }: { vista: VistaJugador; mandar: Mandar; elegir: (a: Aspecto) => void }) {
  const f = vista.final!;
  const [vistiendo, setVistiendo] = useState(false);
  // Lo que se elige acá vale para la próxima: la partida terminada no cambia.
  const [mio, setMio] = useState(vista.jugadores[vista.yo.asiento]!.aspecto);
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
      <button type="button" className="salir" onClick={() => setVistiendo(true)}>
        ✏️ cambiar tu macaco para la próxima
      </button>
      <Despues vista={vista} mandar={mandar} />
      {vistiendo && (
        <Vestir
          aspecto={mio}
          otros={vista.jugadores.filter((j) => j.asiento !== vista.yo.asiento).map((j) => j.aspecto)}
          elegir={(a) => {
            setMio(a);
            elegir(a);
          }}
          cerrar={() => setVistiendo(false)}
        />
      )}
    </>
  );
}

export function JuegoControl({
  vista,
  mandar,
  lejos,
  codigo,
  elegir,
}: {
  vista: VistaJugador;
  mandar: Mandar;
  lejos: boolean;
  codigo: string;
  elegir: (a: Aspecto) => void;
}) {
  const { fase } = vista;
  if (fase === 'practica' || fase === 'listos' || fase === 'jugando' || fase === 'fin') {
    return <Jugar vista={vista} mandar={mandar} pantalla={lejos ? codigo : null} />;
  }
  const yo = vista.jugadores[vista.yo.asiento]!;
  return (
    <Marco
      ficha={{ ...cara(yo.aspecto), nombre: yo.nombre }}
      derecha={
        <>
          <span className="mi-oro">
            {yo.puntos}
            <small>{yo.puntos === 1 ? 'punto' : 'puntos'}</small>
          </span>
          {fase !== 'final' && <Abandonar mandar={mandar} />}
        </>
      }
    >
      {fase === 'final' && vista.final ? (
        <Final vista={vista} mandar={mandar} elegir={elegir} />
      ) : fase === 'maldad' && vista.maldad ? (
        <Maldecir vista={vista} mandar={mandar} />
      ) : (
        <>
          <div className="estado">
            <p className="estado-titulo">Vas {vista.yo.puesto}º</p>
            <p>
              {vista.sigue
                ? `Ahora viene: ${MINIJUEGOS[vista.sigue].nombre}${vista.ronda + 1 === vista.rondas ? ', que vale doble' : ''}`
                : 'Se viene el podio.'}
            </p>
          </div>
          <Mesa vista={vista} />
        </>
      )}
    </Marco>
  );
}
