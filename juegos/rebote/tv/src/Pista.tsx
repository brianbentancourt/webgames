import { useEffect, useRef } from 'react';
import { PULSO_MS, crearRng, proyectarTV, reducir, type EstadoPartida } from '@rebote/core';
import { Cinta } from './cinta.js';
import { crearEscena, type OpcionesEscena } from './escena.js';

export function Pista({ cinta, ...opciones }: { cinta: Cinta } & OpcionesEscena) {
  const tela = useRef<HTMLCanvasElement>(null);
  const actuales = useRef(opciones);
  actuales.current = opciones;
  useEffect(
    () =>
      crearEscena(tela.current!, cinta, {
        alPasar: (s) => actuales.current.alPasar?.(s),
        presentar: () => actuales.current.presentar?.() ?? false,
        muestra: actuales.current.muestra ?? false,
      }),
    [cinta],
  );
  return (
    <div className="pista">
      <canvas ref={tela} />
    </div>
  );
}

/**
 * Una pelea de bots que pasa sola mientras llega la gente: mirarla diez segundos
 * explica más que las reglas. Es el mismo motor del servidor, corriendo en la tele.
 */
export function Muestra() {
  const cinta = useRef<Cinta | null>(null);
  cinta.current ??= new Cinta();
  useEffect(() => {
    const cual = cinta.current!;
    let e: EstadoPartida | null = null;
    let sigue = performance.now();
    const pulso = () => {
      if (e === null || e.fase === 'tabla') {
        const semilla = crearRng(String(Date.now())).siguiente().toString();
        const jugadores = ['a', 'b', 'c', 'd'].map((x) => ({ id: x, nombre: x, bot: true }));
        const nueva = reducir(null, { t: 'empezar', semilla, jugadores });
        if (!nueva.ok) return;
        e = nueva.estado;
        cual.vaciar();
      }
      const r = reducir(e, { t: 'vencio_fase' });
      if (!r.ok) return;
      e = r.estado;
      if (e.fase === 'jugando') cual.llego(proyectarTV(e, { restanteMs: null }), sigue);
    };
    const id = setInterval(() => {
      const ahora = performance.now();
      if (document.hidden || ahora - sigue > 250) {
        sigue = ahora;
        return;
      }
      // Una tele lenta atiende tarde: se hacen todos los pulsos que faltan.
      for (; sigue <= ahora; sigue += PULSO_MS) pulso();
    }, PULSO_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="muestra" aria-hidden>
      <Pista cinta={cinta.current} muestra />
    </div>
  );
}
