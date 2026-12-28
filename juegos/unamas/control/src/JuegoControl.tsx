/**
 * El celular durante la partida: tu mano y dos botones. Cuando te toca tirarle una
 * carta a alguien, los botones son las caras de los demás.
 */

import { useEffect, useState } from 'react';
import {
  ATAQUES,
  REGLAS,
  aspecto,
  cierreDeRonda,
  cuentaDe,
  demorasEnPantalla,
  numeros,
  personaje,
  rastro,
  type Ataque,
  type Carta,
  type MensajeEntrante,
  type VistaJugador,
} from '@unamas/core';
import { Abandonar, irse } from './Abandonar.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Cartitas, Mesa, useReparto } from './Mesa.js';
import { sonarEvento, sonarFinal, sonarTic, useSilencio } from './sonido.js';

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

function Mano({ cartas, quemado }: { cartas: Carta[]; quemado: boolean }) {
  return (
    <div className="mano">
      {cartas.map((c, i) => {
        const a = aspecto(c);
        return (
          <span
            key={c.id}
            className={`carta ${quemado && i === cartas.length - 1 ? 'carta-repetida' : ''}`}
            style={{ '--color': a.color, '--letra': a.tinta } as React.CSSProperties}
          >
            <strong>{a.grande}</strong>
            <small>{a.chico}</small>
          </span>
        );
      })}
    </div>
  );
}

function Segundos({ vista }: { vista: VistaJugador }) {
  const s = useSegundos(vista.restanteMs, vista.paso);
  useEffect(() => {
    if (s !== null && s > 0 && s <= 4) sonarTic();
  }, [s]);
  return <p className={`segundos ${s !== null && s <= 4 ? 'urgente' : ''}`}>{s}</p>;
}

const PREGUNTAS: Record<Ataque, string> = {
  hielo: '¿A quién congelás?',
  remolino: '¿A quién le tirás el remolino?',
  mosquito: '¿A quién le tirás el mosquito?',
  mapache: '¿A quién le robás?',
};

/** Qué tan peligroso es robarle a cada uno. Va al lado del total: tiene que ser corto. */
const riesgo = (malas: number, cuantas: number) =>
  malas === 0 ? 'sin riesgo' : malas === cuantas ? 'te quemás' : `quema ${malas} de ${cuantas}`;

