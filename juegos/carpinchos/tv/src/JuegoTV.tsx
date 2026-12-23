/**
 * La carrera. Arriba, el relator; al medio, la pista; abajo, a cuánto paga cada
 * carpincho y la tribuna con las monedas. Una sola cosa se mueve por vez.
 */

import { useEffect, useRef, useState } from 'react';
import {
  CARPINCHOS,
  REGLAS,
  TODOS,
  lista,
  nombreCarpincho,
  orden,
  personaje,
  type JugadorId,
  type JugadorVista,
  type Toma,
  type VistaTV,
} from '@carpinchos/core';
import { Carpincho } from './Carpincho.js';
import { Confeti, useContado } from './efectos.js';
import { usePelicula } from './pelicula.js';
import { Charco, PistaTV, Torre } from './Pista.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

const nombreDe = (vista: VistaTV, id: JugadorId) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';

/** Alguien acaba de tirar algo: se dice un rato y se olvida. */
function useTrampaNueva(vista: VistaTV): string | null {
  const cuantas = useRef(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const n = vista.trampas.length;

  useEffect(() => {
    const nueva = n > cuantas.current ? vista.trampas.at(-1) : undefined;
    cuantas.current = n;
    if (nueva === undefined) return;
    sonidos.trampa();
    setAviso(`${nombreDe(vista, nueva.de)} ${nueva.tipo === 'barro' ? '🟤 tiró barro' : '🌿 plantó pasto'} en la ${nueva.casilla}`);
    const reloj = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(reloj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  return aviso;
}

function Reloj({ segundos }: { segundos: number | null }) {
  return (
    <span className={`reloj ${segundos !== null && segundos <= 4 ? 'reloj-urgente' : ''}`}>
      {segundos === null ? '' : Math.ceil(segundos)}
    </span>
  );
}

function Dado({ dado }: { dado: NonNullable<Toma['dado']> }) {
  return (
    <span
      key={String(dado.valor)}
      className={`dado ${dado.valor === null ? 'dado-rueda' : 'dado-quieto'}`}
      style={{ background: CARPINCHOS[dado.de]!.color }}
    >
      {dado.valor ?? '?'}
    </span>
  );
}

function Cartel({ vista, toma, segundos }: { vista: VistaTV; toma: Toma; segundos: number | null }) {
  const aviso = useTrampaNueva(vista);

  if (vista.fase === 'apostar' && !vista.abierta) {
    const dados = vista.dados.filter((d) => d === null).length;
    return (
      <div className="cartel">
        <p className="cartel-titulo">¡Nadie alcanza a {nombreCarpincho(vista.pagos.findIndex((p) => p > 0))}!</p>
        <p className="cartel-texto">
          {aviso ?? `La vuelta ya es suya · ${dados === 1 ? 'falta correr 1' : `faltan correr ${dados}`}`}
        </p>
      </div>
    );
  }

  if (vista.fase === 'favorito' || vista.fase === 'apostar') {
    const faltan = vista.jugadores.filter((j) => !j.eligio && (vista.fase === 'favorito' || (j.quedan > 0 && !j.dormido)));
    const dados = vista.dados.filter((d) => d === null).length;
    const alguienPuede = vista.fase === 'favorito' || vista.jugadores.some((j) => !j.bot && j.quedan > 0);
    return (
      <div className="cartel cartel-elegir">
        {alguienPuede && <Reloj segundos={segundos} />}
        <div>
          <p className="cartel-titulo">
            {vista.fase === 'favorito' ? '¿Por quién hinchás?' : '¿Quién termina la vuelta adelante?'}
          </p>
          <p className="cartel-texto">
            {aviso ??
              `${vista.fase === 'favorito' ? 'Elegí en el celu' : dados === 1 ? '¡Último dado!' : `Faltan ${dados} dados`}${
                faltan.length === 0 ? '' : ` · ${faltan.length > 2 ? `deciden ${faltan.length}` : `decide${faltan.length > 1 ? 'n' : ''} ${lista(faltan.map((j) => j.nombre))}`}`
              }`}
          </p>
        </div>
      </div>
    );
  }

  if (vista.fase === 'cobrar') {
    const primero = nombreCarpincho(vista.orden[0]!);
    const cobran = vista.jugadores.filter((j) => j.cobro.fichas > 0);
    const hinchas = vista.jugadores.filter((j) => j.favorito === vista.orden[0]);
    return (
      <div className="cartel">
        <p className="cartel-titulo">{vista.llego ? `🏆 ¡Ganó ${primero}!` : `${primero} terminó la vuelta adelante`}</p>
        <p className="cartel-texto">
          {vista.llego && hinchas.length > 0
            ? `Lo alentaron ${lista(hinchas.map((j) => j.nombre))}: +${REGLAS.favoritoPrimero}`
            : cobran.length === 0
              ? 'Nadie le puso una ficha'
              : cobran.length > 3
                ? `Cobran ${cobran.length} de ${vista.jugadores.length}`
                : `Cobra${cobran.length > 1 ? 'n' : ''} ${lista(cobran.map((j) => `${j.nombre} +${j.cobro.fichas}`))}`}
        </p>
      </div>
    );
  }

  return (
    <div className="cartel cartel-relato">
      {toma.dado && <Dado dado={toma.dado} />}
      <p className="cartel-titulo" key={toma.frase}>
        {toma.frase}
      </p>
    </div>
  );
}

/** Los cinco, en el orden de la carrera: qué paga cada uno y quién le puso fichas. */
function Tablero({ vista, toma }: { vista: VistaTV; toma: Toma }) {
  const puestos = toma.lista ? vista.orden : orden(vista.antes);
  const cobrando = vista.fase === 'cobrar';
  return (
    <ul className="tablero">
      {TODOS.map((c) => {
        const i = puestos.indexOf(c);
        const paga = vista.pagos[c]!;
        const rodando = toma.dado?.de === c && toma.dado.valor === null;
        const dado = rodando || (!toma.lista && toma.dado === null && vista.movidas[0]?.carpincho === c) ? null : vista.dados[c];
        const fichas = vista.jugadores.flatMap((j) => j.fichas.filter((f) => f.carpincho === c).map((f, k) => ({ j, f, k })));
        return (
          <li
            key={c}
            className={`apuesta ${cobrando ? (i === 0 ? 'apuesta-gana' : 'apuesta-pierde') : ''}`}
            style={{ '--lugar': i, '--color': CARPINCHOS[c]!.color } as React.CSSProperties}
          >
            <span className="apuesta-puesto">{i + 1}º</span>
            <span className="apuesta-cara">
              <Carpincho quien={c} cara />
            </span>
            <span className="apuesta-nombre">{nombreCarpincho(c)}</span>
            <span className={`apuesta-dado ${dado === null ? 'pendiente' : ''}`} title={dado === null ? 'le falta tirar' : 'ya tiró'}>
              {dado ?? '🎲'}
            </span>
            <span className={`apuesta-paga ${vista.abierta ? '' : 'cerrada'}`}>
              {cobrando ? null : paga > 0 ? (
                <>
                  <small>paga</small> {paga}
                </>
              ) : (
                <small>ya no llega</small>
              )}
            </span>
            <span className={`apuesta-fichas ${fichas.length > 14 ? 'fichas-montones' : fichas.length > 6 ? 'fichas-muchas' : ''}`}>
              {fichas.map(({ j, f, k }) => (
                <span key={`${j.id}-${k}`} className="ficha" style={{ '--color': personaje(j.asiento).color } as React.CSSProperties}>
                  {personaje(j.asiento).emoji}
                  <b>{f.paga}</b>
                </span>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Un salto en la tribuna por cada grito que llega del celu. */
function Gritos({ cuantos, favorito }: { cuantos: number; favorito: number }) {
  const [vivos, setVivos] = useState<number[]>([]);
  const visto = useRef(cuantos);

  useEffect(() => {
    if (cuantos <= visto.current) {
      visto.current = cuantos;
      return;
    }
    visto.current = cuantos;
    sonidos.aliento();
    setVivos((v) => [...v.slice(-7), cuantos]);
    const reloj = setTimeout(() => setVivos((v) => v.filter((x) => x > cuantos)), 1300);
    return () => clearTimeout(reloj);
  }, [cuantos]);

  return (
    <>
      {vivos.map((n) => (
        <span key={n} className="grito" style={{ '--x': ((n * 37) % 100) / 100 } as React.CSSProperties} aria-hidden>
          <Carpincho quien={favorito} cara />
        </span>
      ))}
    </>
  );
}

function Hincha({ vista, j, toma }: { vista: VistaTV; j: JugadorVista; toma: Toma }) {
  const p = personaje(j.asiento);
  // El peaje se cobra cuando pisan la trampa, no antes.
  const peaje = !toma.lista && vista.movidas[0]?.trampa?.de === j.id ? REGLAS.peaje : 0;
  const monedas = useContado(j.monedas - peaje);
  const primero = j.monedas > 0 && j.monedas === Math.max(...vista.jugadores.map((x) => x.monedas));
  const alienta = j.favorito !== null && toma.saltan.includes(j.favorito);
  const gano = j.cobro.fichas + j.cobro.favorito;
  return (
    <li className={`hincha ${alienta ? 'alienta' : ''} ${j.conectado ? '' : 'ausente'}`} style={{ '--color': p.color } as React.CSSProperties}>
      {j.favorito !== null && <Gritos cuantos={j.aliento} favorito={j.favorito} />}
      <span className="hincha-emoji">{p.emoji}</span>
      {j.favorito !== null && (
        <span className="hincha-favorito" title={`hincha de ${nombreCarpincho(j.favorito)}`}>
          <Carpincho quien={j.favorito} cara />
        </span>
      )}
      <span className="hincha-nombre">
        {primero && '👑'} {j.nombre}
      </span>
      <strong className="hincha-monedas">{monedas}</strong>
      <span className="hincha-fichas" aria-label={`le quedan ${j.quedan} fichas`}>
        {Array.from({ length: REGLAS.fichas }, (_, i) => (
          <i key={i} className={i < j.quedan ? 'llena' : ''} />
        ))}
        {vista.abierta && !j.bot && (j.eligio ? <em>✓</em> : j.dormido && <em>💤</em>)}
      </span>
      {vista.fase === 'cobrar' && gano > 0 && (
        <span className="hincha-gana" aria-hidden>
          +{gano}
        </span>
      )}
    </li>
  );
}

function Intro() {
  return (
    <div className="velo">
      <h2 className="intro-titulo">Cómo se juega</h2>
      <ol className="reglas reglas-intro">
        <li>
          <span>🎲</span>
          <p>
            <strong>En cada vuelta corren los cinco,</strong> una vez cada uno y en cualquier orden.
          </p>
        </li>
        <li>
          <Torre />
          <p>
            <strong>Si uno cae sobre otro, se le sube.</strong> El de abajo los lleva; el de arriba va ganando.
          </p>
        </li>
        <li>
          <span>🪙</span>
          <p>
            <strong>Antes de cada dado, apostá en el celu</strong> quién termina la vuelta adelante.
          </p>
        </li>
        <li>
          <span>📈</span>
          <p>
            <strong>El puntero paga poco</strong> y el que viene atrás, mucho. Si no acertás, no cobrás.
          </p>
        </li>
        <li>
          <span className="regla-charco">
            <Charco tipo="barro" />
          </span>
          <p>
            <strong>Una trampa por vuelta:</strong> barro para frenar o pasto para adelantar.
          </p>
        </li>
      </ol>
      <p className="intro-pie">Gana quien junte más monedas cuando alguien cruce la meta.</p>
    </div>
  );
}

function Desfile({ vista, segundos }: { vista: VistaTV; segundos: number | null }) {
  const faltan = vista.jugadores.filter((j) => !j.eligio);
  return (
    <div className="velo velo-desfile">
      <div className="cartel cartel-elegir">
        <Reloj segundos={segundos} />
        <div>
          <p className="cartel-titulo">¿Por quién hinchás?</p>
          <p className="cartel-texto">
            Si gana la carrera cobrás {REGLAS.favoritoPrimero}. Si sale segundo, {REGLAS.favoritoSegundo}.
          </p>
        </div>
      </div>
      <ul className="desfile">
        {TODOS.map((c) => (
          <li key={c} style={{ '--color': CARPINCHOS[c]!.color, '--i': c } as React.CSSProperties}>
            <Carpincho quien={c} />
            <strong>{nombreCarpincho(c)}</strong>
            <small>{CARPINCHOS[c]!.lema}</small>
          </li>
        ))}
      </ul>
      <p className="desfile-pie">
        {faltan.length === 0 ? 'Ya eligieron todos' : `Elegí en tu celu · ${faltan.length === 1 ? 'falta' : 'faltan'} ${lista(faltan.map((j) => j.nombre))}`}
      </p>
    </div>
  );
}

function Final({ vista }: { vista: VistaTV }) {
  const f = vista.final!;
  const ganadores = f.ranking.filter((p) => p.puesto === 1).map((p) => nombreDe(vista, p.jugador));
  return (
    <div className="velo">
      {/* Cuando el ganador ya entró: es el último del podio. */}
      <Confeti desdeMs={(f.ranking.length - 1) * 400 + 200} />
      <h2 className="final-titulo">{ganadores.length === 1 ? `¡Ganó ${ganadores[0]}!` : `Empate: ${lista(ganadores)}`}</h2>
      <p className="final-carrera">
        {vista.orden.map((c, i) => (
          <span key={c}>
            {i + 1}º <Carpincho quien={c} cara /> {nombreCarpincho(c)}
          </span>
        ))}
      </p>
      <ol className="podio">
        {f.ranking.map((p, i) => {
          const j = vista.jugadores.find((x) => x.id === p.jugador)!;
          return (
            <li
              key={p.jugador}
              className={p.puesto === 1 ? 'primero' : ''}
              style={{ animationDelay: `${(f.ranking.length - 1 - i) * 400}ms` }}
            >
              <span>{p.puesto}º</span>
              <span>{personaje(j.asiento).emoji}</span>
              <span className="podio-nombre">{j.nombre}</span>
              <strong>{p.total}</strong>
            </li>
          );
        })}
      </ol>
      <ul className="premios">
        {f.premios.map((p) => (
          <li key={p.titulo}>
            <strong>{p.titulo}</strong>
            <span>{p.nombre}</span>
            <small>{p.detalle}</small>
          </li>
        ))}
      </ul>
      <p className="final-pie">
        {f.voto.otraVez.length === 0
          ? '¿Otra? Elijan en el celu: revancha o volver a la sala.'
          : `Quieren otra: ${lista(f.voto.otraVez.map((id) => nombreDe(vista, id)))}${
              f.voto.faltan.length > 0 ? ` · ${f.voto.faltan.length === 1 ? 'falta 1' : `faltan ${f.voto.faltan.length}`}` : ''
            }`}
      </p>
    </div>
  );
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  const segundos = useRestante(vista.restanteMs, vista.paso);
  const entero = segundos === null ? null : Math.ceil(segundos);
  const eligiendo = vista.fase === 'favorito' || (vista.abierta && vista.jugadores.some((j) => !j.bot && j.quedan > 0));
  const toma = usePelicula(vista);

  useEffect(() => {
    if (eligiendo && entero !== null && entero <= 4 && entero > 0) sonidos.tic();
  }, [eligiendo, entero]);

  useEffect(() => {
    if (vista.fase === 'largada') sonidos.largada();
    if (vista.fase === 'cobrar') {
      const cobran = vista.jugadores.filter((j) => j.cobro.fichas + j.cobro.favorito > 0).length;
      for (let i = 0; i < Math.min(5, cobran); i++) sonidos.moneda(0.5 + i * 0.13);
    }
    if (vista.fase === 'final') sonidos.meta();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  return (
    <div className="juego">
      <header className="barra">
        <h1>Gran Premio Carpincho</h1>
        <span className="turno">
          {vista.vuelta > 0 && `vuelta ${vista.vuelta}`}
          {codigo && <small> · sala {codigo}</small>}
        </span>
      </header>
      <Cartel vista={vista} toma={toma} segundos={segundos} />
      <PistaTV vista={vista} toma={toma} />
      <Tablero vista={vista} toma={toma} />
      <ul className="tribuna" style={{ '--n': vista.jugadores.length } as React.CSSProperties}>
        {vista.jugadores.map((j) => (
          <Hincha key={j.id} vista={vista} j={j} toma={toma} />
        ))}
      </ul>
      {vista.fase === 'cobrar' && vista.llego && <Confeti desdeMs={0} />}
      {vista.fase === 'intro' && <Intro />}
      {vista.fase === 'favorito' && <Desfile vista={vista} segundos={segundos} />}
      {vista.fase === 'final' && vista.final && <Final vista={vista} />}
    </div>
  );
}
