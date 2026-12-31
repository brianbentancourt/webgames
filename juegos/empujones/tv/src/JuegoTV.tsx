/**
 * La partida en la tele. El canvas dibuja el minijuego sin pasar por React; esto es lo de
 * alrededor: el reloj, los puntos y los carteles.
 */

import { useEffect, useRef, useState } from 'react';
import { MALDADES, MINIJUEGOS, cara, lista, porPuntos, type JugadorVista, type MinijuegoId, type Suceso, type VistaConMesa } from '@empujones/core';
import { Macaco } from '../../../asado/tv/src/VerMacaco.js';
import { EN_EL_CELU } from './conexion.js';
import type { Cinta } from './cinta.js';
import { Confeti, useContado } from './efectos.js';
import { Pista } from './Pista.js';
import { TableroTV } from './TableroTV.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

/** Desde acá el reloj se pone colorado y se oye. */
const APURO = 10;

function Reloj({ vista }: { vista: VistaConMesa }) {
  // Cada vista trae lo que falta: entre una y otra se cuenta acá.
  const vence = useRef(0);
  vence.current = performance.now() + (vista.restanteMs ?? 0);
  const quedan = () => Math.max(0, Math.ceil((vence.current - performance.now()) / 1000));
  const [segundos, setSegundos] = useState(quedan);
  // La papa no dice cuánto falta: ese es el chiste.
  const corre = vista.fase === 'jugando' && vista.minijuego !== 'papa';
  useEffect(() => {
    if (!corre) return;
    setSegundos(quedan());
    const id = setInterval(() => setSegundos(quedan()), 100);
    return () => clearInterval(id);
  }, [corre]);
  const apuro = corre && segundos <= APURO;
  useEffect(() => {
    if (apuro && segundos > 0) sonidos.tic();
  }, [apuro, segundos]);
  return (
    <span className={`reloj ${apuro ? 'apuro' : ''}`} key={apuro ? segundos : 'quieto'}>
      {corre ? segundos : MINIJUEGOS[vista.minijuego].emoji}
    </span>
  );
}

/** El tic-tac de la papa, cada vez más rápido. */
function useMecha(cinta: Cinta, corre: boolean) {
  useEffect(() => {
    if (!corre) return;
    let id: ReturnType<typeof setTimeout>;
    const latir = () => {
      if (cinta.mecha > 0) sonidos.mecha(cinta.mecha / 100);
      id = setTimeout(latir, cinta.mecha > 0 ? 620 - cinta.mecha * 5 : 150);
    };
    latir();
    return () => clearTimeout(id);
  }, [cinta, corre]);
}

const JUNTA: Partial<Record<MinijuegoId, string>> = { manotazo: '🌭', pelotazo: '🥎', bondi: '🚌', carpincho: '⏱️' };

function Ficha({ j, vista }: { j: JugadorVista; vista: VistaConMesa }) {
  const { emoji, color } = cara(j.aspecto);
  // Con mucha gente solo entra el dibujito.
  const [dibujo, nota] = !j.conectado
    ? ['📵', 'sin señal']
    : j.dormido
      ? ['💤', 'duerme']
      : j.maldad
        ? [MALDADES[j.maldad].emoji, MALDADES[j.maldad].nombre]
        : j.en === 'paloma'
          ? ['🐦', 'de paloma']
          : porPuntos(vista.minijuego)
            ? [`${JUNTA[vista.minijuego] ?? ''} ${j.guardados}`, '']
            : ['', ''];
  const conTablero = vista.modo === 'tablero';
  return (
    <li className={`tanque-ficha ${j.en === 'pista' ? '' : 'roto'}`} style={{ '--color': color } as React.CSSProperties}>
      <span className="ficha-cara">{emoji}</span>
      <span className="ficha-nombre">{j.nombre}</span>
      <small className="ficha-nota">
        {dibujo} <span>{nota}</span>
      </small>
      <strong key={j.puntos}>
        {j.puntos}
        {conTablero && <i>🏆</i>}
      </strong>
    </li>
  );
}

