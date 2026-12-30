/**
 * La tele. Recibe estado y pinta (D4): no calcula reglas ni decide nada.
 *
 * Acá vive la sala: cómo sumarse, de qué se trata y quién llegó. La partida la
 * pinta `JuegoTV`.
 */

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { cara, repartir, type Aspecto } from '@asado/core';
import { ESPEJO_DE, useConexion } from './conexion.js';
import { OtraTele, SalaPerdida, TeleCortada } from './OtraTele.js';
import { Dibujo } from './Dibujo.js';
import { Macaco } from './VerMacaco.js';
import { JuegoTV, Pelicula } from './JuegoTV.js';
import { sonidos, useSonido } from './sonido.js';

interface JugadorEnSala {
  id: string;
  nombre: string;
  listo: boolean;
  aspecto?: Aspecto;
}

/**
 * Adónde mandar a los celulares. En producción el control cuelga del mismo
 * origen; en desarrollo lo sirve otro Vite, en el 5190 del mismo host.
 */
function urlControl(codigo: string | null): { completa: string; visible: string } {
  const base = import.meta.env.DEV
    ? `${location.protocol}//${location.hostname}:5190/`
    : `${location.origin}/asado/control/`;
  return {
    completa: codigo ? `${base}?sala=${codigo}` : base,
    visible: base.replace(/^https?:\/\//, '').replace(/\/$/, ''),
  };
}

function Sala({
  codigo,
  mudo,
  jugadores,
  cuentaRegresiva,
  quitar,
}: {
  codigo: string | null;
  mudo: boolean;
  jugadores: JugadorEnSala[];
  cuentaRegresiva: number | null;
  quitar: (id: string) => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const url = urlControl(codigo);

  useEffect(() => {
    if (!codigo) {
      setQr(null);
      return;
    }
    QRCode.toDataURL(url.completa, { margin: 1, width: 480, color: { dark: '#14161f', light: '#fff6e0' } })
      .then(setQr)
      .catch((err) => console.error('no se pudo generar el QR:', err));
  }, [codigo, url.completa]);

  const cuantos = useRef(jugadores.length);
  useEffect(() => {
    if (jugadores.length > cuantos.current) sonidos.entra();
    cuantos.current = jugadores.length;
  }, [jugadores.length]);
  useEffect(() => {
    if (cuentaRegresiva !== null) sonidos.cuenta();
  }, [cuentaRegresiva]);

  const aspectos = repartir(jugadores.map((j) => j.aspecto));
  const listos = jugadores.filter((j) => j.listo).length;
  const estado =
    jugadores.length === 0
      ? 'Escaneen el código con el celu'
      : listos < jugadores.length
        ? `${listos} de ${jugadores.length} listos`
        : 'Todos listos';

  return (
    <main className="sala">
      <header className="sala-cabecera">
        <h1>Todos al asado</h1>
        <p>Lleguen juntos a la parrilla antes de que se apague el fuego.</p>
        <div className="sala-botones">
          {/* Sin onClick: cualquier clic o tecla en la pantalla lo enciende. */}
          {mudo && (
            <button type="button" className="activar-sonido">
              🔇 Activar sonido
            </button>
          )}
          <OtraTele />
          <a href="/">← juegos</a>
        </div>
      </header>

      <div className="sala-cuerpo">
        <div className="sumate">
          {qr && <img src={qr} alt="QR para entrar a la sala" />}
          <p className="sumate-url">
            o entrá a <strong>{url.visible.replaceAll('/', '\u200B/')}</strong>
          </p>
          <p className="sumate-codigo">{codigo ?? '····'}</p>
        </div>

        <div className="sala-mesa">
          <ul className="sala-jugadores">
            {jugadores.map((j, i) => (
              <li key={j.id} style={{ '--color': cara(aspectos[i]!).color } as React.CSSProperties}>
                <Macaco aspecto={aspectos[i]!} className="sala-macaco" />
                <span className="sala-nombre">{j.nombre}</span>
                {j.listo && <span className="sala-check">✓</span>}
                {!ESPEJO_DE && (
                  <button onClick={() => quitar(j.id)} title={`Sacar a ${j.nombre}`}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="sala-estado">
            {estado}
          </p>
          <img className="muestra" src={`${import.meta.env.BASE_URL}portada.svg`} alt="" />
        </div>
      </div>

      <ol className="reglas">
        <li>
          <Dibujo de="pulgares" />
          <p>
            <strong>Un pulgar corre,</strong> el otro salta y tira empanadas
          </p>
        </li>
        <li>
          <Dibujo de="torre" />
          <p>
            <strong>Súbanse uno a otro</strong> para pasar las paredes
          </p>
        </li>
        <li>
          <Dibujo de="tanque" />
          <p>
            <strong>Frenar en el tanque guarda.</strong> Seguir de largo, vale más
          </p>
        </li>
      </ol>

      {cuentaRegresiva !== null && (
        <div className="cuenta" key={cuentaRegresiva}>
          {cuentaRegresiva}
        </div>
      )}
    </main>
  );
}

export function App() {
  const [codigo, setCodigo] = useState<string | null>(null);
  const [jugadores, setJugadores] = useState<JugadorEnSala[]>([]);
  const [cuentaRegresiva, setCuentaRegresiva] = useState<number | null>(null);
  const [jugando, setJugando] = useState(false);
  const cinta = useRef<Pelicula | null>(null);
  cinta.current ??= new Pelicula();
  const pelicula = cinta.current;

  const { estado, mandar, desactualizado, salaPerdida, teleCortada } = useConexion((msg) => {
    if (msg.t === 'sala') {
      setCodigo(msg.codigo);
      setJugadores(msg.jugadores);
      setCuentaRegresiva(msg.cuentaRegresiva ?? null);
      setJugando(false);
      pelicula.vaciar();
    }
    if (msg.t === 'tv') {
      // La película va por afuera de React: llega 60 veces por segundo.
      pelicula.llego(msg.vista);
      setJugando(true);
    }
  });

  const mudo = useSonido();

  // Recargarse solo ya se intentó una vez en `conexion.ts` y no alcanzó: acá el
  // problema no es el caché, así que se dice y no se reintenta en loop.
  if (desactualizado) {
    return (
      <main className="aviso-pantalla">
        <p className="aviso-titulo">El servidor se actualizó</p>
        <p className="aviso-texto">Recargá esta pantalla para seguir jugando.</p>
      </main>
    );
  }

  if (salaPerdida) return <SalaPerdida />;

  if (estado !== 'abierta') {
    return (
      <main className="aviso-pantalla">
        <p className="aviso-titulo brasa">Todos al asado</p>
        <p className="aviso-texto">{codigo ? 'Se cortó la conexión. Volviendo a la sala…' : 'buscando el servidor…'}</p>
      </main>
    );
  }

  if (teleCortada) return <TeleCortada />;

  if (jugando) return <JuegoTV pelicula={pelicula} />;

  return (
    <Sala
      codigo={codigo}
      mudo={mudo}
      jugadores={jugadores}
      cuentaRegresiva={cuentaRegresiva}
      quitar={(id) => mandar({ t: 'quitar_jugador', jugador: id })}
    />
  );
}
