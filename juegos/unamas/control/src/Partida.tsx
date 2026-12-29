/**
 * La ronda en el celular, siempre con el mismo orden: arriba qué pasa, en el medio la
 * mesa, abajo tus cartas y lo que podés hacer. Nada cambia de lugar entre una fase y otra.
 */

import { useEffect, useState, type ReactNode } from 'react';
import {
  ATAQUES,
  REACCION,
  REACCIONES,
  REGLAS,
  aspecto,
  cierreDeRonda,
  noticia,
  numeros,
  personaje,
  rastro,
  type Ataque,
  type Carta,
  type JugadorVista,
  type MensajeEntrante,
  type VistaJugador,
} from '@unamas/core';
import type { Reacciones } from '../../tv/src/reacciones.js';
import { sonarTic } from './sonido.js';

type Mandar = (m: MensajeEntrante) => void;

const nombreEn = (vista: VistaJugador) => (id: string) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';

const lista = (n: (string | number)[]) => (n.length <= 1 ? `${n[0] ?? ''}` : `${n.slice(0, -1).join(', ')} o ${n.at(-1)}`);

function Segundos({ vista }: { vista: VistaJugador }) {
  const [vence] = useState(() => Date.now() + (vista.restanteMs ?? 0));
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.ceil((vence - ahora) / 1000));
  useEffect(() => {
    if (s > 0 && s <= 4) sonarTic();
  }, [s]);
  return <strong className={`segundos ${s <= 4 ? 'urgente' : ''}`}>{s}</strong>;
}

/** Las cartas de alguien en un renglón: si son muchas, se achican. */
function Cartas({ mano, repetida = false, quema }: { mano: Carta[]; repetida?: boolean; quema?: ((c: Carta) => boolean) | undefined }) {
  return (
    <span className={`cartas ${mano.length > 5 ? 'cartas-muchas' : ''}`}>
      {mano.map((c, i) => {
        const a = aspecto(c);
        const mala = quema?.(c) || (repetida && i === mano.length - 1);
        return (
          <span key={c.id} className={mala ? 'carta-mala' : ''} style={{ background: a.color, color: a.tinta }}>
            {a.grande}
          </span>
        );
      })}
    </span>
  );
}

/** Lo lleno es lo guardado; lo rayado, lo que suma si se planta. */
function Barra({ total, enJuego, meta }: { total: number; enJuego: number; meta: number }) {
  const guardado = Math.min(100, (total / meta) * 100);
  return (
    <span className="barra" aria-hidden>
      <span style={{ width: `${guardado}%` }} />
      <span className="barra-juego" style={{ width: `${Math.min(100 - guardado, (enJuego / meta) * 100)}%` }} />
    </span>
  );
}

const PREGUNTAS: Record<Ataque, string> = {
  hielo: '¿A quién congelás?',
  remolino: '¿A quién le tirás el remolino?',
  mosquito: '¿A quién le tirás el mosquito?',
  mapache: '¿A quién le robás?',
};

const riesgo = (malas: number, cuantas: number) =>
  malas === 0 ? 'sin riesgo' : malas === cuantas ? 'te quemás' : `te quema ${malas} de ${cuantas}`;

/** Qué se puede hacer con el renglón de alguien, y qué arriesgás. */
interface Blanco {
  icono: string;
  texto: string;
  tocar: () => void;
  quema?: (c: Carta) => boolean;
  nota?: string;
}

