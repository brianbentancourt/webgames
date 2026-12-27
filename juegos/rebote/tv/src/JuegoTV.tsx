/**
 * La partida en la tele. El canvas dibuja la pista sin pasar por React; esto es lo
 * de alrededor: el reloj, los puntos, quién le dio a quién y los carteles.
 */

import { useEffect, useRef, useState } from 'react';
import {
  NOMBRE_PODER,
  REGLAS,
  RONDAS,
  lista,
  personaje,
  type JugadorVista,
  type Suceso,
  type VistaConMesa,
} from '@rebote/core';
import { EN_EL_CELU } from './conexion.js';
import type { Cinta } from './cinta.js';
import { Dibujo } from './Dibujo.js';
import { Confeti, useContado } from './efectos.js';
import { Muestra, Pista } from './Pista.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

/** Desde acá el reloj se pone colorado y se oye. */
const APURO = 10;
/** El último tramo de "listos" es la cuenta: tres números. */
const CUENTA_S = 2.4;

interface Novedad {
  n: number;
  partes: { emoji: string; nombre: string; color: string }[];
  signo: string;
  cola: string;
}

function Reloj({ vista }: { vista: VistaConMesa }) {
  // Cada vista trae lo que falta: entre una y otra se cuenta acá.
  const vence = useRef(0);
  vence.current = performance.now() + (vista.restanteMs ?? 0);
  const quedan = () => Math.max(0, Math.ceil((vence.current - performance.now()) / 1000));
  const [segundos, setSegundos] = useState(quedan);
  const corre = vista.fase === 'jugando';
  useEffect(() => {
    if (!corre) return;
    const id = setInterval(() => setSegundos(quedan()), 100);
    return () => clearInterval(id);
  }, [corre]);
  const apuro = corre && segundos <= APURO;
  useEffect(() => {
    if (apuro && segundos > 0) sonidos.tic();
  }, [apuro, segundos]);
  const muestra = corre ? segundos : vista.fase === 'listos' ? REGLAS.segundosRonda : 0;
  return (
    <span className={`reloj ${apuro ? 'apuro' : ''}`} key={apuro ? segundos : 'quieto'}>
      {muestra}
    </span>
  );
}

function Ficha({ j, puntos }: { j: JugadorVista; puntos: number }) {
  const { emoji, color } = personaje(j.asiento);
  return (
    <li
      className={`tanque-ficha ${j.vivo ? '' : 'roto'} ${j.corona ? 'puntero' : ''}`}
      style={{ '--color': color } as React.CSSProperties}
    >
      <span className="ficha-cara">
        {emoji}
        {j.corona && <i>👑</i>}
      </span>
      <span className="ficha-nombre">
        {j.nombre}
        <small>
          {!j.conectado ? '📵 sin señal' : j.dormido ? '💤 duerme' : j.poder ? `${NOMBRE_PODER[j.poder].emoji} ${NOMBRE_PODER[j.poder].nombre}` : ''}
        </small>
      </span>
      <strong key={puntos}>{puntos}</strong>
    </li>
  );
}

function Intro() {
  return (
    <div className="velo">
      <h2 className="intro-titulo">Cómo se juega</h2>
      <div className="intro-cuerpo">
        <ol className="reglas reglas-intro">
          <li>
            <Dibujo de="pulgares" />
            <p>
              <strong>Pulgar izquierdo mueve,</strong> pulgar derecho tira. Miren la tele, no el celu.
            </p>
          </li>
          <li>
            <Dibujo de="rebote" />
            <p>
              <strong>Las balas rebotan dos veces.</strong> Cuando se ponen coloradas, también te pegan a vos.
            </p>
          </li>
          <li>
            <Dibujo de="puntos" />
            <p>
              <strong>{REGLAS.puntos.directo} punto por tanque,</strong> {REGLAS.puntos.rebote} si fue de rebote. Bajar al 👑 suma{' '}
              {REGLAS.puntos.corona} más.
            </p>
          </li>
          <li>
            <Dibujo de="cajas" />
            <p>
              <strong>Las cajas traen poderes.</strong> Y si te rompen, volvés enseguida.
            </p>
          </li>
        </ol>
        <Muestra />
      </div>
      <p className="intro-pie">
        {REGLAS.rondas} rondas de {REGLAS.segundosRonda} segundos. En la última, todo vale doble.
      </p>
    </div>
  );
}

function Largada({ vista }: { vista: VistaConMesa }) {
  const s = useRestante(vista.restanteMs, vista.paso) ?? 0;
  const numero = s > 0 && s <= CUENTA_S ? Math.ceil(s / (CUENTA_S / 3)) : null;
  useEffect(() => {
    if (numero !== null) sonidos.cuenta();
  }, [numero]);
  if (numero !== null) {
    return (
      <div className="largada" key={numero}>
        {numero}
      </div>
    );
  }
  if (s === 0) return null;
  return (
    <div className="titular">
      <small>
        Ronda {vista.ronda} de {vista.rondas} · {vista.mesa.nombreMapa}
      </small>
      <strong>{vista.titulo}</strong>
      <span>{vista.detalle}</span>
    </div>
  );
}

