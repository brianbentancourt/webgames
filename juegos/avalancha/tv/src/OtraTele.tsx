/** Dos casas, cada una con su tele, en la misma sala: la segunda se une con el código de la primera. */

import { useState } from 'react';
import { ESPEJO_DE } from './conexion.js';

export function OtraTele() {
  const [abierto, setAbierto] = useState(false);
  const [codigo, setCodigo] = useState('');

  if (ESPEJO_DE) return <a href={location.pathname}>salir de esta sala</a>;
  if (!abierto) {
    return (
      <button type="button" className="otra-tele" onClick={() => setAbierto(true)}>
        jugar con otra casa
      </button>
    );
  }
  return (
    <form
      className="otra-tele-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (codigo.length === 4) location.search = `?ver=${codigo}`;
      }}
    >
      <label>
        código de la otra tele
        <input
          value={codigo}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder="····"
          onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
        />
      </label>
      <button type="submit" className="otra-tele" disabled={codigo.length !== 4}>
        unir
      </button>
      <button type="button" className="otra-tele" onClick={() => setAbierto(false)}>
        cancelar
      </button>
    </form>
  );
}

/** Esta pantalla mira la sala de otra tele, y esa tele se cortó. */
export function TeleCortada() {
  return (
    <main className="aviso-pantalla">
      <p className="aviso-titulo">Se cortó la otra tele</p>
      <p className="aviso-texto">La partida está en pausa. Sigue sola cuando vuelva.</p>
    </main>
  );
}

/** La primera tele se apagó o el código estaba mal. */
export function SalaPerdida() {
  return (
    <main className="aviso-pantalla">
      <p className="aviso-titulo">No encontramos la sala {ESPEJO_DE}</p>
      <p className="aviso-texto">Puede que se haya cerrado la otra tele, o que el código sea otro.</p>
      <a className="otra-tele" href={location.pathname}>
        volver a empezar
      </a>
    </main>
  );
}
