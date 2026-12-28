/** La partida en el celular: tu equipo, su flota y adónde tirar. */

import { useEffect } from 'react';
import { NOMBRES_EQUIPO, nombreCelda, type EquipoId, type MensajeEntrante, type VistaJugador } from '@naval/core';
import { Mar } from './Mar.js';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { useRestante } from './reloj.js';
import { useSonidos } from '../../tv/src/sonar.js';

type Mandar = (m: MensajeEntrante) => void;
type Props = { vista: VistaJugador; mandar: Mandar };

export const COLOR_EQUIPO = ['#ff6b57', '#4db5ff'] as const;
const EMOJI_EQUIPO = ['🔴', '🔵'] as const;

const otro = (e: EquipoId): EquipoId => (e === 0 ? 1 : 0);
const RESULTADO = { agua: '💧 Agua', tocado: '💥 ¡Tocado!', hundido: '🔥 ¡Hundido!' } as const;

function Tripulacion({ vista, equipo }: { vista: VistaJugador; equipo: EquipoId }) {
  return (
    <ul className="tripulacion" style={{ '--color': COLOR_EQUIPO[equipo] } as React.CSSProperties}>
      {vista.jugadores
        .filter((j) => j.equipo === equipo)
        .map((j) => (
          <li key={j.id}>
            {j.bot ? '🤖 ' : ''}
            {j.id === vista.yo.id ? 'Vos' : j.nombre}
            {j.dormido ? ' 💤' : ((vista.fase === 'armar' && j.listo) || j.fuego) && ' ✓'}
          </li>
        ))}
    </ul>
  );
}

function Armar({ vista, mandar }: Props) {
  const { equipo, id, barcos } = vista.yo;
  const yo = vista.jugadores.find((j) => j.id === id)!;
  const mios = vista.jugadores.filter((j) => j.equipo === equipo);
  // Cambiar de equipo no puede dejar uno vacío.
  const puedeCambiar = mios.length > 1 || vista.jugadores.some((j) => j.equipo !== equipo && j.bot);
  return (
    <>
      <div className="estado">
        <p className="estado-titulo">Equipo {NOMBRES_EQUIPO[equipo]}</p>
        <p>Esta es la flota de ustedes. Que no la vean.</p>
      </div>
      <Mar mar={vista.mares[equipo]} barcos={barcos} />
      <Tripulacion vista={vista} equipo={equipo} />
      <div className="acciones">
        <div className="fila-botones">
          <button type="button" className="grande secundario" onClick={() => mandar({ t: 'sortear' })}>
            🔀 otra flota
          </button>
          <button
            type="button"
            className="grande secundario"
            disabled={!puedeCambiar}
            onClick={() => mandar({ t: 'cambiar_equipo' })}
          >
            ⇄ cambiar equipo
          </button>
        </div>
        <button type="button" className="grande" disabled={yo.listo} onClick={() => mandar({ t: 'zarpar' })}>
          {yo.listo ? 'esperando a los demás…' : '⚓ ¡a zarpar!'}
        </button>
      </div>
    </>
  );
}

function Turno({ vista, mandar, segundos }: Props & { segundos: number | null }) {
  const { equipo, id, barcos, miras } = vista.yo;
  const rival = otro(equipo);
  const meToca = vista.turno === equipo;
  const mia = miras.find((m) => m.jugador === id);
  const companeros = miras.filter((m) => m.jugador !== id);
  const reloj = segundos !== null && <span className={segundos <= 5 ? 'urgente' : ''}> · {Math.ceil(segundos)}</span>;

  if (!meToca) {
    return (
      <>
        <div className="estado">
          <p className="estado-titulo">
            Tira el equipo {NOMBRES_EQUIPO[vista.turno]}
            {reloj}
          </p>
          <p>Crucen los dedos: este es su mar.</p>
        </div>
        <Mar mar={vista.mares[equipo]} barcos={barcos} />
      </>
    );
  }

  const enEquipo = vista.jugadores.filter((j) => j.equipo === equipo && !j.bot).length > 1;
  return (
    <>
      <div className="estado">
        <p className="estado-titulo">
          ¡Les toca!
          {reloj}
        </p>
        <p>
          {enEquipo
            ? 'Pónganse de acuerdo: sale la casilla más votada.'
            : 'Tocá una casilla del mar enemigo y disparen.'}
        </p>
      </div>
      <Mar
        mar={vista.mares[rival]}
        miras={companeros.map((m) => m.celda)}
        mia={mia?.celda ?? null}
        tirar={(celda) => mandar({ t: 'mira', celda })}
      />
      {companeros.length > 0 && (
        <p className="votos">
          {companeros
            .map((m) => `${vista.jugadores.find((j) => j.id === m.jugador)?.nombre} ${m.fuego ? 'dispara a' : 'mira'} ${nombreCelda(m.celda)}`)
            .join(' · ')}
        </p>
      )}
      <div className="acciones">
        <button
          type="button"
          className="grande fuego"
          disabled={!mia || mia.fuego}
          onClick={() => mia && mandar({ t: 'fuego', celda: mia.celda })}
        >
          {!mia ? 'elegí una casilla' : mia.fuego ? `${nombreCelda(mia.celda)} · esperando al equipo…` : `🎯 ¡Fuego en ${nombreCelda(mia.celda)}!`}
        </button>
      </div>
    </>
  );
}

