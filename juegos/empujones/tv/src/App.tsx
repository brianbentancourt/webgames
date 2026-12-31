/**
 * La tele. Recibe estado y pinta (D4): no calcula reglas ni decide nada.
 *
 * Acá vive la sala: cómo sumarse, de qué se trata y quién llegó. La partida la
 * pinta `JuegoTV`.
 */

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { LIMITES, cara, repartir, type Aspecto, type VistaConMesa } from '@empujones/core';
import { Macaco } from '../../../asado/tv/src/VerMacaco.js';
import { Cinta } from './cinta.js';
import { ESPEJO_DE, useConexion } from './conexion.js';
import { OtraTele, SalaPerdida, TeleCortada } from './OtraTele.js';
import { Dibujo } from './Dibujo.js';
import { JuegoTV } from './JuegoTV.js';
import { Muestra } from './Pista.js';
import { useSonido } from './sonido.js';

interface JugadorEnSala {
  id: string;
  nombre: string;
  listo: boolean;
  aspecto?: Aspecto;
}

/**
 * Adónde mandar a los celulares. En producción el control cuelga del mismo
 * origen; en desarrollo lo sirve otro Vite, en el 5192 del mismo host.
 */
function urlControl(codigo: string | null): { completa: string; visible: string } {
  const base = import.meta.env.DEV
    ? `${location.protocol}//${location.hostname}:5192/`
    : `${location.origin}/empujones/control/`;
  return {
    completa: codigo ? `${base}?sala=${codigo}` : base,
    visible: base.replace(/^https?:\/\//, '').replace(/\/$/, ''),
  };
}

function Sala({
  codigo,
  mudo,
  jugadores,
  bots,
  corta,
  cuentaRegresiva,
  quitar,
}: {
  codigo: string | null;
  mudo: boolean;
  jugadores: JugadorEnSala[];
  bots: boolean;
  corta: boolean;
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

  const aspectos = repartir(jugadores.map((j) => j.aspecto));
  const listos = jugadores.filter((j) => j.listo).length;
  const cuantosBots = bots ? Math.max(0, LIMITES.mesaConBots - jugadores.length) : Math.max(0, 2 - jugadores.length);
  const estado =
    jugadores.length === 0
      ? 'Escaneen el código con el celu'
      : listos < jugadores.length
        ? `${listos} de ${jugadores.length} listos`
        : 'Todos listos';

  return (
    <main className="sala">
      <header className="sala-cabecera">
        <h1>A los empujones</h1>
        <p>Minijuegos de un botón y un tablero para molestarse.</p>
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
            {cuantosBots > 0 && (
              <small>
                {' '}
                + {cuantosBots} bot{cuantosBots === 1 ? '' : 's'} para completar
              </small>
            )}
            <small> · {corta ? 'partida corta, unos 3 minutos' : 'con tablero, unos 8 minutos'}</small>
          </p>
          <Muestra />
        </div>
      </div>

      <ol className="reglas">
        <li>
          <Dibujo de="pulgares" />
          <p>
            <strong>Un pulgar mueve,</strong> el otro empuja
          </p>
        </li>
        <li>
          <Dibujo de="empujon" />
          <p>
            <strong>Un botón, siempre igual:</strong> empujar. Cambia cómo se gana
          </p>
        </li>
        <li>
          <Dibujo de="maldad" />
          <p>
            {corta ? (
              <>
                <strong>El último elige una maldad</strong> para el que va primero
              </>
            ) : (
              <>
                <strong>En el tablero, a buscar copas</strong> 🏆 y a usar objetos contra los demás
              </>
            )}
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
  const [vista, setVista] = useState<VistaConMesa | null>(null);
  const [bots, setBots] = useState(true);
  const [corta, setCorta] = useState(false);
  const cinta = useRef<Cinta | null>(null);
  cinta.current ??= new Cinta();
  const pelicula = cinta.current;

  const { estado, mandar, desactualizado, salaPerdida, teleCortada } = useConexion((msg) => {
    if (msg.t === 'sala') {
      setCodigo(msg.codigo);
      setJugadores(msg.jugadores);
      setCuentaRegresiva(msg.cuentaRegresiva ?? null);
      setBots(msg.bots);
      setCorta(msg.modo === 'corta');
      setVista(null);
      pelicula.vaciar();
    }
    if (msg.t === 'tv') {
      pelicula.llego(msg.vista, performance.now());
      // React se entera solo cuando cambió algo más que los que se mueven.
      if (msg.vista.mesa !== null) setVista(msg.vista);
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
        <p className="aviso-titulo brasa">A los empujones</p>
        <p className="aviso-texto">{codigo ? 'Se cortó la conexión. Volviendo a la sala…' : 'buscando el servidor…'}</p>
      </main>
    );
  }

  if (teleCortada) return <TeleCortada />;

  if (vista) return <JuegoTV vista={vista} cinta={pelicula} codigo={codigo} />;

  return (
    <Sala
      codigo={codigo}
      mudo={mudo}
      jugadores={jugadores}
      bots={bots}
      corta={corta}
      cuentaRegresiva={cuentaRegresiva}
      quitar={(id) => mandar({ t: 'quitar_jugador', jugador: id })}
    />
  );
}
