/** La partida en el celu: mi tablero y deslizar. */

import { useEffect, useRef } from 'react';
import { ESQUINAS, REGLAS, personaje, type Direccion, type MensajeEntrante, type VistaJugador } from '@avalancha/core';
import { useSonidos } from '../../tv/src/sonar.js';
import { Tablero } from '../../tv/src/Tablero.js';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';

/** Desde cuántos píxeles un dedo que se mueve es un deslizamiento. */
const UMBRAL = 24;

const NOMBRE_ESQUINA = ['arriba a la izquierda', 'arriba a la derecha', 'abajo a la izquierda', 'abajo a la derecha'];

const TECLAS: Record<string, Direccion> = {
  ArrowUp: 'arriba',
  ArrowDown: 'abajo',
  ArrowLeft: 'izquierda',
  ArrowRight: 'derecha',
};

export function JuegoControl({
  vista,
  mandar,
  sinTele,
}: {
  vista: VistaJugador;
  mandar: (m: MensajeEntrante) => void;
  sinTele: boolean;
}) {
  useSonidos(vista);
  const { fase, jugadores, cierre, final, avalancha, yo: miId } = vista;
  const yo = jugadores.find((j) => j.id === miId)!;
  const rival = jugadores.find((j) => j.id !== miId);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };

  const mover = (dir: Direccion) => {
    if (fase === 'jugando') mandar({ t: 'mover', dir });
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const dir = TECLAS[e.key];
      if (!dir) return;
      e.preventDefault();
      mover(dir);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  // La avalancha se siente en la mano.
  useEffect(() => {
    if (yo.golpes > 0) navigator.vibrate?.(120);
  }, [yo.golpes]);

  const meViene = avalancha?.hacia === miId;
  const vueltas = avalancha?.vueltas ?? 0;
  // Un aviso corto cuando la tiran o la devuelven: distinto del golpe.
  useEffect(() => {
    if (meViene) navigator.vibrate?.([40, 60, 40]);
  }, [meViene, vueltas]);

  if (final) {
    const voto = final.voto;
    const quiero = voto.otraVez.includes(miId);
    return (
      <Marco ficha={ficha}>
        <div className="estado">
          <p className="estado-titulo">
            {final.campeon === null ? 'Empate' : final.campeon === miId ? '🏆 ¡Ganaste!' : 'Perdiste'}
          </p>
          <p className="estado-texto">
            {yo.rondas} a {rival?.rondas ?? 0} · {yo.puntos} puntos
          </p>
        </div>
        <div className="acciones">
          <button type="button" className="grande" disabled={quiero} onClick={() => mandar({ t: 'revancha' })}>
            {quiero ? 'esperando al otro…' : 'revancha'}
          </button>
          {quiero && voto.sinEsperar && (
            <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
              arrancar sin esperar
            </button>
          )}
        </div>
        <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
          volver a la sala
        </button>
        <CambiarJuego mandar={mandar} />
        <button type="button" className="salir" onClick={() => irse(mandar)}>
          salir del juego
        </button>
      </Marco>
    );
  }

  const aviso =
    fase === 'intro'
      ? 'Ya arranca.'
      : fase === 'resumen'
        ? cierre?.ganador === miId
          ? '¡Ganaste la ronda!'
          : cierre?.ganador
            ? 'Ronda para tu rival'
            : 'Ronda empatada'
        : avalancha
          ? meViene
            ? `¡Te vienen 🪨×${avalancha.rocas}! ${avalancha.quedan}`
            : `Le van 🪨×${avalancha.rocas} · ${avalancha.quedan}`
          : 'Deslizá';

  const ayuda =
    fase !== 'jugando'
      ? ''
      : meViene
        ? `Armá una bola ${REGLAS.nivelFreno} y frenás una; más grande, ¡la devolvés!`
        : yo.enEspera > 0
          ? `🪨 ×${yo.enEspera} esperan lugar en tu tablero`
          : yo.esquina === null
            ? '🎯 Tocá la esquina donde querés que caigan tus rocas'
            : 'Con una bola 5 o más, le tirás';

  return (
    <Marco
      ficha={ficha}
      derecha={
        <>
          <span className="mi-marcador">
            {yo.rondas} – {rival?.rondas ?? 0}
          </span>
          {sinTele && <BotonSonido />}
          <Abandonar mandar={mandar} />
        </>
      }
    >
      <div className="arriba" data-amenaza={meViene}>
        {rival && (
          <div className="rival">
            <Tablero celdas={rival.celdas} golpes={rival.golpes} />
            <div className="rival-esquinas">
              {ESQUINAS.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-label={`Apuntar ${NOMBRE_ESQUINA[q]}`}
                  aria-pressed={yo.esquina === q}
                  disabled={fase !== 'jugando'}
                  onClick={() => mandar({ t: 'esquina', esquina: q })}
                >
                  {yo.esquina === q && '🎯'}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="arriba-textos">
          <p className="pista-aviso">{aviso}</p>
          <p className="pista-ayuda">{ayuda}</p>
          {fase === 'jugando' && (
            <span className={`mi-reloj ${vista.quedan <= 15 ? 'urgente' : ''}`} aria-label="tiempo de la ronda">
              ⏱ {Math.floor(vista.quedan / 60)}:{String(vista.quedan % 60).padStart(2, '0')}
            </span>
          )}
        </div>
      </div>
      <div
        className="pista"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          inicio.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const desde = inicio.current;
          if (!desde) return;
          const dx = e.clientX - desde.x;
          const dy = e.clientY - desde.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL) return;
          // Un dedo, un movimiento: hasta que no se levante no vale otro.
          inicio.current = null;
          mover(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : dy > 0 ? 'abajo' : 'arriba');
        }}
        onPointerUp={() => (inicio.current = null)}
        onPointerCancel={() => (inicio.current = null)}
      >
        <Tablero celdas={yo.celdas} golpes={yo.golpes} blanco={meViene ? (rival?.esquina ?? null) : null} />
        <p className="pista-pie">
          meta: bola {REGLAS.meta}
          {rival && ` · ${rival.nombre} va por la ${Math.max(0, ...rival.celdas.map((f) => f?.nivel ?? 0))}`}
        </p>
      </div>
    </Marco>
  );
}