function Resultado({ vista }: { vista: VistaJugador }) {
  const d = vista.ultimo!;
  const { equipo, barcos } = vista.yo;
  const nuestro = d.equipo === equipo;
  const donde = otro(d.equipo);
  const bueno = nuestro === (d.resultado !== 'agua');
  return (
    <>
      <div className={`estado ${bueno ? 'estado-bien' : 'estado-mal'}`}>
        <p className="estado-titulo">{RESULTADO[d.resultado]}</p>
        <p>
          {nuestro ? 'Tiraron' : `El equipo ${NOMBRES_EQUIPO[d.equipo]} tiró`} en {nombreCelda(d.celda)}
          {d.resultado !== 'agua' && vista.ganador === null && (nuestro ? ': tiran de nuevo' : ': tira de nuevo')}
        </p>
      </div>
      <Mar mar={vista.mares[donde]} barcos={donde === equipo ? barcos : []} ultima={d.celda} />
    </>
  );
}

function Final({ vista, mandar }: Props) {
  const f = vista.final!;
  const { equipo, id } = vista.yo;
  const gane = vista.ganador === equipo;
  const yaVote = f.otraVez.includes(id);
  const faltan = f.faltan.length;
  return (
    <>
      <div className="estado">
        <span className="estado-icono">{gane ? '🏆' : '🌊'}</span>
        <p className="estado-titulo">{gane ? '¡Ganaron!' : `Ganó el equipo ${NOMBRES_EQUIPO[vista.ganador!]}`}</p>
      </div>
      <div className="mares-finales">
        <div>
          <p className="rotulo-mar">El mar de ellos</p>
          <Mar mar={vista.mares[otro(equipo)]} barcos={vista.flotas![otro(equipo)]} chico />
        </div>
        <div>
          <p className="rotulo-mar">El de ustedes</p>
          <Mar mar={vista.mares[equipo]} barcos={vista.flotas![equipo]} chico />
        </div>
      </div>
      {f.otraVez.length > 0 && faltan > 0 && <p className="votos">{faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}</p>}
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

export function JuegoControl({ vista, mandar, sinTele }: Props & { sinTele: boolean }) {
  useSonidos(vista);
  const segundos = useRestante(vista.restanteMs, vista.paso);
  const { equipo, id } = vista.yo;

  const meToca = vista.fase === 'turno' && vista.turno === equipo;
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca]);

  const yo = vista.jugadores.find((j) => j.id === id)!;
  const ficha = { color: COLOR_EQUIPO[equipo], emoji: EMOJI_EQUIPO[equipo], nombre: yo.nombre };
  const marcador = (
    <span className="a-flote">
      {([equipo, otro(equipo)] as const).map((e) => (
        <span key={e} style={{ color: COLOR_EQUIPO[e] }}>
          🚢 {vista.mares[e].aflote.length}
        </span>
      ))}
    </span>
  );

  return (
    <Marco ficha={ficha} derecha={
        <>
          {marcador}
          {sinTele && <BotonSonido />}
          {vista.fase !== 'final' && <Abandonar mandar={mandar} />}
        </>
      }>
      {yo.dormido && (vista.fase === 'turno' || vista.fase === 'disparo') && (
        <button type="button" className="dormido" onClick={() => mandar({ t: 'volvi' })}>
          💤 Juegan sin esperarte · <strong>volver</strong>
        </button>
      )}
      {vista.fase === 'armar' ? (
        <Armar vista={vista} mandar={mandar} />
      ) : vista.fase === 'turno' ? (
        <Turno vista={vista} mandar={mandar} segundos={segundos} />
      ) : vista.fase === 'disparo' ? (
        <Resultado vista={vista} />
      ) : (
        <Final vista={vista} mandar={mandar} />
      )}
    </Marco>
  );
}
