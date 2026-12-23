import { REGLAS } from '@carpinchos/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Gran Premio Carpincho</span>}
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
        <h3>La carrera</h3>
        <ul className="modal-lista-ayuda">
          <li>En cada vuelta los cinco corren una vez, en cualquier orden: avanzan de 1 a {REGLAS.carasDado}.</li>
          <li>
            <strong>Si cae sobre otro, se le sube.</strong> Cuando el de abajo corre, se lleva a los de arriba.
          </li>
          <li>En la misma casilla va ganando el que está más arriba.</li>
          <li>La carrera termina apenas uno cruza la meta.</li>
        </ul>
        <h3>Tus monedas</h3>
        <ul className="modal-lista-ayuda">
          <li>
            Tenés <strong>{REGLAS.fichas} fichas por vuelta</strong>, una por dado como mucho. Las que no uses se pierden.
          </li>
          <li>Cada ficha cobra lo que decía cuando la pusiste, si ese carpincho termina la vuelta adelante.</li>
          <li>Si ya nadie puede alcanzar al que va adelante, no se apuesta más en esa vuelta.</li>
          <li>El favorito paga poco y el que viene atrás, mucho.</li>
          <li>
            Tu hinchada: {REGLAS.favoritoPrimero} monedas si gana la carrera, {REGLAS.favoritoSegundo} si sale segundo.
          </li>
        </ul>
        <h3>Trampas</h3>
        <ul className="modal-lista-ayuda">
          <li>Una por vuelta, en una casilla vacía.</li>
          <li>🟤 Barro: el que cae ahí atrasa una y queda abajo de todos.</li>
          <li>🌿 Pasto: el que cae ahí adelanta una.</li>
          <li>Cada vez que la pisan cobrás {REGLAS.peaje}.</li>
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