function Fila({
  vista,
  j,
  reaccion,
  foco,
  blanco,
}: {
  vista: VistaJugador;
  j: JugadorVista;
  reaccion: Reacciones[string];
  foco: boolean;
  blanco: Blanco | null;
}) {
  const p = personaje(j.asiento);
  const quemado = j.situacion === 'quemado';
  const icono = j.golpe ? ATAQUES[j.golpe.tipo].icono : j.situacion === 'plantado' ? '✋' : '';
  return (
    <li className={`fila fila-${j.situacion} ${foco ? 'fila-foco' : ''} ${blanco ? 'fila-blanco' : ''}`} onClick={blanco?.tocar}>
      <span className="cara" style={{ background: p.color }}>
        {p.emoji}
        {(j.bot || j.eligio) && <span className="insignia">{j.bot ? '🤖' : '✓'}</span>}
        {reaccion && (
          <span key={reaccion.n} className="globo">
            {reaccion.cual}
          </span>
        )}
      </span>
      <span className="fila-cuerpo">
        <span className="fila-renglon">
          <span className="fila-nombre">{j.nombre}</span>
          <Cartas mano={j.mano} repetida={quemado} quema={blanco?.quema} />
        </span>
        {blanco?.nota ? (
          <small className="fila-nota">{blanco.nota}</small>
        ) : (
          <Barra total={j.total} enJuego={vista.fase === 'resumen' ? 0 : j.puntos} meta={vista.meta} />
        )}
      </span>
      <span className="fila-puntos">
        <strong>{j.total}</strong>
        <small>{quemado ? '🔥 0' : `${icono} +${j.puntos}`}</small>
      </span>
      {/* El toque lo atiende el renglón entero; el botón es para verlo y para el teclado. */}
      {blanco && (
        <button type="button" className="blanco" aria-label={blanco.texto}>
          {blanco.icono}
        </button>
      )}
    </li>
  );
}

function Reaccionar({ mia, mandar }: { mia: Reacciones[string]; mandar: Mandar }) {
  const [pausa, setPausa] = useState(false);
  useEffect(() => {
    if (!pausa) return;
    const id = setTimeout(() => setPausa(false), REACCION.pausa + 100);
    return () => clearTimeout(id);
  }, [pausa]);
  return (
    <div className="reaccionar" role="group" aria-label="Reaccionar">
      {REACCIONES.map((cual) => (
        <button
          key={cual}
          type="button"
          className={mia?.cual === cual ? 'reaccion-mia' : ''}
          disabled={pausa}
          onClick={() => {
            setPausa(true);
            mandar({ t: 'reaccion', cual });
          }}
        >
          {cual}
        </button>
      ))}
    </div>
  );
}

/** Lo que aposté y, al cerrar la ronda, cómo me fue. */
function MiApuesta({ vista, yo }: { vista: VistaJugador; yo: JugadorVista }) {
  if (yo.apuesta === null) return null;
  const { a, acerto } = yo.apuesta;
  return (
    <p className={acerto ? 'apuesta-bien' : ''}>
      🎯 {a === null ? 'Apostaste que nadie más se quema' : `Apostaste que se quema ${nombreEn(vista)(a)}`}
      {acerto !== null && <strong> {acerto ? `¡Acertaste! +${REGLAS.apuesta}` : 'No acertaste'}</strong>}
    </p>
  );
}

/** Lo último que se contó del reparto y que merece gritarse. */
function ultimaNoticia(vista: VistaJugador, contados: number): { id: string; texto: string } | null {
  for (const e of vista.eventos.slice(0, contados).reverse()) {
    let texto = noticia(e, nombreEn(vista));
    if (texto === null) continue;
    if (e.t === 'quemado') {
      const mio = e.jugador === vista.yo.id;
      const repetida = vista.jugadores.find((j) => j.id === e.jugador)?.mano.at(-1);
      const otro = repetida ? `otro ${aspecto(repetida).grande}` : 'una de más';
      texto = `🔥 ${mio ? '¡Te quemaste!' : `¡${nombreEn(vista)(e.jugador)} se quemó!`} ${e.robando ? (mio ? 'Robaste' : 'Robó') : mio ? 'Te salió' : 'Le salió'} ${otro}`;
    }
    return { id: e.jugador, texto };
  }
  return null;
}

