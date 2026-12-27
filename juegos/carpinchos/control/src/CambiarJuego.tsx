/** Pasar a otro juego con la misma gente: la tele y los celus van juntos, sin escanear de nuevo. */

import { useEffect, useState } from 'react';
import type { MensajeEntrante } from '@carpinchos/core';

interface Opcion {
  id: string;
  nombre: string;
  jugadores: string;
  minutos: number;
  /** Entran todos los que están conectados. */
  entran: boolean;
}

export function CambiarJuego({ mandar, discreto = false }: { mandar: (m: MensajeEntrante) => void; discreto?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  // En desarrollo cada juego lo sirve otro Vite, en otro puerto: no hay adónde pasar.
  if (import.meta.env.DEV) return null;
  return (
    <>
      <button type="button" className={discreto ? 'salir' : 'grande secundario'} onClick={() => setAbierto(true)}>
        {discreto ? 'cambiar de juego' : '🎲 otro juego'}
        {!discreto && <small>van todos juntos, sin escanear</small>}
      </button>
      {abierto && <Lista mandar={mandar} cerrar={() => setAbierto(false)} />}
    </>
  );
}

function Lista({ mandar, cerrar }: { mandar: (m: MensajeEntrante) => void; cerrar: () => void }) {
  const [juegos, setJuegos] = useState<Opcion[] | null>(null);
  const [error, setError] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);

  useEffect(() => {
    const sala = new URLSearchParams(location.search).get('sala') ?? '';
    fetch(`/api/juegos?sala=${sala}`)
      .then((r) => (r.ok ? (r.json() as Promise<Opcion[]>) : Promise.reject()))
      .then((todos) => setJuegos(todos.filter((o) => o.id !== 'carpinchos')))
      .catch(() => setError(true));
  }, []);

  // Si nadie se movió es que la sala cambió mientras se elegía: se puede volver a tocar.
  useEffect(() => {
    if (elegido === null) return;
    const reloj = setTimeout(() => setElegido(null), 4000);
    return () => clearTimeout(reloj);
  }, [elegido]);

  return (
    <div className="modal-overlay" onClick={cerrar}>
      <div className="modal-contenido" role="dialog" aria-label="Elegir otro juego" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-titulo">¿A qué jugamos?</h2>
        {error && <p>No se pudo traer la lista. Probá de nuevo.</p>}
        {juegos === null && !error && <p>buscando juegos…</p>}
        <ul className="otros-juegos">
          {juegos?.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                className="otro-juego"
                disabled={!o.entran || elegido !== null}
                onClick={() => {
                  setElegido(o.id);
                  mandar({ t: 'cambiar_juego', juego: o.id });
                }}
              >
                <img src={`/${o.id}/portada.svg`} alt="" />
                <span>
                  {o.nombre}
                  <small>{elegido === o.id ? 'vamos…' : o.entran ? `${o.jugadores} · ${o.minutos} min` : `son muchos: es para ${o.jugadores}`}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={cerrar}>
          cancelar
        </button>
      </div>
    </div>
  );
}
