/**
 * El celular durante la partida: tu mano y dos botones. Cuando te toca tirar hielo
 * o remolino, los botones son las caras de los demás.
 */

import { useEffect, useState } from 'react';
import { aspecto, cierreDeRonda, cuentaDe, numeros, personaje, type Carta, type MensajeEntrante, type VistaJugador } from '@unamas/core';
import { Marco } from './Marco.js';
import { Mesa } from './Mesa.js';

type Mandar = (m: MensajeEntrante) => void;

function useSegundos(restanteMs: number | null, paso: number): number | null {
  const [vence, setVence] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    setVence(restanteMs === null ? null : Date.now() + restanteMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, restanteMs === null]);
  useEffect(() => {
    if (vence === null) return;
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, [vence]);
  return vence === null ? null : Math.max(0, Math.ceil((vence - ahora) / 1000));
}

function Mano({ cartas, quemado }: { cartas: Carta[]; quemado: boolean }) {
  return (
    <div className="mano">
      {cartas.map((c, i) => {
        const a = aspecto(c);
        return (
          <span
            key={c.id}
            className={`carta ${quemado && i === cartas.length - 1 ? 'carta-repetida' : ''}`}
            style={{ '--color': a.color } as React.CSSProperties}
          >
            <strong>{a.grande}</strong>
            <small>{a.chico}</small>
          </span>
        );
      })}
    </div>
  );
}

function Segundos({ vista }: { vista: VistaJugador }) {
  const s = useSegundos(vista.restanteMs, vista.paso);
  return <p className={`segundos ${s !== null && s <= 4 ? 'urgente' : ''}`}>{s}</p>;
}