function Fila({ j, puesto }: { j: JugadorVista; puesto: number }) {
  const total = useContado(j.puntos);
  return (
    <li className={puesto === 1 ? 'primero' : ''} style={{ animationDelay: `${puesto * 90}ms` }}>
      <span>{puesto}º</span>
      <span>{personaje(j.asiento).emoji}</span>
      <span className="podio-nombre">{j.nombre}</span>
      <em>+{j.enRonda}</em>
      <strong>{total}</strong>
    </li>
  );
}

function Tabla({ vista }: { vista: VistaConMesa }) {
  const orden = [...vista.mesa.jugadores].sort((a, b) => b.puntos - a.puntos);
  const sigue = RONDAS[vista.ronda];
  return (
    <div className="velo">
      <h2 className="intro-titulo">Así van</h2>
      <ol className="podio">
        {orden.map((j) => (
          <Fila key={j.id} j={j} puesto={orden.findIndex((o) => o.puntos === j.puntos) + 1} />
        ))}
      </ol>
      {sigue && (
        <p className="tabla-sigue">
          Ahora viene <strong>{sigue.titulo}</strong> {sigue.detalle}
        </p>
      )}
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
          : `Quieren otra: ${lista(f.voto.otraVez.map(nombre))}${
              f.voto.faltan.length > 0 ? ` · ${f.voto.faltan.length === 1 ? 'falta 1' : `faltan ${f.voto.faltan.length}`}` : ''
            }`}
      </p>
    </div>
  );
}

const SONIDO: Partial<Record<Suceso['t'], () => void>> = {
  tiro: sonidos.tiro,
  pica: sonidos.pica,
  choque: sonidos.pica,
  ladrillo: sonidos.ladrillo,
  barril: sonidos.barril,
  escudo: sonidos.escudo,
  caja: sonidos.caja,
  vuelve: sonidos.vuelve,
  roto: sonidos.roto,
};

export function JuegoTV({ vista, cinta, codigo }: { vista: VistaConMesa; cinta: Cinta; codigo: string | null }) {
  const { fase, paso, mesa } = vista;
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [grito, setGrito] = useState<{ n: number; texto: string } | null>(null);
  const cuantas = useRef(0);

  // Los sonidos van con lo que se ve, no con lo que llega.
  const alPasar = (s: Suceso) => {
    SONIDO[s.t]?.();
    if (s.t !== 'roto') return;
    const quien = (asiento: number) => ({ ...personaje(asiento), nombre: mesa.jugadores[asiento]?.nombre ?? '' });
    const solo = s.quien === s.de;
    const n = ++cuantas.current;
    setNovedades((antes) =>
      [
        {
          n,
          partes: solo ? [quien(s.quien)] : [quien(s.de), quien(s.quien)],
          signo: s.como === 'rebote' ? '🎱' : s.como === 'barril' ? '🔥' : '💥',
          cola: solo ? '🤦 en contra' : '',
        },
        ...antes,
      ].slice(0, 3),
    );
    if (solo) sonidos.papelon();
    else if (s.corona) sonidos.corona();
    if (s.racha >= REGLAS.racha) {
      sonidos.racha();
      setGrito({ n, texto: `🔥 ${quien(s.de).nombre} lleva ${s.racha} al hilo` });
    }
  };

  useEffect(() => {
    if (fase === 'listos') {
      setNovedades([]);
      setGrito(null);
    }
    if (fase === 'jugando') sonidos.ya();
    if (fase === 'tabla') sonidos.campana();
    if (fase === 'final') sonidos.triunfo();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  useEffect(() => {
    if (grito === null) return;
    const id = setTimeout(() => setGrito(null), 2200);
    return () => clearTimeout(id);
  }, [grito]);

  const ultima = vista.ronda >= vista.rondas;
  return (
    <main className={`juego ${ultima ? 'doble' : ''} ${EN_EL_CELU ? 'en-el-celu' : ''}`}>
      <header className="barra">
        <p className="barra-ronda">
          <strong>{vista.titulo}</strong>
          <small>
            ronda {vista.ronda} de {vista.rondas}
            {codigo && ` · sala ${codigo}`}
          </small>
        </p>
        <Reloj vista={vista} />
        <ul className="novedades">
          {novedades.map((v) => (
            <li key={v.n}>
              {v.partes.map((p, i) => (
                <span key={p.emoji}>
                  {i > 0 && <b>{v.signo}</b>}
                  {p.emoji} <em style={{ color: p.color }}>{p.nombre}</em>
                </span>
              ))}
              {v.cola && ` ${v.cola}`}
            </li>
          ))}
        </ul>
      </header>

      <div className="arena">
        <Pista cinta={cinta} alPasar={alPasar} presentar={() => fase === 'listos'} />
        {grito && (
          <p className="grito" key={grito.n}>
            {grito.texto}
          </p>
        )}
        {fase === 'listos' && <Largada vista={vista} />}
        {fase === 'jugando' && (
          <div className="largada ya" key={paso}>
            ¡Fuego!
          </div>
        )}
        {fase === 'tabla' && ultima && <div className="largada fin">¡Tiempo!</div>}
      </div>

      <ul className="marcador" style={{ '--n': mesa.jugadores.length } as React.CSSProperties}>
        {mesa.jugadores.map((j) => (
          <Ficha key={j.id} j={j} puntos={j.puntos} />
        ))}
      </ul>

      {fase === 'intro' && <Intro />}
      {fase === 'tabla' && !ultima && <Tabla vista={vista} />}
      {fase === 'final' && vista.final && <Final vista={vista} />}
    </main>
  );
}
