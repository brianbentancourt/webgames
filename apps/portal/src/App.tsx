/**
 * El menú. Una portada por juego y los dos botones para entrar.
 *
 * Se abre en la tele, así que vale lo mismo que para el tablero: se mira de reojo
 * desde tres metros. También se abre en un celular, así que las tarjetas son
 * botones grandes. Lo que no hace es explicar los juegos: eso lo hace el juego.
 *
 * La lista sale de `/api/juegos`, que es el mismo registro con el que el servidor
 * monta las rutas. No hay una segunda lista que se pueda desincronizar. La
 * portada la trae cada juego (`tv/public/portada.svg`).
 */

import { useEffect, useState } from 'react';

interface FichaJuego {
  id: string;
  nombre: string;
  resumen: string;
  jugadores: string;
  minutos: number;
  estado: 'jugable' | 'en_obra';
}

function Tarjeta({ juego }: { juego: FichaJuego }) {
  const [conImagen, setConImagen] = useState(true);
  const jugable = juego.estado === 'jugable';
  return (
    <li className="tarjeta" data-estado={juego.estado}>
      {/* Sin portada queda el hueco de color, para que la grilla no se desarme. */}
      <div className="tarjeta-portada">
        {conImagen && (
          <img src={`/${juego.id}/portada.svg`} alt="" onError={() => setConImagen(false)} />
        )}
      </div>
      <div className="tarjeta-cuerpo">
        <h2 className="tarjeta-nombre">{juego.nombre}</h2>
        <p className="tarjeta-datos">
          <span>👥 {juego.jugadores}</span>
          <span>⏱ {juego.minutos} min</span>
          {!jugable && <span>en obra</span>}
        </p>
        <p className="tarjeta-resumen">{juego.resumen}</p>
        {jugable && (
          <div className="acciones">
            <a className="boton boton-tele" href={`/${juego.id}/`}>
              <span aria-hidden>📺</span>
              En la tele
            </a>
            <a className="boton boton-celu" href={`/${juego.id}/control/`}>
              <span aria-hidden>📱</span>
              Unirme
            </a>
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Juegos que no son de este servidor: no usan la tele de tablero ni el celu, y cada
 * persona necesita su compu. Van aparte para que nadie los abra esperando un QR.
 */
const PARA_LA_COMPU = [
  {
    nombre: 'Vantage Strike',
    resumen: 'Tiros tácticos, cinco contra cinco. Cada uno en su compu, con teclado y mouse.',
    url: 'https://strike.brianbentancourt.com/',
  },
];

const PASOS = [
  'Abrí un juego en la tele',
  'Escaneen el código con el celu',
  'La tele es el tablero, el celu son tus cartas',
];

export function App() {
  const [juegos, setJuegos] = useState<FichaJuego[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/juegos')
      .then((r) => (r.ok ? (r.json() as Promise<FichaJuego[]>) : Promise.reject()))
      .then(setJuegos)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="pantalla">
      <header className="cabecera">
        <div>
          <h1 className="marca">Juegos</h1>
          <p className="bajada">para jugar en el living, todos en el mismo sillón</p>
        </div>
        <ol className="pasos">
          {PASOS.map((paso, i) => (
            <li key={paso}>
              <b>{i + 1}</b>
              {paso}
            </li>
          ))}
        </ol>
      </header>

      {error && <p className="aviso">No se pudo hablar con el servidor. Recargá en un rato.</p>}
      {juegos === null && !error && <p className="aviso">buscando juegos…</p>}
      {juegos?.length === 0 && <p className="aviso">Todavía no hay ninguno.</p>}

      <ul className="lista">
        {juegos?.map((juego) => (
          <Tarjeta key={juego.id} juego={juego} />
        ))}
      </ul>

      <section className="compu" aria-labelledby="compu-titulo">
        <h2 id="compu-titulo" className="compu-titulo">
          <span aria-hidden>🖥️</span> Para la compu
        </h2>
        {PARA_LA_COMPU.map((juego) => (
          <p key={juego.url} className="compu-juego">
            <b>{juego.nombre}</b>
            <span className="compu-resumen">{juego.resumen}</span>
            <a className="boton boton-compu" href={juego.url}>
              Abrir
            </a>
          </p>
        ))}
      </section>
    </main>
  );
}