/** En la práctica los puntos no importan: ahí abajo se explica. */
function Practica({ vista }: { vista: VistaConMesa }) {
  const m = MINIJUEGOS[vista.minijuego];
  const s = Math.ceil((vista.restanteMs ?? 0) / 1000);
  return (
    <div className="practica" key={vista.paso}>
      <span className="practica-emoji">{m.emoji}</span>
      <p>
        <strong>{m.linea}</strong>
        <small>
          {vista.ronda === 1 ? '🕹️ Un pulgar mueve, el otro empuja 👊' : m.gana}
        </small>
      </p>
      <span className="practica-cuenta">
        Prueben
        <b>{s}</b>
      </span>
    </div>
  );
}

function Listos({ vista }: { vista: VistaConMesa }) {
  const s = useRestante(vista.restanteMs, vista.paso) ?? 0;
  const numero = s > 0 ? Math.min(3, Math.ceil(s / 0.8)) : null;
  useEffect(() => {
    if (numero !== null) sonidos.cuenta();
  }, [numero]);
  return numero === null ? null : (
    <div className="largada" key={numero}>
      {numero}
    </div>
  );
}

function Fin({ vista }: { vista: VistaConMesa }) {
  const ganaron = vista.mesa.jugadores.filter((j) => j.puesto === 1);
  return (
    <div className="titular">
      <small>{MINIJUEGOS[vista.minijuego].nombre}</small>
      <strong>{ganaron.length === 1 ? `¡Ganó ${ganaron[0]!.nombre}!` : 'Empate'}</strong>
      {ganaron.length > 1 && <span>{ganaron.length > 3 ? `entre ${ganaron.length}` : lista(ganaron.map((j) => j.nombre))}</span>}
    </div>
  );
}

function Fila({ j, puesto }: { j: JugadorVista; puesto: number }) {
  const total = useContado(j.puntos);
  return (
    <li className={puesto === 1 ? 'primero' : ''} style={{ animationDelay: `${puesto * 90}ms` }}>
      <span>{puesto}º</span>
      <Macaco aspecto={j.aspecto} className="podio-macaco" />
      <span className="podio-nombre">{j.nombre}</span>
      <em>+{j.enRonda}</em>
      <strong>{total}</strong>
    </li>
  );
}

function Tabla({ vista }: { vista: VistaConMesa }) {
  const orden = [...vista.mesa.jugadores].sort((a, b) => b.puntos - a.puntos);
  const falta = vista.rondas - vista.ronda;
  return (
    <div className="velo">
      <h2 className="intro-titulo">{falta === 0 ? 'Así quedaron' : 'Así van'}</h2>
      <ol className="podio">
        {orden.map((j) => (
          <Fila key={j.id} j={j} puesto={orden.findIndex((o) => o.puntos === j.puntos) + 1} />
        ))}
      </ol>
      {vista.sigue && (
        <p className="tabla-sigue">
          Ahora viene{' '}
          <strong>
            {MINIJUEGOS[vista.sigue].emoji} {MINIJUEGOS[vista.sigue].nombre}
          </strong>{' '}
          {falta === 1 && 'Es el último: ¡vale doble!'}
        </p>
      )}
    </div>
  );
}

/** Con tablero, lo que importa de cómo salió son los pasos. */
function Pasos({ vista }: { vista: VistaConMesa }) {
  const orden = [...vista.mesa.jugadores].sort((a, b) => a.puesto - b.puesto);
  return (
    <div className="velo">
      <h2 className="intro-titulo">Al tablero</h2>
      <ol className="podio">
        {orden.map((j) => (
          <li key={j.id} className={j.puesto === 1 ? 'primero' : ''} style={{ animationDelay: `${j.puesto * 90}ms` }}>
            <span>{j.puesto}º</span>
            <Macaco aspecto={j.aspecto} className="podio-macaco" />
            <span className="podio-nombre">{j.nombre}</span>
            {j.enRonda > 0 && <em>+🎁</em>}
            <strong className="podio-pasos">{j.pasos} 👣</strong>
          </li>
        ))}
      </ol>
      <p className="tabla-sigue">Cuanto mejor te fue, más pasos. Y un objeto para quien peor salió 🎁</p>
    </div>
  );
}

