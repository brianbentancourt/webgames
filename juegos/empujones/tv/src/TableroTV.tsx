/** Lo de alrededor del tablero: qué está pasando, cuánto falta y qué lleva cada uno. */

import { useEffect, useRef, useState } from 'react';
import { MALDADES, OBJETOS, cara, lista, type Foto, type VistaConMesa } from '@empujones/core';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';
import { crearTablero, type Momento } from './tablero.js';

/** Lo que se lee arriba mientras pasa. */
function relato({ escena: s, paso }: Momento, nombre: (i: number) => string): string {
  if (s === null) return '';
  switch (s.t) {
    case 'preparan':
      return [
        s.escudos.length > 0 ? `🛡️ ${lista(s.escudos.map(nombre))} se cubre${s.escudos.length > 1 ? 'n' : ''}` : '',
        s.zapatillas.length > 0 ? `👟 ${lista(s.zapatillas.map(nombre))} va${s.zapatillas.length > 1 ? 'n' : ''} con zapatillas` : '',
      ].filter(Boolean).join(' · ');
    case 'guante':
      return s.paro ? `🛡️ ${nombre(s.a)} paró el guante de ${nombre(s.de)}` : `🥊 ${nombre(s.de)} manda atrás a ${nombre(s.a)}`;
    case 'gancho':
      return s.paro ? `🛡️ ${nombre(s.a)} paró el gancho de ${nombre(s.de)}` : `🪝 ${nombre(s.de)} cambia de lugar con ${nombre(s.a)}`;
    case 'caminan': {
      const copas = s.caminatas.filter((c) => c.copas.some((k) => k < paso));
      if (copas.length > 0) return `🏆 ¡Copa para ${lista(copas.map((c) => nombre(c.quien)))}!`;
      const caidos = s.caminatas.filter((c) => c.freno && paso >= c.camino.length);
      return caidos.length > 0 ? `🍌 ${lista(caidos.map((c) => nombre(c.quien)))} pisó la banana` : '¡A caminar!';
    }
    case 'cobran':
      return s.maldades.length > 0
        ? s.maldades.slice(0, 2).map((m) => `😈 ${nombre(m.de)} le manda ${MALDADES[m.cual].nombre} a ${nombre(m.para)}`).join(' · ')
        : `🎁 Objeto para ${lista(s.cajas.filter((c) => c.objeto !== null).map((c) => nombre(c.quien))) || 'nadie: mochila llena'}`;
    case 'nacen':
      return s.copas.length > 1 ? '🏆 ¡Copas nuevas!' : '🏆 ¡Copa nueva!';
  }
}

function sonar(antes: Momento | null, { escena: s, paso }: Momento): void {
  if (s === null) return;
  if (antes?.escena !== s) {
    if (s.t === 'preparan') sonidos.papa();
    if (s.t === 'guante' || s.t === 'gancho') {
      sonidos.arranca();
      setTimeout(s.paro ? sonidos.agarra : s.t === 'guante' ? sonidos.golpe : sonidos.resbala, s.dura * 0.42);
    }
    if (s.t === 'cobran') (s.maldades.length > 0 ? sonidos.papelon : sonidos.guarda)();
    if (s.t === 'nacen') sonidos.dorado();
  }
  if (s.t !== 'caminan' || paso === 0) return;
  if (s.caminatas.some((c) => c.copas.includes(paso - 1))) sonidos.gano();
  else if (s.caminatas.some((c) => c.freno && c.camino.length === paso)) sonidos.resbala();
  else if (s.caminatas.some((c) => c.camino.length >= paso)) sonidos.pisada();
}

export function TableroTV({ vista, codigo }: { vista: VistaConMesa; codigo: string | null }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const { jugadores } = vista.mesa;
  const pelicula = vista.tablero!.pelicula;
  const actual = useRef({ vista, desde: 0 });
  // Si la tele llegó tarde, arranca por donde va.
  if (actual.current.vista.paso !== vista.paso || actual.current.desde === 0) {
    actual.current.desde = performance.now() - Math.max(0, (pelicula?.dura ?? 0) - (vista.restanteMs ?? 0));
  }
  actual.current.vista = vista;
  const [momento, setMomento] = useState<Momento | null>(null);
  const previo = useRef<Momento | null>(null);

  useEffect(
    () =>
      crearTablero(
        tela.current!,
        () => ({ vista: actual.current.vista, van: performance.now() - actual.current.desde }),
        (m) => {
          sonar(previo.current, m);
          previo.current = m;
          setMomento(m);
        },
      ),
    [],
  );

  const s = Math.ceil(useRestante(vista.restanteMs, vista.paso) ?? 0);
  const eligen = vista.fase === 'elegir';
  useEffect(() => {
    if (eligen && s > 0 && s <= 5) sonidos.tic();
  }, [eligen, s]);

  const faltan = jugadores.filter((j) => !j.eligio && !j.dormido);
  const foto: Pick<Foto, 'puntos' | 'objetos'> =
    pelicula !== null ? (momento !== null && momento.escena !== null ? momento.foto : s > 2 ? pelicula.antes : { puntos: jugadores.map((j) => j.puntos), objetos: jugadores.map((j) => j.objetos) }) : { puntos: jugadores.map((j) => j.puntos), objetos: jugadores.map((j) => j.objetos) };
  const titulo = eligen
    ? faltan.length === 0
      ? '¡Todos eligieron!'
      : faltan.length <= 3
        ? `Falta${faltan.length > 1 ? 'n' : ''} ${lista(faltan.map((j) => j.nombre))}`
        : 'Elijan en el celu adónde van'
    : momento === null
      ? ''
      : relato(momento, (i) => jugadores[i]!.nombre);

  return (
    <>
      <header className="barra barra-tablero">
        <p className="barra-ronda">
          <strong>{vista.doble ? '¡Última: copas x2!' : 'El tablero'}</strong>
          <small>
            ronda {vista.ronda} de {vista.rondas}
            {codigo && ` · sala ${codigo}`}
          </small>
        </p>
        <p className={`relato ${titulo.length > 42 ? 'largo' : ''}`} key={titulo}>{titulo}</p>
        {eligen ? <span className={`reloj ${s <= 5 ? 'apuro' : ''}`}>{s}</span> : <span className="reloj">🏆</span>}
      </header>
      <div className="arena">
        <div className="tablero-tela">
          <canvas ref={tela} />
        </div>
      </div>
      {eligen && vista.ronda === 1 && (
        <p className="tablero-ayuda">
          Pasen por una <b>🏆</b> y es suya · <b>🎁</b> da un objeto · <b>😈</b> le manda una maldad a quien elijan
        </p>
      )}
      <ul className="marcador" style={{ '--n': jugadores.length } as React.CSSProperties}>
        {jugadores.map((j, i) => {
          const { emoji, color } = cara(j.aspecto);
          return (
            <li key={j.id} className="tanque-ficha" style={{ '--color': color } as React.CSSProperties}>
              <span className="ficha-cara">{emoji}</span>
              <span className="ficha-nombre">{j.nombre}</span>
              <small className="ficha-nota ficha-objetos">
                {!j.conectado ? '📵' : foto.objetos[i]!.map((o) => OBJETOS[o].emoji).join('')}
                {eligen && ` 👣${j.pasos}`}
              </small>
              <strong key={foto.puntos[i]}>{foto.puntos[i]}</strong>
            </li>
          );
        })}
      </ul>
    </>
  );
}
