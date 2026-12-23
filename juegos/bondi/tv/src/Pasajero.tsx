import { caraDe, quejasDe, tipoDe, type Tipo } from '@bondi/core';

/** Lo que lo delata desde lejos. Los comunes no llevan nada. */
export const SEÑA: Record<Tipo, string | null> = { comun: null, mochila: '🎒', parlante: '📢', capicua: '🍀' };

/** Un pasajero. Lo que importa es el número; la seña avisa que no trae una sola queja. */
export function Pasajero({ n, vale = 1 }: { n: number; vale?: number }) {
  const tipo = tipoDe(n);
  return (
    <span className={`pasajero ${tipo} ${n > 99 ? 'largo' : ''}`} data-carta={n}>
      <span className="pasajero-cara" aria-hidden>
        {caraDe(n)}
      </span>
      <b>{n}</b>
      {SEÑA[tipo] && (
        <small>
          {SEÑA[tipo]}
          {quejasDe(n) * vale}
        </small>
      )}
    </span>
  );
}
