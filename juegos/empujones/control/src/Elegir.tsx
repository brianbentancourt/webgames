/** La jugada en el tablero: tocás adónde ir y, si querés, usás un objeto. Abajo dice qué pasa. */

import { useEffect, useState } from 'react';
import {
  LUGAR, OBJETOS, UNIONES, alcanza, camino, cara, claseDe, copaMasCerca, origenDe, pasosCon, pasosEntre,
  type MensajeEntrante, type ObjetoId, type VistaJugador,
} from '@empujones/core';

const punto = (i: number) => ({ x: 55 + LUGAR[i]!.x * 98, y: 62 + LUGAR[i]!.y * 112 });

function useSegundos(ms: number | null, paso: number): number {
  const [vence, setVence] = useState(() => performance.now() + (ms ?? 0));
  const [, tic] = useState(0);
  useEffect(() => {
    setVence(performance.now() + (ms ?? 0));
    const id = setInterval(() => tic((n) => n + 1), 250);
    return () => clearInterval(id);
    // Cada paso trae su reloj; lo que llega después es el mismo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);
  return Math.max(0, Math.ceil((vence - performance.now()) / 1000));
}

function Quien({ titulo, vista, elegido, elegir }: { titulo: string; vista: VistaJugador; elegido: number | null; elegir: (i: number) => void }) {
  return (
    <div className="a-quien">
      <p>{titulo}</p>
      <div>
        {vista.jugadores.filter((j) => j.asiento !== vista.yo.asiento).map((j) => (
          <button key={j.id} type="button" aria-pressed={elegido === j.asiento} onClick={() => elegir(j.asiento)}>
            {cara(j.aspecto).emoji} {j.nombre}
            <small>{j.puntos} 🏆</small>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Elegir({ vista, mandar }: { vista: VistaJugador; mandar: (m: MensajeEntrante) => void }) {
  const { asiento } = vista.yo;
  const yo = vista.jugadores[asiento]!;
  const { copas, bananas } = vista.tablero!;
  const [destino, setDestino] = useState<number | null>(null);
  // Con dos objetos iguales hay que saber cuál se tocó.
  const [cual, setCual] = useState<number | null>(null);
  // Si hay un solo rival no hay nada que elegir.
  const otros = vista.jugadores.filter((j) => j.asiento !== asiento);
  const unico = otros.length === 1 ? otros[0]!.asiento : null;
  const [a, setA] = useState<number | null>(unico);
  const [para, setPara] = useState<number | null>(unico);
  const s = useSegundos(vista.restanteMs, vista.paso);
  useEffect(() => {
    navigator.vibrate?.([60, 40, 60]);
  }, []);

  const objeto: ObjetoId | null = cual === null ? null : (yo.objetos[cual] ?? null);
  const pideA = objeto !== null && OBJETOS[objeto].aAlguien;
  const pasos = pasosCon(yo.pasos, objeto);
  const desde = origenDe(vista.jugadores.map((j) => j.pos), asiento, objeto, a);
  const llega = alcanza(desde, pasos);
  const va = destino !== null && llega.includes(destino) ? destino : null;
  const ruta = va === null ? [] : camino(desde, va, copas, bananas);
  const pideMaldad = va !== null && claseDe(va) === 'maldad';
  const puede = va !== null && (!pideA || a !== null) && (!pideMaldad || para !== null);

  if (yo.eligio) {
    const faltan = vista.jugadores.filter((j) => !j.eligio && !j.dormido);
    return (
      <div className="estado">
        <span className="estado-icono">👣</span>
        <p className="estado-titulo">¡Listo!</p>
        <p>{faltan.length === 0 ? 'A caminar.' : `Falta${faltan.length > 1 ? 'n' : ''} ${faltan.map((j) => j.nombre).join(', ')}`}</p>
      </div>
    );
  }

  const junta = ruta.filter((i) => copas.includes(i)).length;
  const pisa = objeto !== 'escudo' && ruta.some((i) => bananas.includes(i));
  let dice: string;
  if (va === null) dice = objeto === 'gancho' && a === null ? 'Elegí con quién cambiás de lugar' : `Tenés ${pasos} pasos: tocá adónde ir`;
  else {
    const partes = [];
    if (pisa) partes.push('🍌 Hay una banana en el camino: te frena');
    else {
      if (junta > 0) partes.push(junta > 1 ? `🏆 Agarrás ${junta} copas` : '🏆 Agarrás la copa');
      if (claseDe(va) === 'caja') partes.push(yo.objetos.length - (objeto === null ? 0 : 1) >= 2 ? '🎁 Ya llevás dos: no entra otro' : '🎁 Te llevás un objeto');
      if (pideMaldad) partes.push('😈 Mandás una maldad');
      if (junta === 0) partes.push(`${partes.length > 0 ? 'y quedás' : 'Quedás'} a ${pasosEntre(va, copaMasCerca(va, copas))} de la copa`);
    }
    dice = partes.join(' ');
  }

  const camina = [desde, ...ruta].map(punto);
  return (
    <div className="elegir">
      <svg className="mapa" viewBox="0 0 894 572" role="group" aria-label="El tablero">
        {UNIONES.map(([p, q]) => {
          const [m, n] = [punto(p), punto(q)];
          return <line key={`${p}-${q}`} x1={m.x} y1={m.y} x2={n.x} y2={n.y} stroke="rgba(255,246,224,.25)" strokeWidth="12" />;
        })}
        {ruta.length > 0 && <polyline points={camina.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#5fe07a" strokeWidth="16" strokeLinejoin="round" />}
        {LUGAR.map((_, i) => {
          const p = punto(i);
          const clase = claseDe(i);
          const prende = llega.includes(i);
          const gente = vista.jugadores.filter((j) => j.pos === i);
          const yoAca = i === yo.pos;
          return (
            <g key={i} data-casillero={i} opacity={prende || yoAca || copas.includes(i) ? 1 : 0.42} onClick={prende ? () => setDestino(i) : undefined} className={prende ? 'prende' : ''}>
              <rect x={p.x - 49} y={p.y - 56} width="98" height="112" fill="transparent" />
              <circle cx={p.x} cy={p.y} r="37" fill={clase === 'caja' ? '#e59b1c' : clase === 'maldad' ? '#8a45bd' : '#6b7394'} stroke={i === va ? '#5fe07a' : prende ? '#fff6e0' : 'none'} strokeWidth={i === va ? 12 : 6} />
              <text x={p.x} y={p.y + 14} fontSize="40" textAnchor="middle">
                {copas.includes(i) ? '🏆' : bananas.includes(i) ? '🍌' : clase === 'caja' ? '🎁' : clase === 'maldad' ? '😈' : ''}
              </text>
              {gente.filter((j) => j.asiento !== asiento).slice(0, 4).map((j, k) => (
                <g key={j.id}>
                  <circle cx={p.x - 30 + k * 21} cy={p.y - 34} r="18" fill={cara(j.aspecto).color} stroke="#14161f" strokeWidth="3" />
                  <text x={p.x - 30 + k * 21} y={p.y - 25} fontSize="24" textAnchor="middle">{cara(j.aspecto).emoji}</text>
                </g>
              ))}
              {yoAca && (
                <g className="yo-aca">
                  <circle cx={p.x} cy={p.y} r="33" fill={cara(yo.aspecto).color} stroke="#fff" strokeWidth="7" />
                  <text x={p.x} y={p.y + 14} fontSize="40" textAnchor="middle">{cara(yo.aspecto).emoji}</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="elegir-lado">
        <p className="elegir-dice" aria-live="polite">
          {dice}
          <b className={s <= 5 ? 'apuro' : ''}>{s}</b>
        </p>
        {yo.objetos.length > 0 ? (
          <div className="mochila">
            {yo.objetos.map((o, k) => (
              <button key={k} type="button" aria-pressed={cual === k} onClick={() => setCual(cual === k ? null : k)}>
                <span>{OBJETOS[o].emoji}</span>
                <strong>{OBJETOS[o].nombre}</strong>
                <small>{OBJETOS[o].que}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="mochila-vacia">Sin objetos. En los 🎁 hay.</p>
        )}
        {pideA && unico === null && <Quien titulo={`${OBJETOS[objeto].emoji} ¿A quién?`} vista={vista} elegido={a} elegir={setA} />}
        {pideMaldad && unico === null && <Quien titulo="😈 ¿Para quién es la maldad?" vista={vista} elegido={para} elegir={setPara} />}
        <button
          type="button"
          className="grande elegir-ir"
          disabled={!puede}
          onClick={() => mandar({ t: 'jugada', jugada: { destino: va!, objeto, a: pideA ? a : null, para: pideMaldad ? para : null } })}
        >
          {va === null ? 'elegí un casillero' : !puede ? 'elegí a quién' : '¡vamos!'}
        </button>
      </div>
    </div>
  );
}