function Apuntar({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
  const { tipo, opciones } = vista.yo.apuntar!;
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const sigo = yo.situacion === 'jugando';
  const trebol = yo.mano.some((c) => c.tipo === 'trebol');
  const robo = tipo === 'mapache';
  const quema = (c: Carta) => sigo && !trebol && c.tipo === 'numero' && numeros(yo.mano).includes(c.n);
  const puntero = Math.max(...vista.jugadores.map((j) => j.total));
  // Primero los rivales, del que va adelante al último; "A mí" al final.
  const blancos = opciones
    .map((id) => vista.jugadores.find((x) => x.id === id)!)
    .sort((a, b) => Number(a.id === vista.yo.id) - Number(b.id === vista.yo.id) || b.total - a.total);
  const muchos = blancos.length > (robo ? 3 : 4);
  return (
    <>
      <div className={`estado ${blancos.length > 2 ? 'estado-corto' : ''}`}>
        <span className="estado-icono">{ATAQUES[tipo].icono}</span>
        <p className="estado-titulo">{PREGUNTAS[tipo]}</p>
        <p>
          {robo && !sigo
            ? 'Tu ronda ya terminó: lo que robes se descarta.'
            : robo && trebol
              ? 'Le robás una al azar. Si repetís, te salva el trébol.'
              : `${ATAQUES[tipo].regla}.`}
        </p>
      </div>
      <Segundos vista={vista} />
      <p className="mis-cartas">
        <span>{sigo ? `Llevás ${yo.puntos}` : yo.situacion === 'quemado' ? 'Te quemaste' : `Guardaste ${yo.puntos}`}</span>
        <Cartitas mano={yo.mano} />
      </p>
      <ul className={`blancos ${muchos ? 'blancos-muchos' : ''}`}>
        {blancos.map((j) => (
          <li key={j.id}>
            <button type="button" style={{ borderColor: personaje(j.asiento).color }} onClick={() => mandar({ t: 'apuntar', a: j.id })}>
              <strong>
                {personaje(j.asiento).emoji} {j.id === vista.yo.id ? 'A mí' : j.nombre}
                {j.total > 0 && j.total === puntero && ' 👑'}
              </strong>
              <small>
                total {j.total}
                {!robo && ` · en juego ${j.puntos}`}
                {robo && sigo && ` · ${riesgo(j.mano.filter(quema).length, j.mano.length)}`}
              </small>
              {j.id === vista.yo.id && (
                <small>{tipo === 'hielo' ? `me planto con ${j.puntos}` : 'como yo las 3 cartas'}</small>
              )}
              {/* Al robar, en rojo las que te queman. Las tuyas ya están arriba. */}
              {j.id !== vista.yo.id && <Cartitas mano={j.mano} {...(robo ? { quema } : {})} />}
            </button>
          </li>
        ))}
      </ul>
      <Mesa vista={vista} sinTele={sinTele} salvo={opciones} />
    </>
  );
}

/** Ya quedé afuera: quién se quema. Con uno solo jugando también hay dos caminos. */
function Apostar({ vista, mandar }: { vista: VistaJugador; mandar: Mandar }) {
  const siguen = vista.yo.apostar.map((id) => vista.jugadores.find((j) => j.id === id)!);
  const muchos = siguen.length > 3;
  return (
    <section className="apostar">
      <p className="apostar-titulo">🎯 ¿Quién se quema?</p>
      <p>Si acertás, sumás {REGLAS.apuesta}. No se cambia.</p>
      <ul className={`blancos ${muchos ? 'blancos-muchos' : ''}`}>
        {siguen.map((j) => (
          <li key={j.id}>
            <button type="button" style={{ borderColor: personaje(j.asiento).color }} onClick={() => mandar({ t: 'apostar_quema', a: j.id })}>
              <strong>
                {personaje(j.asiento).emoji} {j.nombre}
              </strong>
              <Cartitas mano={j.mano} />
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="apostar-nadie" onClick={() => mandar({ t: 'apostar_quema', a: null })}>
            <strong>😇 {siguen.length === 1 ? 'Se salva' : 'Nadie más'}</strong>
          </button>
        </li>
      </ul>
    </section>
  );
}

/** Lo que aposté y, al cerrar la ronda, cómo me fue. */
function MiApuesta({ vista }: { vista: VistaJugador }) {
  const apuesta = vista.jugadores.find((j) => j.id === vista.yo.id)!.apuesta;
  if (apuesta === null) return null;
  const quien = apuesta.a === null ? null : (vista.jugadores.find((j) => j.id === apuesta.a)?.nombre ?? '?');
  return (
    <p className={`mi-apuesta ${apuesta.acerto ? 'mi-apuesta-bien' : ''}`}>
      🎯 {quien === null ? 'Apostaste que nadie más se quema' : `Apostaste que se quema ${quien}`}
      {apuesta.acerto !== null && <strong>{apuesta.acerto ? `¡Acertaste! +${REGLAS.apuesta}` : 'No acertaste'}</strong>}
    </p>
  );
}

function Cierre({ vista, total }: { vista: VistaJugador; total: number }) {
  const { ronda, carrera } = cierreDeRonda(vista.jugadores, vista.meta);
  return (
    <div className="cierre">
      <p className="estado-etiqueta">fin de la ronda {vista.ronda}</p>
      <p className="cierre-ronda">{ronda}</p>
      <p>{carrera}</p>
      <p className="suma">
        Tu total: <strong>{total}</strong> de {vista.meta}
        {total < vista.meta && ` · te faltan ${vista.meta - total}`}
      </p>
    </div>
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

function Turno({
  vista,
  contados,
  mandar,
  sinTele,
}: {
  vista: VistaJugador;
  contados: number;
  mandar: Mandar;
  sinTele: boolean;
}) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const quemado = yo.situacion === 'quemado';

  const golpe = yo.golpe;
  // Mientras no se contó que quedaste afuera, apostar lo adelantaría.
  const apostar = yo.situacion === 'jugando' ? [] : vista.yo.apostar;

  let titulo: string;
  if (quemado) titulo = '🔥 Una de más: 0 puntos';
  else if (golpe?.tipo === 'hielo') titulo = `🧊 Guardás ${yo.puntos}`;
  else if (yo.situacion === 'plantado') titulo = `✋ Guardaste ${yo.puntos}`;
  else titulo = `Llevás ${yo.puntos}`;

  const suma = cuentaDe(yo.mano);
  const peligro = [...numeros(yo.mano)].sort((a, b) => a - b);
  const salvado = yo.mano.some((c) => c.tipo === 'trebol');
  const aviso = salvado
    ? '🍀 El trébol te salva de un repetido'
    : peligro.length === 0
      ? 'Todavía no te podés quemar'
      : `Si sale ${peligro.length > 1 ? `${peligro.slice(0, -1).join(', ')} o ${peligro.at(-1)}` : peligro[0]}, perdés la ronda`;

  const eligiendo = vista.fase === 'elegir' && yo.situacion === 'jugando';
  const pide = vista.yo.pide;
  const clase = (mia: boolean) => (pide === null ? '' : pide === mia ? 'elegido' : 'descartado');

  return (
    <>
      <div className={`estado ${quemado ? 'estado-mal' : yo.situacion === 'plantado' ? 'estado-bien' : ''}`}>
        <p className="estado-titulo">{titulo}</p>
        {golpe && (
          <p className="golpe">
            {rastro(golpe, yo.id, (id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?')}
          </p>
        )}
        {vista.fase === 'repartir' && !sinTele && <p>Mirá la tele.</p>}
        {vista.fase === 'apuntar' && <p>Alguien está eligiendo a quién tirarle…</p>}
      </div>
      <Mano cartas={yo.mano} quemado={quemado} />
      {!quemado && suma.includes(' ') && (
        <p className="suma">
          {suma} = <strong>{yo.puntos}</strong>
        </p>
      )}
      {apostar.length > 0 && <Apostar vista={vista} mandar={mandar} />}
      <MiApuesta vista={vista} />
      {vista.fase === 'resumen' && <Cierre vista={vista} total={yo.total} />}
      <Mesa vista={vista} sinTele={sinTele} contados={contados} salvo={apostar} />
      {eligiendo && (
        <div className="decidir">
          <Segundos vista={vista} />
          <div className="decidir-botones">
            <button type="button" className={`pedir ${clase(true)}`} onClick={() => mandar({ t: 'pedir', otra: true })}>
              🃏 ¡Una más!
              <small>{aviso}</small>
            </button>
            <button type="button" className={`plantar ${clase(false)}`} onClick={() => mandar({ t: 'pedir', otra: false })}>
              ✋ Me planto
              <small>
                Guardo {yo.puntos} y quedo en {yo.total + yo.puntos}
              </small>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function JuegoControl({ vista, mandar, sinTele }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean }) {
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
  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };
  const puntaje = (
    <>
      <span className="mi-oro">
        ⭐ {yo.total}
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
        <div className="estado">
          <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🃏'}</span>
          <p className="estado-titulo">{titulo}</p>
          {(f.puesto > 1 || ganadores.length > 1) && (
            <p>
              Saliste {f.puesto}º de {f.de}
            </p>
          )}
        </div>
        <Mesa vista={vista} sinTele={sinTele} />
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
    <Marco ficha={ficha} derecha={puntaje}>
      {meToca && <div key={`${vista.fase}-${vista.paso}`} className="destello" aria-hidden />}
      {vista.fase === 'intro' ? (
        <div className="estado">
          <span className="estado-icono">{ficha.emoji}</span>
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
      ) : vista.yo.apuntar ? (
        <Apuntar vista={vista} mandar={mandar} sinTele={sinTele} />
      ) : (
        <Turno vista={ahora} contados={contados} mandar={mandar} sinTele={sinTele} />
      )}
    </Marco>
  );
}
