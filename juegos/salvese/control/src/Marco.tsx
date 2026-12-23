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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">Sálvese</span>}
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
          <ol className="modal-lista-ayuda">
            <li>
              Gana el que junta más <strong>oro</strong> en 12 turnos. Todos eligen a la vez.
            </li>
            <li>
              <strong>Correr:</strong> hasta 3 casillas. Levantás el oro donde terminás.
            </li>
            <li>
              <strong>Bomba:</strong> te movés 1 y la tirás donde quieras. Al que agarre (la casilla y las 4 de al lado)
              le vuela la mitad del oro que lleva, y una parte es para vos. Después se recarga un turno.
            </li>
            <li>
              <strong>Choque:</strong> si dos terminan en la misma casilla, el que más lleva suelta oro para el otro.
            </li>
            <li>
              <strong>Cofres 🎁:</strong> avisan dónde caen.
            </li>
            <li>
              <strong>Carpa ⛺:</strong> si terminás ahí, tu oro queda a salvo de todo. Después se muda. Ojo: si te vuelan
              ese turno, la bomba llega antes.
            </li>
            <li>
              <strong>Agua 🌊:</strong> en los últimos 3 turnos se inunda lo que está en azul. Al que agarra le saca la
              mitad de lo que lleva.
            </li>
          </ol>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
