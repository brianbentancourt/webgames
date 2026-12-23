import { REGLAS } from '@avalancha/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Avalancha</span>}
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
        <ul className="modal-lista-ayuda">
          <li>Deslizá: todo se corre para ese lado y dos bolas iguales se juntan.</li>
          <li>Armar una bola 5 o más le tira una avalancha al rival. Tocá una esquina de su tablero: caen ahí.</li>
          <li>Si te viene una, una bola 4 frena una roca y una 5 o más la devuelve entera.</li>
          <li>Una roca no se junta: se rompe armando una bola pegada a ella.</li>
          <li>
            Gana la ronda quien arme la bola {REGLAS.meta}, o cuando el otro se traba.
          </li>
          <li>Si se acaba el tiempo, gana la bola más grande.</li>
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
