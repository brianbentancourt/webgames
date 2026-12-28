import { REGLAS } from '@bondi/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Se llenó el bondi</span>}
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
          <h3>Un turno</h3>
          <ul className="modal-lista-ayuda">
            <li>Todos mandan un pasajero a la vez, en secreto. Suben de menor a mayor.</li>
            <li>
              Cada uno se sienta <strong>detrás del número más cercano que sea más bajo.</strong> El cartel del bondi dice qué números suben ahora.
            </li>
            <li>
              En cada bondi entran {REGLAS.asientos}. <strong>El sexto se come las quejas de todos</strong>, ellos se bajan y queda solo.
            </li>
            <li>Si tu número es más bajo que todos, elegís un bondi, lo vaciás y te llevás sus quejas.</li>
          </ul>
          <h3>Las quejas</h3>
          <ul className="modal-lista-ayuda">
            <li>Cada pasajero trae {REGLAS.quejas.comun}.</li>
            <li>
              🎒 Los que terminan en 5 traen {REGLAS.quejas.mochila}, y 📢 los que terminan en 0 traen {REGLAS.quejas.parlante}.
            </li>
            <li>
              🍀 <strong>Los capicúas (11, 22, 33…) traen suerte:</strong> descuentan {-REGLAS.quejas.capicua}.
            </li>
          </ul>
          <h3>Quién gana</h3>
          <ul className="modal-lista-ayuda">
            <li>
              Son {REGLAS.vale.length} viajes de {REGLAS.cartas} pasajeros. El segundo es en hora pico: cada queja vale doble.
            </li>
            <li>Gana quien junta menos quejas.</li>
          </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
