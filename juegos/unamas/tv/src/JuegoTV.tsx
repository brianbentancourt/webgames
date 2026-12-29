/**
 * La mesa. Arriba una sola frase, abajo un renglón por persona con sus cartas.
 * Lo que pasó en un reparto viene en orden: cada cosa aparece con su demora.
 */

import { useEffect, useState } from 'react';
import {
  ATAQUES,
  REGLAS,
  cierreDeRonda,
  cuentaDe,
  demorasEnPantalla,
  hastaAhora,
  noticia,
  numeros,
  personaje,
  rastro,
  vieneDe,
  type Ataque,
  type JugadorId,
  type JugadorVista,
  type VistaTV,
} from '@unamas/core';
import { Carta } from './Carta.js';
import { Confeti, Contado, ContadoTrasLaCarta, TrasLaCarta } from './efectos.js';
import type { Reacciones } from './reacciones.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';
import { volarAtaque } from './vuelos.js';

/** Cruza una pantalla entera: más despacio que en el celu, para que se siga con la vista. */
const ATAQUE_MS = 650;

/** Lo que tarda en entrar cada puesto, del último al primero. */
const PUESTO_MS = 400;

const nombreDe = (vista: VistaTV, id: JugadorId) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?';

const lista = (n: string[]) => (n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);

