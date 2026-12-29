/** El celular durante la partida: cómo se juega, la ronda y el final. */

import { useEffect } from 'react';
import { ATAQUES, demorasEnPantalla, personaje, type MensajeEntrante, type VistaJugador } from '@unamas/core';
import type { Reacciones } from '../../tv/src/reacciones.js';
import { Confeti } from '../../tv/src/efectos.js';
import { Abandonar, irse } from './Abandonar.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Contado } from './Contado.js';
import { Marco } from './Marco.js';
import { PUESTO_MS, Posiciones, useReparto } from './Mesa.js';
import { Partida, Reaccionar } from './Partida.js';
import { sonarEvento, sonarFinal, useSilencio } from './sonido.js';

type Mandar = (m: MensajeEntrante) => void;

/** Qué sigue: otra, a la sala, o me voy. */
function Despues({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const { voto } = vista.final!;
  const yaVote = voto.otraVez.includes(vista.yo.id);
  const nombres = (ids: string[]) =>
    ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?').join(', ');

  // Sin un div que los agrupe: la barra de abajo se fija contra toda la pantalla.
  return (
    <>
      {voto.otraVez.length > 0 && (
        <p className="voto">
          Quieren otra: {nombres(voto.otraVez)}
          {voto.faltan.length > 0 && <small>{voto.faltan.length === 1 ? 'falta 1' : `faltan ${voto.faltan.length}`}</small>}
        </p>
      )}
      <div className="acciones">
        <button type="button" className="grande" disabled={yaVote} onClick={() => mandar({ t: 'revancha' })}>
          {yaVote ? 'esperando a los demás…' : '🔁 revancha'}
        </button>
        {yaVote && voto.sinEsperar && (
          <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
            arrancar sin esperar
          </button>
        )}
      </div>
      <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
        volver a la sala
        <small>para cambiar jugadores o bots</small>
      </button>
      <CambiarJuego mandar={mandar} />
      <button type="button" className="salir" onClick={() => irse(mandar)}>
        salir del juego
      </button>
    </>
  );
}

export function JuegoControl({
  vista,
  mandar,
  sinTele,
  reacciones,
}: {
  vista: VistaJugador;
  mandar: Mandar;
  sinTele: boolean;
  reacciones: Reacciones;
}) {
  // Que el teléfono avise cuando hay que decidir algo.
  const meToca =
    vista.yo.apuntar !== null ||
    (vista.fase === 'elegir' && vista.jugadores.find((j) => j.id === vista.yo.id)?.situacion === 'jugando');
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca]);

  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  // Un toque más suave que el de jugar: apostar es optativo.
  const puedoApostar = vista.yo.apostar.length > 0;
  useEffect(() => {
    if (puedoApostar) navigator.vibrate?.(20);
  }, [puedoApostar]);
  const { ahora, contados } = useReparto(vista);
  useEffect(() => {
    const demoras = demorasEnPantalla(vista);
    vista.eventos.forEach((e, i) => sonarEvento(e, demoras[i]! / 1000));
    if (vista.fase === 'final') sonarFinal();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  const [callado, cambiarSonido] = useSilencio();
  // La propia también se ve: así sabés que salió.
  const mia = reacciones[yo.id];
  const ficha = { ...personaje(yo.asiento), ...(mia ? { emoji: mia.cual, color: '#fff' } : {}), nombre: yo.nombre };
  const puntaje = (
    <>
      <span className="mi-oro">
        ⭐ <Contado valor={yo.total} />
        <small>total, de {vista.meta}</small>
      </span>
      {/* Con tele suena ella. */}
      {sinTele && (
        <button
          type="button"
          className="boton-ayuda"
          onClick={cambiarSonido}
          aria-label={callado ? 'Encender el sonido' : 'Silenciar'}
        >
          {callado ? '🔇' : '🔊'}
        </button>
      )}
      {vista.fase !== 'final' && <Abandonar mandar={mandar} />}
    </>
  );

  if (vista.fase === 'final' && vista.final) {
    const f = vista.final;
    const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
    const ganadores = f.ranking.filter((p) => p.puesto === 1);
    const titulo =
      ganadores.length > 1
        ? `Empate: ${ganadores.map((p) => nombre(p.jugador)).join(' y ')}`
        : f.puesto === 1
          ? '¡Ganaste!'
          : `¡Ganó ${nombre(ganadores[0]!.jugador)} con ${ganadores[0]!.total}!`;
    return (
      <Marco ficha={ficha} derecha={puntaje}>
        {/* Quién ganó se dice cuando ya entraron todos los puestos. */}
        {f.puesto === 1 && <Confeti desdeMs={f.de * PUESTO_MS} />}
        <div className="estado estado-final" style={{ animationDelay: `${f.de * PUESTO_MS}ms` }}>
          <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🃏'}</span>
          <p className="estado-titulo">{titulo}</p>
          {(f.puesto > 1 || ganadores.length > 1) && (
            <p>
              Saliste {f.puesto}º de {f.de}
            </p>
          )}
        </div>
        <Posiciones vista={vista} reacciones={reacciones} />
        <Reaccionar mia={mia} mandar={mandar} />
        <ul className="premios-celu">
          {f.todos.map((p) => (
            <li key={p.titulo} className="premio-celu">
              {p.titulo}: {p.nombre}
              <small>{p.detalle}</small>
            </li>
          ))}
        </ul>
        <Despues vista={vista} mandar={mandar} />
      </Marco>
    );
  }

  return (
    <Marco ficha={ficha} derecha={puntaje} clase={vista.fase === 'intro' ? '' : 'marco-partida'}>
      {meToca && <div key={`${vista.fase}-${vista.paso}`} className="destello" aria-hidden />}
      {vista.fase === 'intro' ? (
        <div className="estado">
          <span className="estado-icono">{personaje(yo.asiento).emoji}</span>
          <p className="estado-titulo">Sos este</p>
          <ul className="reglas-celu">
            <li>
              🃏 Pedí cartas y sumá sus números: <strong>7 + 9 + 4 = 20</strong>
            </li>
            <li>
              🔥 Si te sale un número que ya tenés, esa ronda hacés <strong>0</strong>
            </li>
            <li>
              ✋ Plantate para guardar. Gana el primero en llegar a <strong>{vista.meta}</strong>
            </li>
            {/* Con tele, se leen ahí. */}
            {sinTele && (
              <li className="reglas-ataques">
                <strong>Para tirarle a alguien</strong>
                {Object.values(ATAQUES).map((a) => (
                  <span key={a.nombre}>
                    {a.icono} {a.regla}
                  </span>
                ))}
              </li>
            )}
          </ul>
          <p>
            {sinTele ? 'Ya van las cartas.' : 'Miren la tele: ya van las cartas.'} El <strong>?</strong> tiene todas las
            reglas.
          </p>
        </div>
      ) : (
        <Partida vista={ahora} contados={contados} mandar={mandar} sinTele={sinTele} reacciones={reacciones} />
      )}
    </Marco>
  );
}
