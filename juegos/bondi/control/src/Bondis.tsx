/** Los cuatro bondis en chiquito. El cartel de cada uno dice qué números suben. */

import {
  BONDIS,
  REGLAS,
  cartelDe,
  quejasDelBondi,
  sentadosEn,
  siSubeAhora,
  tipoDe,
  type Etapa,
  type VistaJugador,
} from '@bondi/core';

export function Bondis({
  vista,
  etapa,
  carta,
  elegir,
}: {
  vista: VistaJugador;
  etapa: Etapa;
  /** La que tengo levantada: se muestra adónde iría. */
  carta: number | null;
  /** Mi número es el más bajo: toco el que quiero vaciar. */
  elegir?: ((bondi: number) => void) | undefined;
}) {
  const va = carta === null ? null : siSubeAhora(vista.bondis, carta);
  const m = vista.fase === 'subir' ? vista.movida : null;
  return (
    <ul className={`bondis ${elegir ? 'bondis-elegir' : ''}`}>
      <li className="bondis-titulos" aria-hidden>
        <span>suben</span>
        <span>quejas</span>
      </li>
      {vista.bondis.map((_, i) => {
        const b = BONDIS[i]!;
        const sentados = sentadosEn(vista, i, etapa);
        const quejas = quejasDelBondi(vista, sentados);
        const iria = va?.bondi === i;
        const lio = m?.bondi === i && m.motivo !== null && etapa !== 'sienta';
        const adentro = (
          <>
            <span className="bondi-nombre">{cartelDe(vista, i, etapa)}</span>
            {Array.from({ length: REGLAS.asientos }, (_, k) => {
              const n = sentados[k];
              const fantasma = iria && va.entra && k === sentados.length;
              return (
                <span
                  key={k}
                  className={`asiento ${n === undefined ? '' : tipoDe(n)} ${k === sentados.length - 1 ? 'ultimo' : ''} ${fantasma ? 'fantasma' : ''}`}
                >
                  {n ?? (fantasma ? carta : '')}
                </span>
              );
            })}
            <strong className={`bondi-quejas ${quejas < 0 ? 'suerte' : ''}`}>
              {quejas < 0 ? '🍀' : '😠'}
              {quejas}
            </strong>
          </>
        );
        const clase = `bondi ${m?.bondi === i ? 'toca' : ''} ${lio ? 'lio' : ''} ${iria ? (va.entra ? 'iria' : 'no-entra') : ''}`;
        const estilo = { '--color': b.color } as React.CSSProperties;
        return (
          <li key={i}>
            {elegir ? (
              <button type="button" className={clase} style={estilo} onClick={() => elegir(i)}>
                {adentro}
              </button>
            ) : (
              <span className={clase} style={estilo}>
                {adentro}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
