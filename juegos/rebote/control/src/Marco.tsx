import { NOMBRE_PODER, REGLAS } from '@rebote/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Rebote</span>}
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
            <strong>Izquierdo:</strong> apoyalo donde quieras y arrastrá. Despacito, gira sin moverse.
          </li>
          <li>
            <strong>Derecho:</strong> tocá para tirar, o dejá apretado.
          </li>
          <li>Si casi le apuntás a alguien, el tiro se acomoda solo.</li>
        </ul>
        <h3>Las balas</h3>
        <ul className="modal-lista-ayuda">
          <li>Rebotan {REGLAS.bala.rebotes} veces. Después de rebotar se ponen coloradas y también te pegan a vos.</li>
          <li>Dos balas que se chocan se anulan.</li>
          <li>Los ladrillos se rompen. Los barriles explotan.</li>
        </ul>
        <h3>Los puntos</h3>
        <ul className="modal-lista-ayuda">
          <li>
            Romper un tanque: <strong>{REGLAS.puntos.directo}</strong>. De rebote o con un barril: <strong>{REGLAS.puntos.rebote}</strong>.
          </li>
          <li>Si era el que va primero 👑: {REGLAS.puntos.corona} más.</li>
          <li>Si te pega una tuya: {REGLAS.puntos.solo}.</li>
          <li>Son {REGLAS.rondas} rondas de {REGLAS.segundosRonda} segundos. En la última, todo vale doble.</li>
        </ul>
        <h3>Las cajas</h3>
        <ul className="modal-lista-ayuda">
          {Object.entries(NOMBRE_PODER).map(([id, p]) => (
            <li key={id}>
              {p.emoji} {p.nombre}: {p.que}.
            </li>
          ))}
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
