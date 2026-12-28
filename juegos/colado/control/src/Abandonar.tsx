/** Irse: al terminar, o a mitad de partida con una confirmación. */

import { useState } from 'react';
import type { MensajeEntrante } from '@colado/core';

export function irse(mandar: (m: MensajeEntrante) => void): void {
  mandar({ t: 'salir' });
  localStorage.removeItem('colado.sesion');
  localStorage.removeItem('colado.sala');
  // Un respiro para que el aviso salga antes de irse de la página.
  setTimeout(() => location.assign('/'), 200);
}

export function Abandonar({ mandar, alcanzan }: { mandar: (m: MensajeEntrante) => void; alcanzan: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [yendo, setYendo] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <>
      <button type="button" className="boton-ayuda" onClick={() => setAbierto(true)} aria-label="Abandonar la partida">
        🚪
      </button>
      {abierto && (
        <div className="modal-overlay" onClick={cerrar}>
          <div className="modal-contenido" role="dialog" aria-label="Abandonar la partida" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-titulo">¿Abandonar la partida?</h2>
            <p>
              {alcanzan ? 'Los demás siguen sin vos.' : 'Quedan menos de 3: la partida se termina para todos.'} A esta partida ya no podés
              volver.
            </p>
            <button type="button" onClick={cerrar}>
              seguir jugando
            </button>
            <button
              type="button"
              className="abandonar"
              disabled={yendo}
              onClick={() => {
                setYendo(true);
                irse(mandar);
              }}
            >
              abandonar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
