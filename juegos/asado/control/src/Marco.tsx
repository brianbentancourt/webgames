import { TIEMPOS } from '@asado/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Todos al asado</span>}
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
            <strong>Izquierdo:</strong> corre para el lado que apretás. Sin levantarlo, volvé un poco y te das vuelta.
          </li>
          <li>
            <strong>Derecho:</strong> salta. En la burbuja, sopla para subir.
          </li>
          <li>
            <strong>Arriba a la derecha:</strong> tira una empanada de las que llevás. Se apunta sola.
          </li>
        </ul>
        <h3>Llegar todos</h3>
        <ul className="modal-lista-ayuda">
          <li>Tienen {TIEMPOS.fuego} segundos hasta que se apague el fuego.</li>
          <li>Para las paredes altas, súbanse uno a la cabeza del otro. El que llega arriba tira la soga.</li>
          <li>El que se cae vuelve en una burbuja: tóquenla y sigue jugando. Si caen todos, el fuego pierde {TIEMPOS.multa} segundos.</li>
          <li>El vapor sale a ratos: pasá cuando para. Donde aparece una sombra cae una maceta.</li>
          <li>La reja se abre mientras alguien pisa el botón.</li>
        </ul>
        <h3>Las empanadas</h3>
        <ul className="modal-lista-ayuda">
          <li>Quedate quieto en un tanque de agua y se guardan para todos.</li>
          <li>Si seguís de largo, lo que llevás vale más. Pero si te caés, lo perdés.</li>
          <li>Tirarlas espanta palomas, revienta burbujas de lejos y, si no hay nada de eso, se la pasás a un compañero. Cada tiro gasta una.</li>
          <li>Cuantas más guarden entre todos, más estrellas.</li>
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