/** Cuántos eventos del reparto ya "pasaron" en la pantalla. */
function useRevelados(vista: VistaTV): number {
  const [hasta, setHasta] = useState({ paso: -1, n: 0 });
  useEffect(() => {
    const relojes = demorasEnPantalla(vista).map((ms, i) => setTimeout(() => setHasta({ paso: vista.paso, n: i + 1 }), ms));
    return () => relojes.forEach(clearTimeout);
    // Un reparto es un paso: la misma vista repetida no vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  return hasta.paso === vista.paso ? hasta.n : 0;
}

function Cartel({ vista, segundos, revelados }: { vista: VistaTV; segundos: number | null; revelados: number }) {
  const reloj = (
    <span className={`reloj ${segundos !== null && segundos <= 4 ? 'reloj-urgente' : ''}`}>
      {segundos === null ? '' : Math.ceil(segundos)}
    </span>
  );

  if (vista.fase === 'elegir' || vista.fase === 'apuntar') {
    const humanos = vista.jugadores.filter((j) => !j.bot && j.situacion === 'jugando' && !j.eligio);
    // Una carta se explica cuando sale. Si apuntan varios a la vez, alcanza con quién tiene cuál.
    const tiran = [...new Set(vista.apuntando.map((p) => p.de))];
    const tiene = (id: JugadorId) => vista.apuntando.filter((p) => p.de === id).map((p) => ATAQUES[p.tipo]);
    const solo = tiran.length === 1 ? tiran[0]! : null;
    return (
      <div className="cartel cartel-elegir">
        {reloj}
        <div>
          <p className="cartel-titulo">
            {vista.fase === 'elegir'
              ? '¿Una más o te plantás?'
              : `${solo ? `${nombreDe(vista, solo)} elige` : `${tiran.length} eligen`} a quién tirarle`}
          </p>
          <p className="cartel-texto">
            {vista.fase === 'apuntar'
              ? solo
                ? [...new Set(tiene(solo))].map((a) => `${a.icono} ${a.regla}`).join(' · ')
                : tiran.map((id) => `${nombreDe(vista, id)} ${tiene(id).map((a) => a.icono).join('')}`).join(' · ')
              : humanos.length === 0
                ? 'deciden los demás'
                : humanos.length > 2
                  ? `faltan ${humanos.length}`
                  : `falta${humanos.length > 1 ? 'n' : ''} ${lista(humanos.map((j) => j.nombre))}`}
          </p>
        </div>
      </div>
    );
  }

  if (vista.fase === 'resumen') {
    const { ronda, carrera } = cierreDeRonda(vista.jugadores, vista.meta);
    const acertaron = vista.jugadores.filter((j) => j.apuesta?.acerto).map((j) => j.nombre);
    return (
      <div className="cartel">
        <p className="cartel-titulo">{ronda}</p>
        <p className="cartel-texto">{carrera}</p>
        {acertaron.length > 0 && (
          <p className="cartel-texto">
            🎯 {acertaron.length > 3 ? `Acertaron ${acertaron.length}` : `${acertaron.length > 1 ? 'Acertaron' : 'Acertó'} ${lista(acertaron)}`}: +{REGLAS.apuesta}
          </p>
        )}
      </div>
    );
  }

  const lineas = vista.eventos.slice(0, revelados).flatMap((e) => noticia(e, (id) => nombreDe(vista, id)) ?? []);
  return (
    <div className="cartel cartel-noticias" key={vista.paso}>
      {lineas.length === 0 ? (
        <p className="cartel-titulo">{vista.ronda === 0 ? '¡Una más! Miren su celu.' : 'Van las cartas…'}</p>
      ) : (
        lineas
          .map((texto, i) => (
            <p key={i} className="noticia">
              {texto}
            </p>
          ))
          .slice(-3)
      )}
    </div>
  );
}

/** La cara de alguien y, encima, lo que acaba de mandar. */
function Cara({ j, reaccion, clase = '' }: { j: JugadorVista; reaccion: Reacciones[string]; clase?: string }) {
  return (
    <span className={`cara ${clase}`}>
      {personaje(j.asiento).emoji}
      {reaccion && (
        <span key={reaccion.n} className="globo">
          {reaccion.cual}
        </span>
      )}
    </span>
  );
}

function Fila({ vista, j, reaccion }: { vista: VistaTV; j: JugadorVista; reaccion: Reacciones[string] }) {
  const p = personaje(j.asiento);
  const quemado = j.situacion === 'quemado';
  const plantado = j.situacion === 'plantado';
  const ultima = j.mano.at(-1);
  const primero = j.total > 0 && j.total === Math.max(...vista.jugadores.map((x) => x.total));
  const suma = cuentaDe(j.mano);
  const apretada = vista.jugadores.length > 5;
  const conSuma = !quemado && suma.includes(' ') && !apretada;
  // Mientras la tele todavía lo muestra jugando, su apuesta se adelantaría.
  const apuesta = j.situacion === 'jugando' ? null : j.apuesta;
  // Se desliza en vez de cambiar de ancho: así no se recalcula la pantalla en cada cuadro.
  const hasta = (puntos: number) => ({ transform: `translateX(${Math.min(100, (puntos / vista.meta) * 100) - 100}%)` });
  const golpe = j.golpe && rastro(j.golpe, j.id, (id) => nombreDe(vista, id));

  return (
    <li
      data-jugador={j.id}
      className={`fila fila-${j.situacion} ${j.golpe?.tipo === 'hielo' ? 'fila-congelada' : ''} ${j.conectado ? '' : 'fila-ausente'}`}
      style={{ '--color': p.color } as React.CSSProperties}
    >
      {j.golpe && (
        // La clave hace que el segundo ataque de la ronda también se note.
        <span key={`${j.golpe.tipo}-${j.golpe.de}`} className={`golpe golpe-${j.golpe.tipo}`} aria-hidden />
      )}
      <Cara j={j} reaccion={reaccion} clase="fila-emoji blanco-vuelo" />
      <span className="fila-nombre">
        <span className="fila-quien">
          {primero && '👑 '}
          {j.nombre}
          {j.bot && <small> bot</small>}
        </span>
        {vista.fase === 'elegir' && j.eligio && !j.bot && <em> ✓</em>}
        {/* Abajo de las cartas no entra: se montaría sobre la fila siguiente. */}
        {apuesta && (
          <small className="fila-apuesta">
            {' '}
            {/* El resultado va antes del nombre, que es lo que se corta si no entra. */}
            🎯 {apuesta.acerto !== null && (apuesta.acerto ? `+${REGLAS.apuesta} · ` : '✗ ')}
            {apuesta.a === null ? 'nadie más' : nombreDe(vista, apuesta.a)}
          </small>
        )}
        {apretada && j.golpe && !apuesta && (
          <small className="fila-golpe">
            {' '}
            {ATAQUES[j.golpe.tipo].icono} {j.golpe.de === j.id ? 'propio' : `de ${nombreDe(vista, j.golpe.de)}`}
          </small>
        )}
      </span>
      <span className="fila-medio">
      <span className="fila-cartas">
        {/* Cuántas son, para que se solapen en abanico cuando no entran. */}
        <span className="naipes" style={{ '--n': j.mano.length } as React.CSSProperties}>
          {j.mano.map((c, i) => (
            <Carta
              key={c.id}
              carta={c}
              repetida={quemado && ultima?.tipo === 'numero' && c.tipo === 'numero' && c.n === ultima.n}
              tensa={numeros(j.mano.slice(0, i)).length > 0}
              girando={j.golpe?.tipo === 'remolino'}
              desde={vieneDe(vista.eventos, j.id, c)}
            />
          ))}
        </span>
        {(quemado || plantado) && (
          <span key={j.situacion} className="sello">
            {quemado ? '🔥 afuera' : j.golpe?.tipo === 'hielo' ? `🧊 guarda ${j.puntos}` : `✋ guarda ${j.puntos}`}
          </span>
        )}
      </span>
      {(conSuma || (golpe && !apretada)) && (
        <span className="fila-suma">
          {conSuma && (
            <>
              <TrasLaCarta valor={suma} /> = <strong><TrasLaCarta valor={j.puntos} /></strong>
            </>
          )}
          {conSuma && golpe && ' · '}
          {!apretada && golpe}
        </span>
      )}
      </span>
      <span className="fila-ronda">
        <small>ronda</small>
        <strong>
          {quemado ? 0 : <>+<ContadoTrasLaCarta valor={j.puntos} /></>}
        </strong>
      </span>
      <span className="fila-total">
        <small>total</small>
        <strong className={vista.fase === 'resumen' && plantado ? 'late' : ''}>
          <Contado valor={j.total} />
        </strong>
        {vista.fase === 'resumen' && plantado && j.puntos > 0 && (
          <span className="vuela" aria-hidden>
            +{j.puntos}
          </span>
        )}
        <span className="barra-meta">
          {/* Rayado, lo que está en juego: se llena cuando se guarda. */}
          <span className="barra-juego" style={hasta(j.total + (vista.fase === 'resumen' ? 0 : j.puntos))} />
          <span style={hasta(j.total)} />
        </span>
      </span>
    </li>
  );
}

function Final({ vista, reacciones }: { vista: VistaTV; reacciones: Reacciones }) {
  const f = vista.final!;
  const ganadores = f.ranking.filter((p) => p.puesto === 1).map((p) => nombreDe(vista, p.jugador));
  // Quién ganó se dice cuando ya entraron todos los puestos.
  const alFinal = (f.ranking.length - 1) * PUESTO_MS + 200;
  return (
    <div className="velo">
      <Confeti desdeMs={alFinal} />
      <h2 className="final-titulo" style={{ animationDelay: `${alFinal}ms` }}>{ganadores.length === 1 ? `¡Ganó ${ganadores[0]}!` : `Empate: ${lista(ganadores)}`}</h2>
      <ol className="podio">
        {f.ranking.map((p, i) => {
          const j = vista.jugadores.find((x) => x.id === p.jugador)!;
          return (
            <li
              key={p.jugador}
              className={p.puesto === 1 ? 'primero' : ''}
              style={{ animationDelay: `${(f.ranking.length - 1 - i) * PUESTO_MS}ms` }}
            >
              <span>{p.puesto}º</span>
              <Cara j={j} reaccion={reacciones[j.id]} />
              <span className="podio-nombre">{j.nombre}</span>
              <strong>{p.total}</strong>
            </li>
          );
        })}
      </ol>
      <ul className="premios" style={{ animationDelay: `${alFinal + 500}ms` }}>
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

export function JuegoTV({ vista, codigo, reacciones }: { vista: VistaTV; codigo: string | null; reacciones: Reacciones }) {
  const segundos = useRestante(vista.restanteMs, vista.paso);
  const entero = segundos === null ? null : Math.ceil(segundos);
  const eligiendo = vista.fase === 'elegir' || vista.fase === 'apuntar';
  const revelados = useRevelados(vista);
  const mesa = hastaAhora(vista, revelados);

  useEffect(() => {
    if (revelados > 0) volarAtaque(vista.eventos[revelados - 1], ATAQUE_MS);
    // Cada cosa del reparto vuela una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso, revelados]);

  useEffect(() => {
    if (eligiendo && entero !== null && entero <= 4 && entero > 0) sonidos.tic();
  }, [eligiendo, entero]);

  useEffect(() => {
    const demoras = demorasEnPantalla(vista);
    vista.eventos.forEach((e, i) => {
      const en = demoras[i]! / 1000;
      if (e.t === 'carta') sonidos.carta(en);
      else if (e.t === 'quemado') sonidos.quemado(en);
      else if (e.t === 'hielo') sonidos.hielo(en);
      else if (e.t === 'mosquito') sonidos.mosquito(en);
      else if (e.t === 'mapache') sonidos.mapache(en);
      else if (e.t === 'completo') sonidos.completo(en);
      else if (e.t === 'planta') sonidos.planta(en);
    });
    if (vista.fase === 'final') sonidos.completo();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  return (
    <div className="juego">
      <header className="barra">
        <h1>¡Una más!</h1>
        <span className="turno">
          {vista.ronda > 0 && `ronda ${vista.ronda} · quedan ${vista.quedan} cartas`}
          {codigo && <small> · sala {codigo}</small>}
        </span>
      </header>
      {vista.fase !== 'final' && vista.fase !== 'intro' && (
        <div className="mazo" aria-hidden>
          <span>🃏</span>
        </div>
      )}
      {vista.fase !== 'final' && vista.fase !== 'intro' && <Cartel vista={vista} segundos={segundos} revelados={revelados} />}
      <ul
        className={`filas ${vista.jugadores.length > 5 || matchMedia('(orientation: portrait)').matches ? 'filas-dos' : ''} ${vista.jugadores.length <= 4 ? 'filas-grandes' : ''}`}
      >
        {mesa.jugadores.map((j) => (
          <Fila key={j.id} vista={mesa} j={j} reaccion={reacciones[j.id]} />
        ))}
      </ul>
      {vista.fase === 'intro' && (
        <div className="velo">
          <h2 className="intro-titulo">Cómo se juega</h2>
          <div className="intro-cuerpo">
            <ol className="reglas reglas-intro">
              <li>
                <span>🃏</span>
                <strong>En tu celu:</strong> pedís otra carta o te plantás. Todos a la vez.
              </li>
              <li>
                <span>➕</span>
                <strong>Tus cartas suman:</strong> un 7, un 9 y un 4 son 20 puntos.
              </li>
              <li>
                <span>🔥</span>
                <strong>Si te sale un número que ya tenés,</strong> esa ronda hacés 0.
              </li>
              <li>
                <span>✋</span>
                <strong>Plantándote</strong> guardás los puntos. Gana el primero en llegar a {vista.meta}.
              </li>
              <li>
                <span>🌈</span>
                <strong>{REGLAS.distintos} números distintos:</strong> {REGLAS.premioCompleto} puntos de regalo.
              </li>
            </ol>
            <section className="intro-ataques">
              <h3>Para tirarle a alguien</h3>
              <ul>
                {(Object.keys(ATAQUES) as Ataque[]).map((tipo) => (
                  <li key={tipo}>
                    <Carta carta={{ id: 0, tipo }} />
                    <p>
                      <strong>{ATAQUES[tipo].nombre}</strong>
                      {ATAQUES[tipo].regla}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <p className="intro-especiales">🍀 te salva una vez de un repetido · ×2 duplica tus números · 🎯 si quedás afuera, apostá quién se quema: +{REGLAS.apuesta}</p>
        </div>
      )}
      {vista.fase === 'final' && vista.final && <Final vista={vista} reacciones={reacciones} />}
    </div>
  );
}
