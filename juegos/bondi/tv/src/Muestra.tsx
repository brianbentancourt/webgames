/** Una partida de bots, con el mismo motor, para que se entienda mirando. */

import { useEffect, useState } from 'react';
import { frase, proyectarTV, reducir, type Comando, type EstadoPartida, type VistaTV } from '@bondi/core';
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

function Escena({ vista }: { vista: VistaTV }) {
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
