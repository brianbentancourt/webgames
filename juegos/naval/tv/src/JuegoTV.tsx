/** El tablero: los dos mares a la vez. Las flotas recién se ven al final. */

import { useEffect } from 'react';
import { NOMBRES_EQUIPO, nombreCelda, type EquipoId, type VistaTV } from '@naval/core';
import { Mar } from './Mar.js';
import { useRestante } from './reloj.js';
import { sonidos } from './sonido.js';

const COLOR_EQUIPO = ['#ff6b57', '#4db5ff'] as const;
const RESULTADO = { agua: '💧 Agua', tocado: '💥 ¡Tocado!', hundido: '🔥 ¡Hundido!' } as const;
const otro = (e: EquipoId): EquipoId => (e === 0 ? 1 : 0);

function Cartel({ vista, segundos }: { vista: VistaTV; segundos: number | null }) {
  const reloj = segundos !== null && <span className={segundos <= 5 ? 'urgente' : ''}> · {Math.ceil(segundos)}</span>;
  let titulo: React.ReactNode;
  let texto: string;
  if (vista.fase === 'armar') {
    titulo = <>Armando las flotas{reloj}</>;
    texto = 'En el celu: miren su flota, elijan equipo y toquen “a zarpar”.';
  } else if (vista.fase === 'turno') {
    const equipo = vista.jugadores.filter((j) => j.equipo === vista.turno && !j.bot);
    const atentos = equipo.filter((j) => !j.dormido);
    titulo = (
      <>
        Tira el equipo {NOMBRES_EQUIPO[vista.turno]}
        {reloj}
      </>
    );
    texto =
      equipo.length === 0
        ? 'El bot está apuntando…'
        : atentos.length === 0
          ? '💤 Nadie toca el celu: el barco tira solo'
          : `Pónganse de acuerdo · ${atentos.filter((j) => j.fuego).length} de ${atentos.length} dispararon`;
  } else if (vista.fase === 'disparo') {
    const d = vista.ultimo!;
    titulo = `${RESULTADO[d.resultado]} en ${nombreCelda(d.celda)}`;
    texto =
      vista.ganador !== null
        ? '¡Se hundió toda la flota!'
        : d.resultado === 'agua'
          ? `Ahora tira el equipo ${NOMBRES_EQUIPO[otro(d.equipo)]}`
          : `El equipo ${NOMBRES_EQUIPO[d.equipo]} tira de nuevo`;
  } else {
    titulo = `🏆 ¡Ganó el equipo ${NOMBRES_EQUIPO[vista.ganador!]}!`;
    texto = 'Revancha o volver a la sala, desde el celu.';
  }
  return (
    <div className="cartel">
      <p className="cartel-titulo">{titulo}</p>
      <p className="cartel-texto">{texto}</p>
    </div>
  );
}

export function JuegoTV({ vista, codigo }: { vista: VistaTV; codigo: string | null }) {
  const segundos = useRestante(vista.restanteMs, vista.paso);

  useEffect(() => {
    if (vista.fase === 'disparo') sonidos[vista.ultimo!.resultado]();
    if (vista.fase === 'final') sonidos.victoria();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  // El mar que está recibiendo.
  const apuntado = vista.fase === 'turno' ? otro(vista.turno) : vista.fase === 'disparo' ? otro(vista.ultimo!.equipo) : null;

  return (
    <div className="juego">
      <Cartel vista={vista} segundos={segundos} />
      <div className="mares">
        {([0, 1] as const).map((e) => (
          <section
            key={e}
            className={`lado ${apuntado === e ? 'lado-apuntado' : ''}`}
            style={{ '--color': COLOR_EQUIPO[e] } as React.CSSProperties}
          >
            <h2>Equipo {NOMBRES_EQUIPO[e]}</h2>
            <p className="lado-nombres">
              {vista.jugadores
                .filter((j) => j.equipo === e)
                .map((j) => (
                  <span key={j.id}>
                    {j.bot && '🤖 '}
                    {j.nombre}
                    {j.dormido ? ' 💤' : ((vista.fase === 'armar' && j.listo) || j.fuego) && ' ✓'}
                  </span>
                ))}
            </p>
            <Mar
              mar={vista.mares[e]}
              barcos={vista.flotas?.[e] ?? []}
              ultima={vista.ultimo && vista.ultimo.equipo !== e ? vista.ultimo.celda : null}
            />
            <p className="lado-aflote">
              a flote:
              {vista.mares[e].aflote.map((largo, i) => (
                <span key={i}>{'▮'.repeat(largo)}</span>
              ))}
            </p>
          </section>
        ))}
      </div>
      {codigo && <p className="acciones-final">sala {codigo}</p>}
    </div>
  );
}