function Desempate({ vista }: { vista: VistaConMesa }) {
  const van = vista.desempate!.map((i) => vista.mesa.jugadores[i]!);
  return (
    <div className="velo">
      <h2 className="final-titulo">¡Empate!</h2>
      <div className="desempate">
        {van.map((j) => (
          <div key={j.id}>
            <Macaco aspecto={j.aspecto} className={van.length > 5 ? 'desempate-chico' : 'maldad-macaco'} />
            <strong>{j.nombre}</strong>
          </div>
        ))}
      </div>
      <p className="tabla-sigue">Lo definen en la terraza: el último en pie gana la partida.</p>
    </div>
  );
}

function Maldecir({ vista }: { vista: VistaConMesa }) {
  const m = vista.maldad!;
  const { jugadores } = vista.mesa;
  const [de, para] = [jugadores[m.de]!, jugadores[m.para]!];
  const s = Math.ceil(useRestante(vista.restanteMs, vista.paso) ?? 0);
  return (
    <div className="velo maldecir">
      <h2 className="intro-titulo">{m.elegida === null ? 'Hora de la maldad' : `${MALDADES[m.elegida].emoji} ¡${MALDADES[m.elegida].nombre}!`}</h2>
      <div className="maldad-duelo">
        <div>
          <Macaco aspecto={de.aspecto} className="maldad-macaco" />
          <strong>{de.nombre}</strong>
          <small>último lugar</small>
        </div>
        <span className="maldad-flecha">➜</span>
        <div className={`maldad-para ${m.elegida ?? ''}`}>
          <Macaco aspecto={para.aspecto} className="maldad-macaco" />
          <strong>{para.nombre}</strong>
          <small>primer lugar</small>
        </div>
      </div>
      <ul className="maldades">
        {m.opciones.map((o) => (
          <li key={o} className={m.elegida === null ? '' : m.elegida === o ? 'elegida' : 'no'}>
            <span>{MALDADES[o].emoji}</span>
            <strong>{MALDADES[o].nombre}</strong>
            <small>{MALDADES[o].que}</small>
          </li>
        ))}
      </ul>
      <p className="intro-pie">
        {m.elegida === null ? `${de.nombre} elige qué le toca a ${para.nombre}… ${s}` : `${para.nombre} ${MALDADES[m.elegida].que}.`}
      </p>
    </div>
  );
}

