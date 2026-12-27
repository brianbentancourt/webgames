/**
 * Renderer tonto (D4). Recibe estado y pinta. No calcula reglas, no decide cuándo
 * animar: las animaciones se disparan por cambio de `paso`.
 *
 * Acá vive la sala: cómo sumarse, cómo se juega, quién llegó y qué tablero se
 * vota. La partida la pinta `JuegoTV`.
 *
 * La sala es lo primero que ve una mesa que nunca jugó, desde el sillón. Tiene
 * que contestar tres preguntas sin que nadie lea en voz alta: cómo entro, de qué
 * se trata y cuándo arranca.
 */

import { useEffect, useLayoutEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { VistaTV } from '@carpinchos/core';
import { LIMITES, TODOS, personaje } from '@carpinchos/core';
import { ESPEJO_DE, useConexion } from './conexion.js';
import { OtraTele, SalaPerdida, TeleCortada } from './OtraTele.js';
import { JuegoTV } from './JuegoTV.js';
import { Carpincho } from './Carpincho.js';
import { Charco, Torre } from './Pista.js';
import { useSonido } from './sonido.js';

interface JugadorEnSala {
  id: string;
  nombre: string;
  listo: boolean;
}

/**
 * Adónde mandar a los celulares. En producción el control cuelga del mismo
 * origen; en desarrollo lo sirve otro Vite, en el 5174 del mismo host.
 */
function urlControl(codigo: string | null): { completa: string; visible: string } {
  const base = import.meta.env.DEV
    ? `${location.protocol}//${location.hostname}:5184/`
    : `${location.origin}/carpinchos/control/`;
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
  cuentaRegresiva,
  quitar,
}: {
  codigo: string | null;
  mudo: boolean;
  jugadores: JugadorEnSala[];
  bots: boolean;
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
    QRCode.toDataURL(url.completa, { margin: 1, width: 480, color: { dark: '#1a140e', light: '#fff6e0' } })
      .then(setQr)
      .catch((err) => console.error('no se pudo generar el QR:', err));
  }, [codigo, url.completa]);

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
        <h1>Gran Premio Carpincho</h1>
        <p>Cinco carpinchos, una meta y todas tus monedas.</p>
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
              <li key={j.id} style={{ '--color': personaje(i).color } as React.CSSProperties}>
                <span className="sala-emoji">{personaje(i).emoji}</span>
                <span className="sala-nombre">{j.nombre}</span>
                <span className="sala-check">{j.listo ? '✓' : '…'}</span>
                {!ESPEJO_DE && (
                  <button onClick={() => quitar(j.id)} title={`Sacar a ${j.nombre}`}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="sala-estado">{estado}</p>
          {cuantosBots > 0 && (
            <p className="sala-bots">
              + {cuantosBots} bot{cuantosBots === 1 ? '' : 's'} para completar la mesa
            </p>
          )}
        </div>
      </div>

      <div className="paddock" aria-hidden>
        {TODOS.map((c) => (
          <Carpincho key={c} quien={c} />
        ))}
      </div>

      <ol className="reglas">
        <li>
          <Torre />
          <p>
            <strong>Se trepan:</strong> el de abajo carga a todos
          </p>
        </li>
        <li>
          <span>🪙</span>
          <p>
            <strong>Apostá en el celu</strong> quién termina cada vuelta adelante
          </p>
        </li>
        <li>
          <span className="regla-charco">
            <Charco tipo="barro" />
          </span>
          <p>
            <strong>Tirá barro o pasto</strong> para torcer la carrera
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
  const { estado, ultimo, mandar, desactualizado, salaPerdida, teleCortada } = useConexion();
  const [codigo, setCodigo] = useState<string | null>(null);
  const [jugadores, setJugadores] = useState<JugadorEnSala[]>([]);
  const [cuentaRegresiva, setCuentaRegresiva] = useState<number | null>(null);
  const [vistaJuego, setVistaJuego] = useState<VistaTV | null>(null);
  const [bots, setBots] = useState(true);

  const mudo = useSonido();

  // Antes de pintar: al volver de un corte no tiene que asomar la sala de espera.
  useLayoutEffect(() => {
    if (ultimo === null) {
      setVistaJuego(null);
      return;
    }
    if (ultimo.t === 'sala') {
      setCodigo(ultimo.codigo);
      setJugadores(ultimo.jugadores);
      setCuentaRegresiva(ultimo.cuentaRegresiva ?? null);
      setBots(ultimo.bots);
      setVistaJuego(null);
    }
    if (ultimo.t === 'tv') setVistaJuego(ultimo.vista);
  }, [ultimo]);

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
        <p className="aviso-titulo brasa">Gran Premio Carpincho</p>
        <p className="aviso-texto">{codigo ? 'Se cortó la conexión. Volviendo a la sala…' : 'buscando el servidor…'}</p>
      </main>
    );
  }

  if (teleCortada) return <TeleCortada />;

  if (vistaJuego) return <JuegoTV vista={vistaJuego} codigo={codigo} />;

  return (
    <Sala
      codigo={codigo}
      mudo={mudo}
      jugadores={jugadores}
      bots={bots}
      cuentaRegresiva={cuentaRegresiva}
      quitar={(id) => mandar({ t: 'quitar_jugador', jugador: id })}
    />
  );
}
