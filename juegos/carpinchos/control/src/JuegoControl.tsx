/**
 * El celular durante la carrera: cinco carpinchos y lo que paga cada uno. Un toque
 * es una ficha. La trampa va aparte, para no mezclar dos decisiones.
 */

import { useEffect, useRef, useState } from 'react';
import {
  CARPINCHOS,
  REGLAS,
  TODOS,
  guion,
  lista,
  nombreCarpincho,
  orden,
  personaje,
  quieta,
  type MensajeEntrante,
  type Toma,
  type Trampa,
  type VistaJugador,
} from '@carpinchos/core';
import { Carpincho } from './Carpincho.js';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Mesa } from './Mesa.js';
import { Pistita } from './Pistita.js';
import { sonidos } from './sonido.js';

type Mandar = (m: MensajeEntrante) => void;

function useSegundos(restanteMs: number | null, paso: number): number | null {
  const [vence, setVence] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    setVence(restanteMs === null ? null : Date.now() + restanteMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, restanteMs === null]);
  useEffect(() => {
    if (vence === null) return;
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, [vence]);
  return vence === null ? null : Math.max(0, Math.ceil((vence - ahora) / 1000));
}

/** Lo que suena fuera de la película: igual que en la tele. */
function useSonidos(vista: VistaJugador): void {
  const trampas = useRef(vista.trampas.length);
  useEffect(() => {
    if (vista.trampas.length > trampas.current) sonidos.trampa();
    trampas.current = vista.trampas.length;
  }, [vista.trampas.length]);
  useEffect(() => {
    if (vista.fase === 'largada') sonidos.largada();
    if (vista.fase === 'cobrar') {
      const { cobro } = vista.jugadores.find((j) => j.id === vista.yo.id)!;
      for (let i = 0; i < Math.min(5, cobro.fichas + cobro.favorito); i++) sonidos.moneda(0.5 + i * 0.13);
    }
    if (vista.fase === 'final') sonidos.meta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
}

/** La misma película que pasa la tele, para que el celu no cuente el final antes. */
function usePelicula(vista: VistaJugador): Toma {
  const [actual, setActual] = useState({ paso: -1, toma: quieta(vista) });
  useEffect(() => {
    const relojes = guion(vista).map((corte) =>
      setTimeout(() => {
        if (corte.suena) sonidos[corte.suena]();
        setActual((a) => ({
          paso: vista.paso,
          toma: { ...(a.paso === vista.paso ? a.toma : quieta(vista)), ...corte.toma },
        }));
      }, corte.en),
    );
    return () => relojes.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  return actual.paso === vista.paso ? actual.toma : quieta(vista);
}

function Segundos({ vista }: { vista: VistaJugador }) {
  const s = useSegundos(vista.restanteMs, vista.paso);
  useEffect(() => {
    if (s !== null && s > 0 && s <= 4) sonidos.tic();
  }, [s]);
  return <span className={`segundos ${s !== null && s <= 4 ? 'urgente' : ''}`}>{s}</span>;
}

function Favorito({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const mio = vista.jugadores.find((j) => j.id === vista.yo.id)!.favorito;
  return (
    <>
      <div className="pregunta">
        <p>
          <strong>¿Por quién hinchás?</strong>
          Si gana la carrera cobrás {REGLAS.favoritoPrimero}.
        </p>
        <Segundos vista={vista} />
      </div>
      <ul className="opciones">
        {TODOS.map((c) => (
          <li key={c}>
            <button
              type="button"
              className={`opcion ${mio === c ? 'elegida' : mio !== null ? 'descartada' : ''}`}
              style={{ '--color': CARPINCHOS[c]!.color } as React.CSSProperties}
              onClick={() => mandar({ t: 'favorito', carpincho: c })}
            >
              <span className="opcion-cara">
                <Carpincho quien={c} />
              </span>
              <span className="opcion-texto">
                <strong>{nombreCarpincho(c)}</strong>
                <small>{CARPINCHOS[c]!.lema}</small>
              </span>
              {mio === c && <span className="opcion-tilde">✓</span>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function PonerTrampa({ vista, mandar, cerrar }: { vista: VistaJugador; mandar: Mandar; cerrar: () => void }) {
  const [tipo, setTipo] = useState<Trampa['tipo']>('barro');
  return (
    <div className="modal-overlay" onClick={cerrar}>
      <div className="modal-contenido" role="dialog" aria-label="Tirar una trampa" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-titulo">Tu trampa de esta vuelta</h2>
        <div className="tipos">
          <button type="button" className={tipo === 'barro' ? 'elegida' : ''} onClick={() => setTipo('barro')}>
            🟤 Barro
            <small>atrasa una</small>
          </button>
          <button type="button" className={tipo === 'pasto' ? 'elegida' : ''} onClick={() => setTipo('pasto')}>
            🌿 Pasto
            <small>adelanta una</small>
          </button>
        </div>
        <p className="trampa-ayuda">Tocá una casilla iluminada. Cobrás {REGLAS.peaje} cada vez que la pisan.</p>
        <Pistita
          vista={vista}
          lugares={quieta({ ...vista, movidas: [] }).lugares}
          elegibles={vista.yo.casillas}
          elegir={(casilla) => {
            mandar({ t: 'trampa', casilla, tipo });
            cerrar();
          }}
        />
        <button type="button" className="secundario" onClick={cerrar}>
          mejor no
        </button>
      </div>
    </div>
  );
}

function Carrera({ vista, mandar, sinTele, toma }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean; toma: Toma }) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const [conTrampa, setConTrampa] = useState(false);
  const apostando = vista.abierta && yo.quedan > 0;
  const dados = vista.dados.filter((d) => d === null).length;
  const { decision } = vista.yo;
  const pista = toma.lista ? vista.pista : vista.antes;
  const puestos = orden(pista);

  // Si se acabó el momento, la ventana de la trampa no puede quedar abierta.
  const puedeTrampa = vista.yo.casillas.length > 0;
  useEffect(() => {
    if (!puedeTrampa) setConTrampa(false);
  }, [puedeTrampa]);

  let titulo: string;
  let detalle: string;
  if (vista.fase === 'cobrar') {
    const gano = yo.cobro.fichas + yo.cobro.favorito;
    titulo = gano > 0 ? `¡Cobraste ${gano}!` : 'No cobraste nada';
    const partes = [
      ...yo.fichas.filter((f) => f.carpincho === vista.orden[0]).map((f) => `ficha ${f.paga}`),
      ...(yo.cobro.favorito > 0 ? [`hinchada ${yo.cobro.favorito}`] : []),
    ];
    detalle = `${vista.llego ? 'Ganó la carrera' : 'Terminó adelante'} ${nombreCarpincho(vista.orden[0]!)}${partes.length > 0 ? ` · ${partes.join(' + ')}` : ''}`;
  } else if (vista.fase === 'mover' || vista.fase === 'largada') {
    titulo = sinTele ? (toma.frase ?? '…') : '👀 Mirá la tele';
    detalle = yo.fichas.length > 0 ? 'Tus fichas ya están jugadas' : 'Está corriendo…';
  } else if (!vista.abierta) {
    titulo = `Nadie alcanza a ${nombreCarpincho(vista.pagos.findIndex((p) => p > 0))}`;
    detalle = 'La vuelta ya es suya: no se apuesta más';
  } else if (yo.quedan === 0) {
    titulo = 'Ya jugaste tus fichas';
    detalle = 'Ahora, a alentar';
  } else {
    titulo = '¿Quién termina adelante?';
    detalle = `${yo.quedan === 1 ? 'Te queda 1 ficha' : `Te quedan ${yo.quedan} fichas`} · ${dados === 1 ? 'último dado' : `faltan ${dados} dados`}`;
  }

  return (
    <>
      <div className="pregunta">
        <p>
          <strong>{titulo}</strong>
          {detalle}
        </p>
        {apostando && <Segundos vista={vista} />}
      </div>
      {sinTele && <Pistita vista={vista} lugares={toma.lugares} />}
      <ul className={`opciones ${apostando ? '' : 'opciones-cerradas'}`}>
        {puestos.map((c, i) => {
          const paga = vista.pagos[c]!;
          const mias = yo.fichas.filter((f) => f.carpincho === c);
          const elegida = decision?.t === 'ficha' && decision.carpincho === c;
          const tiro = toma.lista || vista.movidas[0]?.carpincho !== c ? vista.dados[c] : null;
          return (
            <li key={c}>
              <button
                type="button"
                disabled={!apostando || paga === 0}
                className={`opcion ${elegida ? 'elegida' : decision !== null ? 'descartada' : ''} ${
                  vista.fase === 'cobrar' ? (i === 0 ? 'gano' : 'perdio') : ''
                }`}
                style={{ '--color': CARPINCHOS[c]!.color } as React.CSSProperties}
                onClick={() => mandar({ t: 'apostar', carpincho: c })}
              >
                <span className="opcion-puesto">{i + 1}º</span>
                <span className="opcion-cara">
                  <Carpincho quien={c} cara />
                </span>
                <span className="opcion-texto">
                  <strong>
                    {nombreCarpincho(c)}
                    {yo.favorito === c && ' ❤️'}
                  </strong>
                  <small>{tiro === null ? '🎲 todavía no corrió' : `ya corrió ${tiro}`}</small>
                </span>
                {mias.map((f, k) => (
                  <i key={k} className="mi-ficha">
                    {f.paga}
                  </i>
                ))}
                {vista.abierta && (
                  <span className="opcion-paga">
                    {paga > 0 ? (
                      <>
                        <small>paga</small>
                        {paga}
                      </>
                    ) : (
                      <small>no llega</small>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {sinTele && <Mesa vista={vista} />}
      <div className="acciones">
        {!apostando && !sinTele && yo.favorito !== null && <Alentar favorito={yo.favorito} mandar={mandar} />}
        {apostando && (
          <button
            type="button"
            className={`grande secundario ${decision?.t === 'paso' ? 'elegida' : ''}`}
            onClick={() => mandar({ t: 'apostar', carpincho: null })}
          >
            {decision?.t === 'paso' ? '✓ espero otro dado' : 'espero otro dado'}
            <small>{yo.quedan >= dados ? '¡ojo! perdés una ficha' : 'vas a ver más, pero si la vuelta se define antes, perdés las fichas'}</small>
          </button>
        )}
        {(vista.fase === 'apostar' || vista.fase === 'mover') && (
          <button type="button" className="trampa-boton" disabled={!puedeTrampa} onClick={() => setConTrampa(true)}>
            {yo.trampa ? '🟤 tirar barro o 🌿 pasto' : 'ya tiraste tu trampa'}
          </button>
        )}
      </div>
      {conTrampa && <PonerTrampa vista={vista} mandar={mandar} cerrar={() => setConTrampa(false)} />}
    </>
  );
}

/** Mientras corren no hay nada que decidir: se grita, y tu cara salta en la tele. */
function Alentar({ favorito, mandar }: { favorito: number; mandar: Mandar }) {
  const ultimo = useRef(0);
  return (
    <button
      type="button"
      className="alentar"
      style={{ '--color': CARPINCHOS[favorito]!.color } as React.CSSProperties}
      onPointerDown={() => {
        // Diez personas a los golpes no pueden inundar la sala.
        if (Date.now() - ultimo.current < 180) return;
        ultimo.current = Date.now();
        navigator.vibrate?.(15);
        mandar({ t: 'alentar' });
      }}
    >
      <Carpincho quien={favorito} cara />
      <span>¡Dale, {nombreCarpincho(favorito)}!</span>
    </button>
  );
}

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

function Final({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const f = vista.final!;
  const nombre = (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const ganadores = f.ranking.filter((p) => p.puesto === 1);
  const titulo =
    ganadores.length > 1
      ? `Empate: ${lista(ganadores.map((p) => nombre(p.jugador)))}`
      : f.puesto === 1
        ? '¡Ganaste!'
        : `¡Ganó ${nombre(ganadores[0]!.jugador)} con ${ganadores[0]!.total}!`;
  return (
    <>
      <div className="estado">
        <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🏁'}</span>
        <p className="estado-titulo">{titulo}</p>
        <p>
          La carrera fue de {nombreCarpincho(vista.orden[0]!)}
          {(f.puesto > 1 || ganadores.length > 1) && ` · saliste ${f.puesto}º de ${f.de}`}
        </p>
      </div>
      <Mesa vista={vista} />
      <ul className="premios-celu">
        {f.todos.map((p) => (
          <li key={p.titulo} className="premio-celu">
            {p.titulo}: {p.nombre}
            <small>{p.detalle}</small>
          </li>
        ))}
      </ul>
      <Despues vista={vista} mandar={mandar} />
    </>
  );
}

export function JuegoControl({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const toma = usePelicula(vista);
  useSonidos(vista);

  // Que el teléfono avise cuando hay que decidir algo.
  const meToca = vista.fase === 'favorito' || (vista.abierta && yo.quedan > 0);
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca, vista.paso]);

  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };
  const puntaje = (
    <span className="mi-oro">
      🪙 {yo.monedas}
      <small>{vista.vuelta > 0 ? `vuelta ${vista.vuelta}` : 'monedas'}</small>
    </span>
  );

  return (
    <Marco ficha={ficha} derecha={
        <>
          {puntaje}
          {sinTele && <BotonSonido />}
          {vista.fase !== 'final' && <Abandonar mandar={mandar} />}
        </>
      } clase={sinTele ? 'sin-tele' : ''}>
      {meToca && <div key={vista.paso} className="destello" aria-hidden />}
      {vista.fase === 'intro' ? (
        <div className="estado">
          <span className="estado-icono">{ficha.emoji}</span>
          <p className="estado-titulo">Sos este</p>
          <ul className="reglas-celu">
            <li>
              🎲 En cada vuelta los cinco corren <strong>una vez</strong>, en cualquier orden.
            </li>
            <li>
              🦫 Si uno cae sobre otro <strong>se le sube</strong>, y el de abajo los lleva.
            </li>
            <li>
              🪙 Antes de cada dado podés apostar <strong>quién termina la vuelta adelante</strong>.
            </li>
          </ul>
          <p>
            {sinTele ? 'Ya largan.' : 'Miren la tele: ya largan.'} El <strong>?</strong> tiene todas las reglas.
          </p>
        </div>
      ) : vista.fase === 'favorito' ? (
        <Favorito vista={vista} mandar={mandar} />
      ) : vista.fase === 'final' && vista.final ? (
        <Final vista={vista} mandar={mandar} />
      ) : (
        <Carrera vista={vista} mandar={mandar} sinTele={sinTele} toma={toma} />
      )}
    </Marco>
  );
}