function Final({ vista }: { vista: VistaConMesa }) {
  const f = vista.final!;
  const { jugadores } = vista.mesa;
  const nombre = (id: string) => jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const ganadores = f.ranking.filter((p) => p.puesto === 1).map((p) => nombre(p.jugador));
  return (
    <div className="velo">
      {/* Cuando el ganador ya entró: es el último del podio. */}
      <Confeti desdeMs={(f.ranking.length - 1) * 400 + 200} />
      <h2 className="final-titulo">{ganadores.length === 1 ? `¡Ganó ${ganadores[0]}!` : `Empate: ${lista(ganadores)}`}</h2>
      <ol className="podio">
        {f.ranking.map((p, i) => {
          const j = jugadores.find((x) => x.id === p.jugador)!;
          return (
            <li key={p.jugador} className={p.puesto === 1 ? 'primero' : ''} style={{ animationDelay: `${(f.ranking.length - 1 - i) * 400}ms` }}>
              <span>{p.puesto}º</span>
              <Macaco aspecto={j.aspecto} className="podio-macaco" />
              <span className="podio-nombre">{j.nombre}</span>
              <strong>
                {p.total}
                {vista.modo === 'tablero' && ' 🏆'}
              </strong>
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
          : `Quieren otra: ${lista(f.voto.otraVez.map(nombre))}${
              f.voto.faltan.length > 0 ? ` · ${f.voto.faltan.length === 1 ? 'falta 1' : `faltan ${f.voto.faltan.length}`}` : ''
            }`}
      </p>
    </div>
  );
}

const SONIDO: Partial<Record<Suceso['t'], () => void>> = {
  arranca: sonidos.arranca,
  golpe: sonidos.golpe,
  cayo: sonidos.cayo,
  explota: sonidos.explota,
  derrumbe: sonidos.derrumbe,
  aviso_borde: sonidos.alarma,
  papa: sonidos.papa,
  papas: sonidos.papas,
  agarra: sonidos.agarra,
  guarda: sonidos.guarda,
  solto: sonidos.solto,
  charco: sonidos.charco,
  resbala: sonidos.resbala,
  dorado: sonidos.dorado,
  vuelve: sonidos.vuelve,
  tira: sonidos.tira,
  pica: sonidos.pica,
  rompe: sonidos.solto,
  pelotazo: sonidos.golpe,
  bondi: sonidos.bocina,
  arranco: sonidos.arranco,
  viaja: sonidos.guarda,
  carpincho: sonidos.papa,
  escapa: sonidos.solto,
};

export function JuegoTV({ vista, cinta, codigo }: { vista: VistaConMesa; cinta: Cinta; codigo: string | null }) {
  const { fase, paso, mesa } = vista;
  const [grito, setGrito] = useState<{ n: number; texto: string } | null>(null);
  const cuantos = useRef(0);
  useMecha(cinta, fase === 'jugando' && vista.minijuego === 'papa');

  // Los sonidos van con lo que se ve, no con lo que llega.
  const alPasar = (s: Suceso) => {
    SONIDO[s.t]?.();
    const nombre = (i: number) => mesa.jugadores[i]?.nombre ?? '';
    const texto =
      s.t === 'cayo'
        ? s.de === null
          ? `🤦 ${nombre(s.quien)} se cayó sin ayuda`
          : `🕳️ ${nombre(s.de)} tiró a ${nombre(s.quien)}`
        : s.t === 'explota'
          ? `💥 ${nombre(s.quien)}`
          : s.t === 'carpincho'
            ? `🦫 ${nombre(s.quien)} lo agarró`
            : s.t === 'golpe' && s.pegame
              ? `📌 ${nombre(s.de)} cobró el cartel`
            : null;
    if (texto !== null) setGrito({ n: ++cuantos.current, texto });
  };

  useEffect(() => {
    if (fase === 'practica') sonidos.campana();
    if (fase === 'jugando') sonidos.ya();
    if (fase === 'fin') sonidos.gano();
    if (fase === 'maldad') (vista.maldad?.elegida === null ? sonidos.maldad : sonidos.papelon)();
    if (fase === 'final') sonidos.triunfo();
    if (fase === 'elegir') sonidos.campana();
    if (fase === 'desempate') sonidos.maldad();
    if (fase !== 'jugando' && fase !== 'fin') setGrito(null);
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  useEffect(() => {
    if (grito === null) return;
    const id = setTimeout(() => setGrito(null), 2000);
    return () => clearTimeout(id);
  }, [grito]);

  const clases = `juego ${vista.doble ? 'doble' : ''} ${EN_EL_CELU ? 'en-el-celu' : ''}`;
  if ((fase === 'elegir' || fase === 'camino') && vista.tablero !== null) {
    return (
      <main className={clases}>
        <TableroTV vista={vista} codigo={codigo} />
      </main>
    );
  }
  const corta = vista.modo === 'corta';
  return (
    <main className={clases}>
      <header className="barra">
        <p className="barra-ronda">
          <strong>{vista.desempate !== null ? 'Desempate' : MINIJUEGOS[vista.minijuego].nombre}</strong>
          <small>
            {vista.ronda} de {vista.rondas}
            {vista.doble && (corta ? ' · ¡vale doble!' : ' · después, copas x2')}
            {codigo && ` · sala ${codigo}`}
          </small>
        </p>
        <Reloj vista={vista} />
        <p className="barra-grito">{grito && <span key={grito.n}>{grito.texto}</span>}</p>
      </header>

      <div className="arena">
        <Pista cinta={cinta} alPasar={alPasar} />
        {fase === 'listos' && <Listos vista={vista} />}
        {fase === 'jugando' && (
          <div className="largada ya" key={paso}>
            ¡Ya!
          </div>
        )}
        {fase === 'fin' && <Fin vista={vista} />}
      </div>

      {fase === 'practica' ? (
        <Practica vista={vista} />
      ) : (
        <ul className="marcador" style={{ '--n': mesa.jugadores.length } as React.CSSProperties}>
          {mesa.jugadores.map((j) => (
            <Ficha key={j.id} j={j} vista={vista} />
          ))}
        </ul>
      )}

      {fase === 'tabla' && (corta ? <Tabla vista={vista} /> : <Pasos vista={vista} />)}
      {fase === 'desempate' && <Desempate vista={vista} />}
      {fase === 'maldad' && vista.maldad && <Maldecir vista={vista} />}
      {fase === 'final' && vista.final && <Final vista={vista} />}
    </main>
  );
}