function Apuntar({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const { tipo, opciones } = vista.yo.apuntar!;
  const puntero = Math.max(...vista.jugadores.map((j) => j.total));
  // Primero los rivales, del que va adelante al último; "A mí" al final.
  const blancos = opciones
    .map((id) => vista.jugadores.find((x) => x.id === id)!)
    .sort((a, b) => Number(a.id === vista.yo.id) - Number(b.id === vista.yo.id) || b.total - a.total);
  return (
    <>
      <div className="estado">
        <span className="estado-icono">{tipo === 'hielo' ? '🧊' : '🌪️'}</span>
        <p className="estado-titulo">{tipo === 'hielo' ? '¿A quién congelás?' : '¿A quién le tirás el remolino?'}</p>
        <p>{tipo === 'hielo' ? 'Guarda lo que tiene y no suma más.' : 'Come 3 cartas seguidas.'}</p>
      </div>
      <Segundos vista={vista} />
      <ul className="blancos">
        {blancos.map((j) => (
          <li key={j.id}>
            <button type="button" style={{ borderColor: personaje(j.asiento).color }} onClick={() => mandar({ t: 'apuntar', a: j.id })}>
              <strong>
                {personaje(j.asiento).emoji} {j.id === vista.yo.id ? 'A mí' : j.nombre}
                {j.total > 0 && j.total === puntero && ' 👑'}
              </strong>
              <small>
                total {j.total} · en juego {j.puntos}
              </small>
              {j.id === vista.yo.id && (
                <small>{tipo === 'hielo' ? `me planto con ${j.puntos}` : 'como yo las 3 cartas'}</small>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Cierre({ vista, total }: { vista: VistaJugador; total: number }) {
  const { ronda, carrera } = cierreDeRonda(vista.jugadores, vista.meta);
  return (
    <div className="cierre">
      <p className="estado-etiqueta">fin de la ronda {vista.ronda}</p>
      <p className="cierre-ronda">{ronda}</p>
      <p>{carrera}</p>
      <p className="suma">
        Tu total: <strong>{total}</strong> de {vista.meta}
        {total < vista.meta && ` · te faltan ${vista.meta - total}`}
      </p>
    </div>
  );
}

/** Que no se apague la pantalla en medio de la partida (solo con HTTPS). */
function useDespierto() {
  useEffect(() => {
    let traba: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        ?.request('screen')
        .then((t) => {
          if (vivo) traba = t;
          else void t.release();
        })
        .catch(() => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', pedir);
      void traba?.release().catch(() => {});
    };
  }, []);
}

/** Qué sigue: otra, a la sala, o me voy. */
function Despues({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const { voto } = vista.final!;
  const yaVote = voto.otraVez.includes(vista.yo.id);
  const nombres = (ids: string[]) =>
    ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?').join(', ');

  const salir = () => {
    mandar({ t: 'salir' });
    localStorage.removeItem('unamas.sesion');
    localStorage.removeItem('unamas.sala');
    // Un respiro para que el aviso salga antes de irse de la página.
    setTimeout(() => location.assign('/'), 200);
  };

  return (
    <div className="despues">
      {voto.otraVez.length > 0 && (
        <p className="voto">
          Quieren otra: {nombres(voto.otraVez)}
          {voto.faltan.length > 0 && <small>falta {nombres(voto.faltan)}</small>}
        </p>
      )}
      <button type="button" className="grande" disabled={yaVote} onClick={() => mandar({ t: 'revancha' })}>
        {yaVote ? 'esperando a los demás…' : '🔁 revancha'}
      </button>
      {yaVote && voto.sinEsperar && (
        <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
          arrancar sin esperar
        </button>
      )}
      <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
        volver a la sala
        <small>para cambiar jugadores o bots</small>
      </button>
      <button type="button" className="salir" onClick={salir}>
        salir del juego
      </button>
    </div>
  );
}

function Turno({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const quemado = yo.situacion === 'quemado';

  const golpe = yo.golpe;
  const autor = golpe && (golpe.de === yo.id ? 'vos' : (vista.jugadores.find((j) => j.id === golpe.de)?.nombre ?? '?'));

  let titulo: string;
  if (quemado) titulo = '🔥 Una de más: 0 puntos';
  else if (golpe?.tipo === 'hielo') titulo = `🧊 Congelado: guardás ${yo.puntos}`;
  else if (yo.situacion === 'plantado') titulo = `✋ Guardaste ${yo.puntos}`;
  else titulo = `Llevás ${yo.puntos}`;

  const suma = cuentaDe(yo.mano);
  const peligro = [...numeros(yo.mano)].sort((a, b) => a - b);
  const salvado = yo.mano.some((c) => c.tipo === 'trebol');
  const aviso = salvado
    ? '🍀 El trébol te salva de un repetido'
    : peligro.length === 0
      ? 'Todavía no te podés quemar'
      : `Si sale ${peligro.length > 1 ? `${peligro.slice(0, -1).join(', ')} o ${peligro.at(-1)}` : peligro[0]}, perdés la ronda`;

  const eligiendo = vista.fase === 'elegir' && yo.situacion === 'jugando';
  const pide = vista.yo.pide;
  const clase = (mia: boolean) => (pide === null ? '' : pide === mia ? 'elegido' : 'descartado');

  return (
    <>
      <div className={`estado ${quemado ? 'estado-mal' : yo.situacion === 'plantado' ? 'estado-bien' : ''}`}>
        <p className="estado-titulo">{titulo}</p>
        {golpe && (
          <p className="golpe">
            {golpe.tipo === 'hielo' ? `🧊 Te congeló ${autor}` : `🌪️ Remolino de ${autor}`}
          </p>
        )}
        {vista.fase === 'repartir' && !sinTele && <p>Mirá la tele.</p>}
        {vista.fase === 'apuntar' && <p>Alguien está eligiendo a quién tirarle…</p>}
      </div>
      <Mano cartas={yo.mano} quemado={quemado} />
      {!quemado && suma.includes(' ') && (
        <p className="suma">
          {suma} = <strong>{yo.puntos}</strong>
        </p>
      )}
      {vista.fase === 'resumen' && <Cierre vista={vista} total={yo.total} />}
      {sinTele && <Mesa vista={vista} />}
      {eligiendo && (
        <div className="decidir">
          <Segundos vista={vista} />
          <button type="button" className={`pedir ${clase(true)}`} onClick={() => mandar({ t: 'pedir', otra: true })}>
            🃏 ¡Una más!
            <small>{aviso}</small>
          </button>
          <button type="button" className={`plantar ${clase(false)}`} onClick={() => mandar({ t: 'pedir', otra: false })}>
            ✋ Me planto
            <small>
              Guardo {yo.puntos} y quedo en {yo.total + yo.puntos}
            </small>
          </button>
        </div>
      )}
    </>
  );
}

export function JuegoControl({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  useDespierto();

  // Que el teléfono avise cuando hay que decidir algo.
  const meToca =
    vista.yo.apuntar !== null ||
    (vista.fase === 'elegir' && vista.jugadores.find((j) => j.id === vista.yo.id)?.situacion === 'jugando');
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca]);

  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };
  const puntaje = (
    <span className="mi-oro">
      ⭐ {yo.total}
      <small>total, de {vista.meta}</small>
    </span>
  );

  if (vista.fase === 'final' && vista.final) {
    const f = vista.final;
    const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
    const ganadores = f.ranking.filter((p) => p.puesto === 1);
    const titulo =
      ganadores.length > 1
        ? `Empate: ${ganadores.map((p) => nombre(p.jugador)).join(' y ')}`
        : f.puesto === 1
          ? '¡Ganaste!'
          : `¡Ganó ${nombre(ganadores[0]!.jugador)} con ${ganadores[0]!.total}!`;
    return (
      <Marco ficha={ficha} derecha={puntaje}>
        <div className="estado">
          <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🃏'}</span>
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
      </Marco>
    );
  }

  return (
    <Marco ficha={ficha} derecha={puntaje} clase={sinTele ? 'sin-tele' : ''}>
      {meToca && <div key={`${vista.fase}-${vista.paso}`} className="destello" aria-hidden />}
      {vista.fase === 'intro' ? (
        <div className="estado">
          <span className="estado-icono">{ficha.emoji}</span>
          <p className="estado-titulo">Sos este</p>
          <ul className="reglas-celu">
            <li>
              🃏 Pedí cartas y sumá sus números: <strong>7 + 9 + 4 = 20</strong>
            </li>
            <li>
              🔥 Si te sale un número que ya tenés, esa ronda hacés <strong>0</strong>
            </li>
            <li>
              ✋ Plantate para guardar. Gana el primero en llegar a <strong>{vista.meta}</strong>
            </li>
          </ul>
          <p>
            {sinTele ? 'Ya van las cartas.' : 'Miren la tele: ya van las cartas.'} El <strong>?</strong> tiene todas las
            reglas.
          </p>
        </div>
      ) : vista.yo.apuntar ? (
        <Apuntar vista={vista} mandar={mandar} />
      ) : (
        <Turno vista={vista} mandar={mandar} sinTele={sinTele} />
      )}
    </Marco>
  );
}
