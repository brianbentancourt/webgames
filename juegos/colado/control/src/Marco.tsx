import { REGLAS } from '@colado/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">El Colado</span>}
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
        <h3>La ronda</h3>
        <ul className="modal-lista-ayuda">
          <li>Todos reciben la misma palabra, menos el colado, que solo sabe la categoría.</li>
          <li>Por turnos, cada uno agrega <strong>un solo trazo</strong> al dibujo.</li>
          <li>Después se habla y se vota quién es el colado. Con empate, zafa.</li>
          <li>Si lo agarran, todavía puede adivinar la palabra entre {REGLAS.opciones}.</li>
        </ul>
        <h3>Los puntos</h3>
        <ul className="modal-lista-ayuda">
          <li>El colado zafa: suma {REGLAS.puntos.zafa}.</li>
          <li>Lo agarran y adivina: {REGLAS.puntos.adivina} para él, {REGLAS.puntos.votoConAdivinanza} para quien lo votó.</li>
          <li>Lo agarran y no adivina: {REGLAS.puntos.votoSinAdivinanza} para quien lo votó, {REGLAS.puntos.restoSinAdivinanza} para el resto.</li>
          <li>Son {REGLAS.rondas} rondas.</li>
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
