/**
 * Lo que se mira para entender, con el mismo motor de la partida. En la sala, bots
 * jugando. En la explicación, dos turnos armados: cada regla pasa cuando se la lee.
 */

import { useEffect, useState } from 'react';
import { TIEMPOS, frase, proyectarTV, reducir, type Comando, type EstadoPartida, type VistaTV } from '@bondi/core';
import { Calle, useEtapa } from './Calle.js';

const BOTS = ['Tuerca', 'Chispa', 'Pampa', 'Rulo'].map((nombre, i) => ({ id: `m${i}`, nombre, bot: true }));

function useMuestra(): VistaTV | null {
  const [vista, setVista] = useState<VistaTV | null>(null);
  useEffect(() => {
    let estado: EstadoPartida | null = null;
    let reloj: ReturnType<typeof setTimeout>;
    const dar = (comando: Comando) => {
      const r = reducir(estado, comando);
      if (!r.ok) return;
      estado = r.estado;
      const enMs = r.efectos.find((e) => e.t === 'agendar')?.enMs ?? 0;
      if (estado.fase === 'intro') return dar({ t: 'vencio_fase' });
      if (estado.fase === 'tabla') return empezar();
      setVista(proyectarTV(estado, { restanteMs: null }));
      reloj = setTimeout(() => dar({ t: 'vencio_fase' }), estado.fase === 'elegir' ? 1200 : enMs);
    };
    const empezar = () => {
      estado = null;
      dar({ t: 'empezar', semilla: `muestra-${Date.now()}`, jugadores: BOTS });
    };
    empezar();
    return () => clearTimeout(reloj);
  }, []);
  return vista;
}

/** Cuál de las cuatro reglas se está viendo: elegir, detrás de quién, el sexto, el más bajo. */
export type Regla = 0 | 1 | 2 | 3;

/** El 9 sube tranquilo, el 19 es el sexto y el 3 es más bajo que todos. */
const TURNOS = [
  [9, 19],
  [3, 25],
] as const;

function leccion(): EstadoPartida | null {
  const r = reducir(null, { t: 'empezar', semilla: 'leccion', jugadores: BOTS.slice(0, 2) });
  if (!r.ok) return null;
  return {
    ...r.estado,
    fase: 'elegir',
    bondis: [[4, 7], [12, 13, 14, 16, 17], [21], [23]],
    jugadores: r.estado.jugadores.map((j, i) => ({ ...j, cartas: TURNOS.map((t) => t[i]!), elegida: TURNOS[0][i]! })),
  };
}

/** Más lento que en la partida: es la primera vez que se ve. */
function cuanto(e: EstadoPartida): number {
  if (e.fase === 'elegir') return e.turno === 1 ? 2400 : 900;
  if (e.fase === 'mostrar') return 1900;
  if (e.fase === 'bajar') return 2600;
  return e.movida?.motivo === null ? 2400 : TIEMPOS.lio + 300;
}

const reglaDe = (e: EstadoPartida): Regla =>
  e.turno > 1 ? 3 : e.fase !== 'subir' ? 0 : e.movida?.motivo === null ? 1 : 2;

export function useLeccion(): { vista: VistaTV | null; regla: Regla } {
  const [estado, setEstado] = useState(leccion);
  useEffect(() => {
    // Termina con el más bajo ya sentado: queda quieto hasta que arranca la partida.
    if (estado === null || (estado.turno > 1 && estado.fase === 'subir')) return;
    const reloj = setTimeout(() => {
      const r = reducir(estado, { t: 'vencio_fase' });
      if (!r.ok) return;
      const e = r.estado;
      setEstado(
        e.fase === 'elegir' ? { ...e, jugadores: e.jugadores.map((j, i) => ({ ...j, elegida: TURNOS[1][i]! })) } : e,
      );
    }, cuanto(estado));
    return () => clearTimeout(reloj);
  }, [estado]);
  return { vista: estado && proyectarTV(estado, { restanteMs: null }), regla: estado ? reglaDe(estado) : 0 };
}

export function Escena({ vista }: { vista: VistaTV }) {
  const etapa = useEtapa(vista);
  const { titulo, texto } = frase(vista, etapa);
  return (
    <>
      <p className="muestra-dice">
        <strong>{titulo}</strong> {texto}
      </p>
      <Calle vista={vista} etapa={etapa} />
    </>
  );
}

export function Muestra() {
  const vista = useMuestra();
  return <div className="muestra">{vista && <Escena vista={vista} />}</div>;
}
