import { ATAQUES, REGLAS } from '@unamas/core';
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
        {ficha ? <Ficha {...ficha} /> : <span className="cabecera-marca">¡Una más!</span>}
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
        <h3>Tu turno</h3>
        <ul className="modal-lista-ayuda">
          <li>
            <strong>¡Una más!:</strong> te cae otra carta.
          </li>
          <li>
            <strong>Me planto:</strong> guardás los puntos de la ronda y esperás la próxima.
          </li>
          <li>
            <strong>Número repetido:</strong> te quemás y esa ronda hacés 0. Lo ya guardado no se pierde.
          </li>
        </ul>
        <h3>Los puntos</h3>
        <ul className="modal-lista-ayuda">
          <li>Se suman tus números: 7 + 9 + 4 = 20.</li>
          <li>
            <strong>×2</strong> duplica los números. <strong>+2, +4, +6, +8</strong> se suman después.
          </li>
          <li>Seis números distintos: 15 de regalo y quedás plantado.</li>
          <li>
            Gana el primero en llegar a <strong>{REGLAS.meta}</strong> en total.
          </li>
          <li>Si nadie llega, a las {REGLAS.rondasMax} rondas gana el que más tenga.</li>
        </ul>
        <h3>Para tirarle a alguien</h3>
        <ul className="modal-lista-ayuda">
          {Object.values(ATAQUES).map((a) => (
            <li key={a.nombre}>
              {a.icono} <strong>{a.nombre}.</strong> {a.regla}.
            </li>
          ))}
          <li>El mosquito nunca deja a nadie en menos de 0.</li>
          <li>Solo le podés tirar a quien sigue en la ronda: plantarse pone a salvo.</li>
        </ul>
        <h3>Si quedaste afuera</h3>
        <ul className="modal-lista-ayuda">
          <li>
            🎯 Apostá quién se quema, o que no se quema nadie más. Si acertás, sumás <strong>{REGLAS.apuesta}</strong>.
          </li>
          <li>Hay una apuesta por ronda y no se cambia. Los bots no apuestan.</li>
        </ul>
        <h3>Para saber</h3>
        <ul className="modal-lista-ayuda">
          <li>🍀 Te salva una vez de un repetido.</li>
          <li>El 10 sale diez veces y el 1 una sola: los altos queman más.</li>
        </ul>
        </div>
        <button onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