export function Partida({
  vista,
  contados,
  mandar,
  sinTele,
  reacciones,
}: {
  /** Con el reparto contado hasta donde va. */
  vista: VistaJugador;
  contados: number;
  mandar: Mandar;
  sinTele: boolean;
  reacciones: Reacciones;
}) {
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const sigo = yo.situacion === 'jugando';
  const quemado = yo.situacion === 'quemado';
  const trebol = yo.mano.some((c) => c.tipo === 'trebol');
  const { apuntar, pide } = vista.yo;
  const eligiendo = vista.fase === 'elegir' && sigo;
  // Mientras no se contó que quedaste afuera, apostar lo adelantaría.
  const apostar = sigo || apuntar ? [] : vista.yo.apostar;
  const novedad = ultimaNoticia(vista, contados);

  const blancoDe = (j: JugadorVista): Blanco | null => {
    if (apuntar?.opciones.includes(j.id)) {
      const { icono, nombre } = ATAQUES[apuntar.tipo];
      const blanco = { icono, texto: `${nombre} para ${j.nombre}`, tocar: () => mandar({ t: 'apuntar', a: j.id }) };
      if (apuntar.tipo !== 'mapache' || !sigo) return blanco;
      // En rojo, las que te sacarían de la ronda si te las llevás.
      const quema = (c: Carta) => !trebol && c.tipo === 'numero' && numeros(yo.mano).includes(c.n);
      return { ...blanco, quema, nota: riesgo(j.mano.filter(quema).length, j.mano.length) };
    }
    if (apostar.includes(j.id)) {
      return { icono: '🎯', texto: `Se quema ${j.nombre}`, tocar: () => mandar({ t: 'apostar_quema', a: j.id }) };
    }
    return null;
  };

  let cartel: ReactNode;
  if (apuntar) {
    const { tipo } = apuntar;
    cartel = (
      <>
        <b>
          {ATAQUES[tipo].icono} {PREGUNTAS[tipo]}
        </b>
        <small>
          {tipo === 'mapache' && !sigo
            ? 'Tu ronda ya terminó: lo que robes se descarta.'
            : tipo === 'mapache' && trebol
              ? 'Le robás una al azar. Si repetís, te salva el trébol.'
              : `${ATAQUES[tipo].regla}.`}
        </small>
      </>
    );
  } else if (vista.fase === 'apuntar') {
    cartel = vista.apuntando.map((p) => `${nombreEn(vista)(p.de)} elige a quién tirarle ${ATAQUES[p.tipo].icono}`).join(' · ');
  } else if (vista.fase === 'resumen') {
    const mejor = Math.max(...vista.jugadores.map((j) => (j.situacion === 'plantado' ? j.puntos : 0)));
    const ganan = vista.jugadores.filter((j) => j.situacion === 'plantado' && j.puntos === mejor);
    const mia = mejor > 0 && ganan.length === 1 && ganan[0]!.id === yo.id;
    cartel = <b>🏁 {mia ? `La ronda fue tuya: +${mejor}` : cierreDeRonda(vista.jugadores, vista.meta).ronda}</b>;
  } else if (vista.fase === 'repartir') {
    cartel = !sinTele ? 'Mirá la tele' : novedad ? <b key={novedad.texto}>{novedad.texto}</b> : `Ronda ${vista.ronda} · van las cartas…`;
  } else if (eligiendo) {
    cartel = (
      <span>
        Ronda {vista.ronda} · <b>¿pedís otra?</b>
      </span>
    );
  } else if (apostar.length > 0) {
    cartel = (
      <span>
        <b>🎯 ¿Quién se quema?</b> Si acertás, +{REGLAS.apuesta}
      </span>
    );
  } else {
    cartel = `Ronda ${vista.ronda} · deciden los demás`;
  }

  const peligro = [...numeros(yo.mano)].sort((a, b) => a - b);
  const aviso = trebol
    ? 'si repetís, te salva el 🍀'
    : peligro.length === 0
      ? 'todavía no te podés quemar'
      : `con ${lista(peligro)} te quemás`;
  const clase = (mia: boolean) => (pide === null ? '' : pide === mia ? 'elegido' : 'descartado');

  let pie: ReactNode;
  if (apuntar) {
    pie = apuntar.opciones.includes(yo.id) ? (
      <button type="button" className="pie-suave" onClick={() => mandar({ t: 'apuntar', a: yo.id })}>
        {ATAQUES[apuntar.tipo].icono} A mí
        <small>
          {apuntar.tipo === 'hielo'
            ? `me planto con ${yo.puntos}`
            : apuntar.tipo === 'remolino'
              ? 'como yo las 3 cartas'
              : ATAQUES[apuntar.tipo].regla}
        </small>
      </button>
    ) : (
      <p>Tocá a quién.</p>
    );
  } else if (eligiendo) {
    pie = (
      <>
        <button type="button" className={`pedir ${clase(true)}`} onClick={() => mandar({ t: 'pedir', otra: true })}>
          🃏 ¡Una más!
          <small>{aviso}</small>
        </button>
        <button type="button" className={`plantar ${clase(false)}`} onClick={() => mandar({ t: 'pedir', otra: false })}>
          ✋ Me planto
          <small>
            guardo {yo.puntos} y quedo en {yo.total + yo.puntos}
          </small>
        </button>
      </>
    );
  } else if (apostar.length > 0) {
    pie = (
      <button type="button" className="pie-suave" onClick={() => mandar({ t: 'apostar_quema', a: null })}>
        😇 {apostar.length === 1 ? 'Se salva' : 'Nadie más se quema'}
        <small>o tocá 🎯 en quien se va a quemar</small>
      </button>
    );
  } else if (vista.fase === 'resumen') {
    const puesto = 1 + vista.jugadores.filter((j) => j.total > yo.total).length;
    pie = (
      <>
        <p>
          Vas <b>{puesto}º</b>
          {yo.total < vista.meta && (
            <>
              {' '}
              · te faltan <b>{vista.meta - yo.total}</b>
            </>
          )}
        </p>
        <MiApuesta vista={vista} yo={yo} />
      </>
    );
  } else {
    pie = yo.apuesta ? <MiApuesta vista={vista} yo={yo} /> : vista.fase === 'repartir' && sinTele && <p>Siguen cayendo cartas…</p>;
  }

  const otros = vista.jugadores.filter((j) => j.id !== yo.id);
  return (
    <>
      <div className="cartel" aria-live="polite">
        <div>{cartel}</div>
        {(apuntar || eligiendo) && vista.restanteMs !== null && <Segundos key={vista.paso} vista={vista} />}
      </div>
      <ul className={`filas ${otros.length > 6 ? 'filas-muchas' : ''}`}>
        {otros.map((j) => (
          <Fila key={j.id} vista={vista} j={j} reaccion={reacciones[j.id]} foco={novedad?.id === j.id} blanco={blancoDe(j)} />
        ))}
      </ul>
      <Reaccionar mia={reacciones[yo.id]} mandar={mandar} />
      <div className={`mia mia-${yo.situacion}`}>
        <Cartas mano={yo.mano} repetida={quemado} />
        <span className="mia-puntos">
          <small>{quemado ? '🔥 te quemaste' : sigo ? 'llevás' : yo.golpe?.tipo === 'hielo' ? '🧊 guardaste' : '✋ guardaste'}</small>
          <strong>{quemado ? 0 : yo.puntos}</strong>
        </span>
        <Barra total={yo.total} enJuego={vista.fase === 'resumen' ? 0 : yo.puntos} meta={vista.meta} />
        {yo.golpe && <small className="mia-golpe">{rastro(yo.golpe, yo.id, nombreEn(vista))}</small>}
      </div>
      <div className="pie">{pie}</div>
    </>
  );
}

export { Reaccionar };
