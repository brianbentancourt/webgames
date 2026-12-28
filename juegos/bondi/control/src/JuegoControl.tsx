/**
 * El celular durante la partida. Siempre lo mismo en el mismo lugar: arriba qué
 * pasa, después los bondis, abajo mis pasajeros. Tocar uno muestra adónde iría;
 * recién el botón lo manda.
 */

import { useEffect, useState } from 'react';
import {
  BONDIS,
  cortes,
  frase,
  lista,
  masLiviano,
  personaje,
  REGLAS,
  quejasDelBondi,
  quejasEn,
  siSubeAhora,
  ultimo,
  type Etapa,
  type MensajeEntrante,
  type VistaJugador,
} from '@bondi/core';
import { Bondis } from './Bondis.js';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Mesa } from './Mesa.js';
import { Pasajero } from './Pasajero.js';
import { useSonidos } from '../../tv/src/sonar.js';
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

/** La misma película que pasa la tele, para que el celu no cuente el final antes. */
function useEtapa(vista: VistaJugador): Etapa {
  const [actual, setActual] = useState<{ paso: number; etapa: Etapa }>({ paso: -1, etapa: 'sienta' });
  useEffect(() => {
    const relojes = cortes(vista.movida).map((c) =>
      setTimeout(() => setActual({ paso: vista.paso, etapa: c.etapa }), c.en),
    );
    return () => relojes.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  return actual.paso === vista.paso ? actual.etapa : cortes(vista.movida)[0]!.etapa;
}

function Segundos({ vista }: { vista: VistaJugador }) {
  const s = useSegundos(vista.restanteMs, vista.paso);
  useEffect(() => {
    if (s !== null && s > 0 && s <= 4) sonidos.tic();
  }, [s]);
  return <span className={`segundos ${s !== null && s <= 4 ? 'urgente' : ''}`}>{s}</span>;
}

interface Dicho {
  titulo: string;
  detalle: string;
  tono?: 'bien' | 'mal';
}

const quejas = (n: number) => `${n} queja${Math.abs(n) === 1 ? '' : 's'}`;

/** Qué pasaría con esta carta si subiera ahora. */
function siVa(vista: VistaJugador, carta: number): Dicho {
  const va = siSubeAhora(vista.bondis, carta);
  if (va === null) {
    return { titulo: `El ${carta} no tiene bondi`, detalle: 'Es más bajo que todos: vaciás uno, el que quieras, y te comés sus quejas.' };
  }
  const fila = vista.bondis[va.bondi]!;
  if (!va.entra) {
    const n = quejasDelBondi(vista, fila);
    return n < 0
      ? { titulo: `Serías el sexto, ¡y conviene!`, detalle: `Te descuenta ${quejas(-n)}.`, tono: 'bien' }
      : { titulo: `Serías el sexto: ${quejas(n)}`, detalle: 'Está lleno. Zafás solo si alguien lo vacía antes.', tono: 'mal' };
  }
  const lugares = REGLAS.asientos - fila.length;
  const desde = ultimo(fila) + 1;
  const quedan = lugares === 1 ? 'Queda 1 lugar' : `Quedan ${lugares} lugares`;
  return {
    titulo: `Sube detrás del ${ultimo(fila)}`,
    detalle:
      carta === desde
        ? `${quedan} y nadie se puede meter en el medio.`
        : `${quedan}. Si aparece ${carta - 1 === desde ? `el ${desde}` : `alguno del ${desde} al ${carta - 1}`}, va antes.`,
  };
}

/** Lo mismo, en dos palabras: va al pie de cada carta para compararlas sin tocarlas. */
function Pie({ vista, carta }: { vista: VistaJugador; carta: number }) {
  const va = siSubeAhora(vista.bondis, carta);
  if (va === null) return <em className="pie">vacía uno</em>;
  const fila = vista.bondis[va.bondi]!;
  if (va.entra) {
    return (
      <em className="pie pie-sube" style={{ background: BONDIS[va.bondi]!.color }}>
        tras {ultimo(fila)}
      </em>
    );
  }
  const n = quejasDelBondi(vista, fila);
  return <em className={`pie ${n < 0 ? 'pie-suerte' : 'pie-lleno'}`}>{n < 0 ? `🍀 ${n}` : `😠 +${n}`}</em>;
}

/** Lo mío en este turno, contado cuando se lo ve en la tele. */
function loMio(vista: VistaJugador, etapa: Etapa): Dicho {
  const i = vista.parada.findIndex((p) => p.asiento === vista.yo.asiento);
  const carta = vista.parada[i]?.carta ?? 0;
  const m = vista.fase === 'subir' && vista.movida?.asiento === vista.yo.asiento ? vista.movida : null;
  if (m) {
    if (m.motivo === null) return { titulo: `✓ Tu ${carta} subió`, detalle: 'Sin problemas: 0 quejas.', tono: 'bien' };
    if (etapa === 'sube') return { titulo: `Va tu ${carta}…`, detalle: m.motivo === 'lleno' ? `detrás del ${ultimo(m.bajan)}` : `al bondi ${BONDIS[m.bondi]!.nombre}` };
    if (etapa === 'lio') return { titulo: m.motivo === 'lleno' ? '¡No entra!' : '¡Se bajan todos!', detalle: m.motivo === 'lleno' ? 'Ya había cinco: sos el sexto.' : 'Te llevás sus quejas.', tono: 'mal' };
    return m.quejas < 0
      ? { titulo: `¡Te sacás ${quejas(-m.quejas)}!`, detalle: 'El capicúa trae suerte.', tono: 'bien' }
      : { titulo: `Te comés ${quejas(m.quejas)}`, detalle: `Bajaron todos y tu ${m.carta} quedó solo.`, tono: 'mal' };
  }
  if (i < vista.subidos) return { titulo: `Tu ${carta} ya subió`, detalle: 'Mirá cómo les va a los demás.' };
  return { titulo: `Tu ${carta} espera en la parada`, detalle: 'Suben de menor a mayor.' };
}

/** Sin tele, la parada también se ve acá. */
function Parada({ vista }: { vista: VistaJugador }) {
  if (vista.parada.length === 0) return null;
  return (
    <ul className="parada">
      {vista.parada.map((p, i) => (
        <li
          key={p.asiento}
          className={i < vista.subidos ? 'subio' : i === vista.subidos ? 'toca' : ''}
          style={{ '--color': personaje(p.asiento).color } as React.CSSProperties}
        >
          <span aria-hidden>{personaje(p.asiento).emoji}</span>
          <b>{p.carta}</b>
        </li>
      ))}
    </ul>
  );
}

function Viaje({ vista, mandar, sinTele, etapa }: { vista: VistaJugador; mandar: Mandar; sinTele: boolean; etapa: Etapa }) {
  const { cartas, elegida, firme, asiento } = vista.yo;
  const ultimoTurno = vista.turno === vista.turnos;
  const eligiendo = vista.fase === 'elegir' && !ultimoTurno;
  const meTocaVaciar = vista.fase === 'bajar' && vista.elige === asiento;

  // Se levanta al toque, sin esperar la respuesta del servidor.
  const [tocada, setTocada] = useState<number | null>(null);
  useEffect(() => setTocada(null), [vista.mano, vista.turno]);
  const carta = eligiendo ? (tocada ?? elegida) : null;
  const mandada = firme && carta === elegida;

  const dicho: Dicho = meTocaVaciar
    ? { titulo: '¿Qué bondi vaciás?', detalle: `Tu ${vista.parada[vista.subidos]!.carta} es más bajo que todos. Te comés las quejas del que elijas.`, tono: 'mal' }
    : vista.fase === 'elegir'
      ? ultimoTurno
        ? { titulo: 'Te queda uno', detalle: 'Va derecho a la parada.' }
        : carta === null
          ? { titulo: '¿A quién mandás?', detalle: 'Abajo de cada uno dice detrás de quién sube.' }
          : siVa(vista, carta)
      : vista.fase === 'mano'
        ? { titulo: vista.vale > 1 ? '¡Hora pico!' : 'Estos son tus pasajeros', detalle: vista.vale > 1 ? 'Cada queja vale doble.' : 'Mandás uno por turno.' }
        : sinTele
          ? (({ titulo, texto }) => ({ titulo, detalle: texto }))(frase(vista, etapa))
          : loMio(vista, etapa);

  const liviano = masLiviano(vista.bondis);

  return (
    <>
      <div className={`pregunta ${dicho.tono ?? ''}`}>
        <p>
          <strong>{dicho.titulo}</strong>
          {dicho.detalle}
        </p>
        {(eligiendo || meTocaVaciar) && <Segundos vista={vista} />}
      </div>
      <Bondis
        vista={vista}
        etapa={etapa}
        carta={carta}
        elegir={meTocaVaciar ? (bondi) => mandar({ t: 'vaciar', bondi }) : undefined}
      />
      {meTocaVaciar && (
        <p className="consejo">
          El que menos quejas tiene es el <strong>{BONDIS[liviano]!.nombre}</strong>.
        </p>
      )}
      {sinTele && <Parada vista={vista} />}
      <ul className={`mano ${eligiendo ? '' : 'mano-quieta'}`}>
        {cartas.map((n) => (
          <li key={n}>
            <button
              type="button"
              disabled={!eligiendo}
              className={`carta ${carta === n ? 'levantada' : ''} ${mandada && carta !== n ? 'descartada' : ''}`}
              onClick={() => {
                setTocada(n);
                // Todavía sin confirmar: si se acaba el tiempo, va esta.
                if (n !== elegida) mandar({ t: 'pasajero', carta: n, firme: false });
              }}
            >
              <Pasajero n={n} vale={vista.vale} />
              {eligiendo && <Pie vista={vista} carta={n} />}
            </button>
          </li>
        ))}
      </ul>
      {sinTele && !eligiendo && <Mesa vista={vista} etapa={etapa} />}
      {eligiendo && (
        <div className="acciones">
          <button
            type="button"
            className={`grande ${mandada ? 'secundario' : ''}`}
            disabled={carta === null || mandada}
            onClick={() => carta !== null && mandar({ t: 'pasajero', carta, firme: true })}
          >
            {carta === null ? 'elegí un pasajero' : mandada ? `✓ va el ${carta}` : `mandar el ${carta}`}
            {mandada && <small>podés cambiarlo mientras eligen los demás</small>}
          </button>
        </div>
      )}
    </>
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
        <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🤬' : '🚌'}</span>
        <p className="estado-titulo">{titulo}</p>
        <p>{f.puesto === 1 && ganadores.length === 1 ? 'Nadie juntó menos quejas.' : `Saliste ${f.puesto}º de ${f.de}`}</p>
      </div>
      <Mesa vista={vista} etapa="sienta" />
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
  const yo = vista.jugadores[vista.yo.asiento]!;
  const etapa = useEtapa(vista);
  useSonidos(vista, etapa);
  const mias = quejasEn(vista, yo, etapa);

  // Que el teléfono avise cuando hay que decidir algo, y cuando me como un bondi.
  const meToca = (vista.fase === 'elegir' && vista.turno < vista.turnos) || (vista.fase === 'bajar' && vista.elige === yo.asiento);
  const meLaComi = etapa === 'lio' && vista.movida?.asiento === yo.asiento;
  useEffect(() => {
    if (meToca) navigator.vibrate?.(50);
  }, [meToca, vista.paso]);
  useEffect(() => {
    if (meLaComi) navigator.vibrate?.([90, 60, 90, 60, 160]);
  }, [meLaComi]);

  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };
  const puntaje = (
    <span className="mi-oro">
      😠 {mias}
      <small>{vista.fase === 'intro' || vista.fase === 'final' ? 'quejas' : `quejas · turno ${vista.turno}/${vista.turnos}`}</small>
    </span>
  );
  const puesto = 1 + vista.jugadores.filter((j) => j.quejas < yo.quejas).length;

  return (
    <Marco ficha={ficha} derecha={
        <>
          {puntaje}
          {sinTele && <BotonSonido />}
          {vista.fase !== 'final' && <Abandonar mandar={mandar} />}
        </>
      } clase={`${sinTele ? 'sin-tele' : ''} ${vista.vale > 1 && vista.fase !== 'final' ? 'hora-pico' : ''}`}>
      {meToca && <div key={vista.paso} className="destello" aria-hidden />}
      {vista.fase === 'intro' ? (
        <div className="estado">
          <span className="estado-icono">{ficha.emoji}</span>
          <p className="estado-titulo">Sos este</p>
          {sinTele ? (
            <ul className="reglas-celu">
              <li>
                🤳 En cada turno mandás <strong>un pasajero</strong>. Todos a la vez.
              </li>
              <li>
                🚌 El cartel de cada bondi dice <strong>qué números suben</strong>.
              </li>
              <li>
                😡 Entran cinco. <strong>El sexto se come las quejas</strong> de todos.
              </li>
            </ul>
          ) : (
            <p className="mira-la-tele">📺 Mirá la tele: ahí se explica.</p>
          )}
          <p>
            <strong>Gana quien junta menos quejas.</strong> El <strong>?</strong> tiene todas las reglas.
          </p>
        </div>
      ) : vista.fase === 'final' && vista.final ? (
        <Final vista={vista} mandar={mandar} />
      ) : vista.fase === 'tabla' ? (
        <>
          <div className="estado">
            <p className="estado-titulo">Vas {puesto}º</p>
            <p>{vista.mano < vista.manos ? 'Ahora viene la hora pico: vale doble.' : 'Se terminó. A ver quién ganó…'}</p>
          </div>
          <Mesa vista={vista} etapa="sienta" />
        </>
      ) : (
        <Viaje vista={vista} mandar={mandar} sinTele={sinTele} etapa={etapa} />
      )}
    </Marco>
  );
}
