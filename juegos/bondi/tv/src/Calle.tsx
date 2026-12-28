/**
 * La calle: los cuatro bondis y la parada. Es lo mismo en la partida y en la muestra
 * de la sala; lo único que cambia es cuánto vale `--v`.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BONDIS,
  REGLAS,
  TIEMPOS,
  cartelDe,
  cortes,
  personaje,
  quejasDelBondi,
  sentadosEn,
  type Etapa,
  type VistaTV,
} from '@bondi/core';
import { Pasajero } from './Pasajero.js';
import { irse, llegar } from './vuelo.js';

/** En qué momento de la película va este paso. */
export function useEtapa(vista: VistaTV): Etapa {
  const [actual, setActual] = useState<{ paso: number; etapa: Etapa }>({ paso: -1, etapa: 'sienta' });
  useEffect(() => {
    const relojes = cortes(vista.movida).map((c) =>
      setTimeout(() => setActual({ paso: vista.paso, etapa: c.etapa }), c.en),
    );
    return () => relojes.forEach(clearTimeout);
    // Cada paso se cuenta una vez: la misma vista repetida no vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  return actual.paso === vista.paso ? actual.etapa : cortes(vista.movida)[0]!.etapa;
}

const chofer = (lio: boolean, sentados: number) => (lio ? '😡' : sentados === REGLAS.asientos ? '😬' : '🙂');

function Bondi({ vista, i, etapa }: { vista: VistaTV; i: number; etapa: Etapa }) {
  const b = BONDIS[i]!;
  const sentados = sentadosEn(vista, i, etapa);
  const quejas = quejasDelBondi(vista, sentados);
  const m = vista.fase === 'subir' && vista.movida?.bondi === i ? vista.movida : null;
  const lio = m !== null && m.motivo !== null && etapa !== 'sienta';
  const lleno = sentados.length === REGLAS.asientos;
  return (
    <li
      data-bondi={i}
      className={`bondi ${m ? 'toca' : ''} ${lio && etapa !== 'sube' ? 'lio' : ''} ${vista.elige !== null ? 'elegible' : ''}`}
      style={{ '--color': b.color, '--oscuro': b.oscuro, '--i': i } as React.CSSProperties}
    >
      <div className="carroceria">
        <span className="destino">
          <small>suben</small>
          {cartelDe(vista, i, etapa)}
        </span>
        <span className="ventanas">
          {Array.from({ length: REGLAS.asientos }, (_, k) => (
            <span key={k} className={`ventana ${k === sentados.length - 1 ? 'ultimo' : ''}`}>
              {sentados[k] !== undefined && <Pasajero key={sentados[k]} n={sentados[k]} vale={vista.vale} />}
            </span>
          ))}
        </span>
        <span className="puerta">{lio && <Pasajero n={m.carta} vale={vista.vale} />}</span>
        <span className="cabina">
          <span aria-hidden>{chofer(lio && etapa !== 'sube', sentados.length)}</span>
        </span>
        <i className="rueda" />
        <i className="rueda" />
      </div>
      <strong className={`globo ${quejas < 0 ? 'suerte' : quejas >= 7 * vista.vale ? 'pesado' : ''} ${lleno ? 'lleno' : ''}`}>
        <span aria-hidden>{quejas < 0 ? '🍀' : '😠'}</span>
        {quejas}
      </strong>
    </li>
  );
}

function Parada({ vista }: { vista: VistaTV }) {
  const afuera = vista.fase === 'mostrar' || vista.fase === 'subir' || vista.fase === 'bajar';
  const lugares = afuera ? vista.parada : vista.jugadores.map((j) => ({ asiento: j.asiento, carta: null }));
  return (
    <ul className={`parada ${afuera ? 'llena' : ''}`} style={{ '--n': lugares.length } as React.CSSProperties}>
      {lugares.map((l, i) => {
        const j = vista.jugadores[l.asiento]!;
        const p = personaje(l.asiento);
        const subio = afuera && i < vista.subidos;
        const toca = vista.fase === 'bajar' && i === vista.subidos;
        return (
          <li
            key={`${afuera ? 'carta' : 'gente'}-${l.asiento}`}
            data-lugar={l.asiento}
            className={`lugar ${subio ? 'subio' : ''} ${toca ? 'toca' : ''} ${j.conectado ? '' : 'ausente'}`}
            style={{ '--color': p.color, '--i': i } as React.CSSProperties}
          >
            <span className="lugar-carta">
              {l.carta !== null ? (
                !subio && <Pasajero n={l.carta} vale={vista.vale} />
              ) : (
                <span className={`tapada ${vista.fase === 'elegir' && j.eligio ? 'lista' : ''}`}>
                  {vista.fase !== 'elegir' ? '' : j.dormido ? '💤' : j.eligio ? '✓' : '…'}
                </span>
              )}
            </span>
            <span className="lugar-duenio">
              <span aria-hidden>{p.emoji}</span> {j.nombre}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Calle({ vista, etapa, children }: { vista: VistaTV; etapa: Etapa; children?: React.ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);

  // El cuadro ya quedó dibujado con cada uno en su lugar nuevo: acá se los hace viajar.
  useLayoutEffect(() => {
    const m = vista.movida;
    if (vista.fase !== 'subir' || m === null) return;
    const buscar = (s: string) => caja.current!.querySelector(s);
    const pasajero = buscar(`.bondis [data-carta="${m.carta}"]`);
    const lugar = buscar(`[data-lugar="${m.asiento}"] .lugar-carta`);
    const puerta = buscar(`[data-bondi="${m.bondi}"] .puerta`);
    if (etapa === 'sube' || m.motivo === null) {
      if (pasajero && lugar) llegar(pasajero, lugar.getBoundingClientRect(), 480);
    } else if (etapa === 'bajan') {
      const cuenta = (buscar(`[data-fila="${m.asiento}"] .fila-quejas`) ?? lugar)?.getBoundingClientRect();
      if (!cuenta) return;
      caja.current!.querySelectorAll(`[data-bondi="${m.bondi}"] .ventana .pasajero`).forEach((p, i) => irse(p, cuenta, i * 70));
    } else if (etapa === 'sienta' && pasajero && puerta) {
      llegar(pasajero, puerta.getBoundingClientRect(), 420);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso, etapa]);

  return (
    <div
      ref={caja}
      className={`calle ${vista.vale > 1 ? 'hora-pico' : ''} calle-${vista.fase}`}
      style={{ '--turno-muestra': `${TIEMPOS.mostrarCadaUno}ms` } as React.CSSProperties}
    >
      <div className="calzada">
        <ul className="bondis" key={vista.mano}>
          {BONDIS.map((_, i) => (vista.bondis[i] ? <Bondi key={i} vista={vista} i={i} etapa={etapa} /> : null))}
        </ul>
        {children}
      </div>
      <Parada vista={vista} />
    </div>
  );
}
