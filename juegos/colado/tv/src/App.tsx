/**
 * Renderer tonto (D4): recibe estado y pinta. Acá vive la sala; la partida la
 * pinta `JuegoTV`.
 */

import { LIMITES, personaje, type VistaTV } from '@colado/core';
import QRCode from 'qrcode';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ESPEJO_DE, useConexion } from './conexion.js';
import { OtraTele, SalaPerdida, TeleCortada } from './OtraTele.js';
import { JuegoTV } from './JuegoTV.js';
import { useSonido } from './sonido.js';

interface JugadorEnSala {
  id: string;
  nombre: string;
  listo: boolean;
}

/** Adónde mandar a los celulares. En desarrollo el control lo sirve otro Vite. */
function urlControl(codigo: string | null): { completa: string; visible: string } {
  const base = import.meta.env.DEV
    ? `${location.protocol}//${location.hostname}:5178/`
    : `${location.origin}/colado/control/`;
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
    QRCode.toDataURL(url.completa, { margin: 1, width: 480, color: { dark: '#1a140e', light: '#fff6e0' } })
      .then(setQr)
      .catch((err) => console.error('no se pudo generar el QR:', err));
  }, [codigo, url.completa]);

  const faltan = LIMITES.jugadoresMin - jugadores.length;
  const listos = jugadores.filter((j) => j.listo).length;
  const estado =
    jugadores.length === 0
      ? 'Escaneen el código con el celu'
      : faltan > 0
        ? `${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} para empezar`
        : listos < jugadores.length
          ? `${listos} de ${jugadores.length} listos`
          : 'Todos listos';

  return (
    <main className="sala">
      <header className="sala-cabecera">
        <h1>El Colado</h1>
        <p>Todos saben la palabra. Menos uno.</p>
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
          <p>
            o entrá a <strong>{url.visible.replaceAll('/', '\u200B/')}</strong>
          </p>
          <p className="sumate-codigo">{codigo ?? '····'}</p>
        </div>

        <div className="sala-mesa">
          {/* Mientras hay poca gente sobra lugar: va el dibujo del juego. */}
          {jugadores.length <= 4 && <img className="sala-portada" src="/colado/portada.svg" alt="" />}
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
        </div>
      </div>

      <ol className="reglas">
        <li>
          <span>🤫</span>
          <strong>Todos ven la palabra,</strong> menos el colado
        </li>
        <li>
          <span>✏️</span>
          <strong>Un trazo por turno</strong> en el mismo dibujo
        </li>
        <li>
          <span>🗳️</span>
          <strong>Voten</strong> quién no sabía qué dibujaba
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
  const [vista, setVista] = useState<VistaTV | null>(null);

  const mudo = useSonido();

  // Antes de pintar: al volver de un corte no tiene que asomar la sala de espera.
  useLayoutEffect(() => {
    if (ultimo === null) {
      setVista(null);
      return;
    }
    if (ultimo.t === 'sala') {
      setCodigo(ultimo.codigo);
      setJugadores(ultimo.jugadores);
      setCuentaRegresiva(ultimo.cuentaRegresiva ?? null);
      setVista(null);
    }
    if (ultimo.t === 'tv') setVista(ultimo.vista);
  }, [ultimo]);

  if (desactualizado) {
    return (
      <main className="aviso-pantalla">
        <p className="aviso-titulo">El servidor se actualizó</p>
        <p>Recargá esta pantalla para seguir jugando.</p>
      </main>
    );
  }

  if (salaPerdida) return <SalaPerdida />;

  if (estado !== 'abierta') {
    return (
      <main className="aviso-pantalla">
        <p className="aviso-titulo">El Colado</p>
        <p>{codigo ? 'Se cortó la conexión. Volviendo a la sala…' : 'buscando el servidor…'}</p>
      </main>
    );
  }

  if (teleCortada) return <TeleCortada />;

  if (vista) return <JuegoTV vista={vista} codigo={codigo} />;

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
