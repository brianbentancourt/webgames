/**
 * La partida. Arriba, qué está pasando; al medio, los bondis y las quejas de cada
 * uno; abajo, la parada. Sube uno por vez, y los líos se miran enteros.
 */

import { useEffect } from 'react';
import {
  REGLAS,
  TIEMPOS,
  frase,
  lista,
  personaje,
  quejasEn,
  type Etapa,
  type JugadorId,
  type JugadorVista,
  type VistaTV,
} from '@bondi/core';
import { Calle, useEtapa } from './Calle.js';
import { Confeti, useContado } from './efectos.js';
import { Escena, useLeccion, type Regla } from './Muestra.js';
import { Pasajero } from './Pasajero.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

const nombreDe = (vista: VistaTV, id: JugadorId) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';

/** Cada cosa suena cuando se la ve. */
function useSonidos(vista: VistaTV, etapa: Etapa): void {
  useEffect(() => {
    const m = vista.movida;
    if (vista.fase === 'mano') sonidos.llegan();
    if (vista.fase === 'mostrar') {
      vista.parada.forEach((_, i) => sonidos.aparece(0.1 + (i * TIEMPOS.mostrarCadaUno) / 1000, i));
    }
    if (vista.fase === 'bajar') sonidos.duda();
    if (vista.fase === 'final') sonidos.final();
    if (vista.fase !== 'subir' || m === null) return;
    if (m.motivo === null) {
      const sentados = vista.bondis[m.bondi]!.length;
      sonidos.tarjeta(0.4, sentados);
      if (sentados === REGLAS.asientos) sonidos.lleno(0.5);
    } else if (etapa === 'sube') sonidos.rechazada(0.4);
    else if (etapa === 'lio') sonidos.lio();
    else if (etapa === 'bajan') m.bajan.forEach((_, i) => sonidos.baja(i * 0.07, i));
    else if (m.quejas < 0) sonidos.capicua();
    else sonidos.golpe();
    // Cada momento suena una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso, etapa]);
}

function Fila({ vista, j, lugar, etapa }: { vista: VistaTV; j: JugadorVista; lugar: number; etapa: Etapa }) {
  const p = personaje(j.asiento);
  const quejas = useContado(quejasEn(vista, j, etapa));
  // Con media mesa empatada arriba, la corona no dice nada.
  const menos = vista.jugadores.map((x) => quejasEn(vista, x, etapa)).sort((a, b) => a - b);
  const primero = quejasEn(vista, j, etapa) === menos[0] && menos[0] !== menos[2];
  const m = vista.fase === 'subir' && vista.movida?.asiento === j.asiento && vista.movida.motivo !== null ? vista.movida : null;
  return (
    <li
      data-fila={j.asiento}
      className={`fila ${m ? 'fila-lio' : ''} ${j.conectado ? '' : 'ausente'}`}
      style={{ '--color': p.color, '--lugar': lugar } as React.CSSProperties}
    >
      <span className="fila-cara">{p.emoji}</span>
      <span className="fila-nombre">
        {primero && '👑 '}
        {j.nombre}
      </span>
      <strong className="fila-quejas">{quejas}</strong>
      {m && etapa === 'sienta' && m.quejas !== 0 && (
        <span key={vista.paso} className={`fila-suma ${m.quejas < 0 ? 'suerte' : ''}`} aria-hidden>
          {m.quejas > 0 ? '+' : ''}
          {m.quejas}
        </span>
      )}
    </li>
  );
}

function Quejas({ vista, etapa }: { vista: VistaTV; etapa: Etapa }) {
  const orden = [...vista.jugadores].sort((a, b) => quejasEn(vista, a, etapa) - quejasEn(vista, b, etapa) || a.asiento - b.asiento);
  return (
    <section className="quejas" style={{ '--n': vista.jugadores.length } as React.CSSProperties}>
      <h2>
        😠 Quejas <small>menos es mejor</small>
      </h2>
      <ol>
        {vista.jugadores.map((j) => (
          <Fila key={j.id} vista={vista} j={j} lugar={orden.indexOf(j)} etapa={etapa} />
        ))}
      </ol>
    </section>
  );
}

function Intro() {
  const { vista, regla } = useLeccion();
  const clase = (r: Regla) => (r === regla ? 'ahora' : r < regla ? 'vista' : '');
  return (
    <div className="velo">
      <h2 className="intro-titulo">Cómo se juega</h2>
      <div className="intro-cuerpo">
        <ol className="reglas reglas-intro">
          <li className={clase(0)}>
            <span>🤳</span>
            <p>
              <strong>Todos mandan un pasajero a la vez,</strong> desde el celu y en secreto.
            </p>
          </li>
          <li className={clase(1)}>
            <span className="regla-fila">
              <Pasajero n={7} />
              <Pasajero n={9} />
            </span>
            <p>
              <strong>El cartel dice qué números suben.</strong> El 9 va detrás del 7.
            </p>
          </li>
          <li className={clase(2)}>
            <span>😡</span>
            <p>
              <strong>Entran cinco.</strong> El sexto se come las quejas de todos, y ellos se bajan.
            </p>
          </li>
          <li className={clase(3)}>
            <span className="regla-fila">
              <Pasajero n={3} />
            </span>
            <p>
              <strong>¿Más bajo que todos?</strong> Vaciás un bondi, el que quieras, y te comés sus quejas.
            </p>
          </li>
        </ol>
        <div className="muestra">{vista && <Escena vista={vista} />}</div>
      </div>
      <p className="intro-pie">
        <strong>Gana quien junta menos quejas.</strong> Los capicúas 🍀 (11, 22, 33…) descuentan.
      </p>
    </div>
  );
}

function Tabla({ vista }: { vista: VistaTV }) {
  const orden = [...vista.jugadores].sort((a, b) => a.quejas - b.quejas);
  const tope = Math.max(1, ...orden.map((j) => j.quejas));
  return (
    <div className="velo">
      <h2 className="intro-titulo">Así van</h2>
      <ol className="tabla">
        {orden.map((j, i) => (
          <li key={j.id} style={{ '--color': personaje(j.asiento).color, animationDelay: `${(orden.length - 1 - i) * 180}ms` } as React.CSSProperties}>
            <span>{orden.findIndex((o) => o.quejas === j.quejas) + 1}º</span>
            <span>{personaje(j.asiento).emoji}</span>
            <span className="podio-nombre">{j.nombre}</span>
            <i className="tabla-barra" style={{ '--largo': Math.max(0, j.quejas) / tope } as React.CSSProperties} />
            <strong>{j.quejas}</strong>
          </li>
        ))}
      </ol>
      <p className="ahora-viene">
        Ahora viene la <strong>hora pico</strong>: cada queja vale doble.
      </p>
    </div>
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
      <p className="intro-pie">Quien menos quejas juntó.</p>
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
  const eligen = (vista.fase === 'elegir' && vista.turno < vista.turnos) || vista.fase === 'bajar';
  const conReloj = eligen && vista.jugadores.some((j) => !j.bot && (vista.fase === 'elegir' || j.asiento === vista.elige));
  const etapa = useEtapa(vista);
  const { titulo, texto } = frase(vista, etapa);
  useSonidos(vista, etapa);

  useEffect(() => {
    if (conReloj && entero !== null && entero <= 4 && entero > 0) sonidos.tic();
  }, [conReloj, entero]);

  return (
    <div className={`juego ${vista.vale > 1 ? 'de-noche' : ''}`}>
      <header className="barra">
        <p className="barra-donde">
          <strong>{vista.vale > 1 ? 'Hora pico ×2' : 'Primer viaje'}</strong>
          turno {vista.turno} de {vista.turnos}
          {codigo && ` · sala ${codigo}`}
        </p>
        <div className="cartel" key={titulo}>
          <p className="cartel-titulo" style={{ '--largo': titulo.length } as React.CSSProperties}>
            {titulo}
          </p>
          <p className="cartel-texto" style={{ '--largo': texto.length } as React.CSSProperties}>
            {texto}
          </p>
        </div>
        <span className={`reloj ${conReloj ? '' : 'reloj-quieto'} ${entero !== null && entero <= 4 ? 'reloj-urgente' : ''}`}>
          {conReloj ? entero : ''}
        </span>
      </header>
      <Calle vista={vista} etapa={etapa}>
        <Quejas vista={vista} etapa={etapa} />
      </Calle>
      {vista.fase === 'intro' && <Intro />}
      {vista.fase === 'tabla' && vista.mano < vista.manos && <Tabla vista={vista} />}
      {vista.fase === 'final' && vista.final && <Final vista={vista} />}
    </div>
  );
}
