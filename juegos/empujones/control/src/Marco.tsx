import { MALDADES, MINIJUEGOS, OBJETOS, PASOS, PUNTOS, TABLERO } from '@empujones/core';
import { useState, type ReactNode } from 'react';

/**
 * Lo que se repite en todas las pantallas del celular: arriba, quién sos (con
 * el color de tu silueta en la tele) y la ayuda; abajo, el contenido.
 *
 * La ayuda vive en la cabecera y no flotando: flotando tapaba la primera línea
 * de cada pantalla.
 */

export interface DatosFicha {
  color: string;
  emoji: string;
  nombre: string;
}

export function Ficha({ color, emoji, nombre }: DatosFicha) {
  return (
    <span className="ficha">
      <span className="ficha-cara" style={{ background: color }} aria-hidden>
        {emoji}
      </span>
      <span className="ficha-nombre">{nombre}</span>
    </span>
  );
}

export function Marco({
  ficha,
  derecha,
  children,
  clase = '',
}: {
  ficha?: DatosFicha | undefined;
  derecha?: ReactNode;
  children: ReactNode;
  clase?: string;
}) {
  const [ayuda, setAyuda] = useState(false);
  return (
    <div className={`marco ${clase}`}>
      <header className="cabecera">
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">A los empujones</span>}
        <span className="cabecera-derecha">
          {derecha}
          <button className="boton-ayuda" onClick={() => setAyuda(true)} aria-label="Cómo se juega">
            ?
          </button>
        </span>
      </header>
      <main className="contenido">{children}</main>
      {ayuda && <Ayuda cerrar={() => setAyuda(false)} />}
    </div>
  );
}

function Ayuda({ cerrar }: { cerrar: () => void }) {
  return (
    <div className="modal-overlay" onClick={cerrar}>
      <div className="modal-contenido" role="dialog" aria-label="Cómo se juega" onClick={(e) => e.stopPropagation()}>
        <div className="modal-texto">
        <h2 className="modal-titulo">Cómo se juega</h2>
        <h3>Los pulgares</h3>
        <ul className="modal-lista-ayuda">
          <li>
            <strong>Izquierdo:</strong> apoyalo donde quieras y arrastrá.
          </li>
          <li>
            <strong>Derecho:</strong> tocá para empujar hacia donde vas. Tarda un segundo en recargarse.
          </li>
          <li>Si casi le apuntás a alguien, el empujón se acomoda solo. Si le errás, seguís de largo.</li>
        </ul>
        <h3>Los minijuegos</h3>
        <ul className="modal-lista-ayuda">
          {Object.values(MINIJUEGOS).map((m) => (
            <li key={m.nombre}>
              {m.emoji} <strong>{m.nombre}:</strong> {m.linea}
            </li>
          ))}
          <li>Si perdés, volvés como paloma 🐦: el botón deja caer algo que hace patinar.</li>
        </ul>
        <h3>El tablero</h3>
        <ul className="modal-lista-ayuda">
          <li>Son {TABLERO.rondas} rondas: un minijuego y una caminata. Gana quien junta más copas 🏆.</li>
          <li>Según cómo te fue, caminás {PASOS.join(', ')} pasos. Si pasás por una copa, es tuya. En la última valen doble.</li>
          <li>Si terminás en 🎁 te llevás un objeto. En 😈, le mandás una maldad a alguien.</li>
          <li>Si empatan arriba, lo definen en un sumo.</li>
        </ul>
        <h3>Los objetos</h3>
        <ul className="modal-lista-ayuda">
          {Object.values(OBJETOS).map((o) => (
            <li key={o.nombre}>
              {o.emoji} <strong>{o.nombre}:</strong> {o.que}.
            </li>
          ))}
        </ul>
        <h3>La partida corta</h3>
        <ul className="modal-lista-ayuda">
          <li>Tres minijuegos, sin tablero. Puntos por puesto: {PUNTOS.join(', ')}. El último vale doble.</li>
          <li>Entre uno y otro, el que va último le elige una maldad al que va primero.</li>
        </ul>
        <h3>Las maldades</h3>
        <ul className="modal-lista-ayuda">
          {Object.values(MALDADES).map((m) => (
            <li key={m.nombre}>
              {m.emoji} {m.nombre}: {m.que}.
            </li>
          ))}
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
