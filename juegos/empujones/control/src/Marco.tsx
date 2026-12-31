import { MALDADES, MINIJUEGOS, PUNTOS } from '@empujones/core';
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
        <h3>Los puntos</h3>
        <ul className="modal-lista-ayuda">
          <li>Por puesto: {PUNTOS.join(', ')}. El último minijuego vale doble.</li>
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
