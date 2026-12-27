/** La sala tiene tele y se cortó: o se la espera, o ya no vuelve. */

import { Marco } from './Marco.js';

export function SinTele({ cerrada }: { cerrada: boolean }) {
  if (!cerrada) {
    return (
      <Marco>
        <div className="estado" role="status">
          <span className="estado-icono" aria-hidden>
            📺
          </span>
          <p className="estado-titulo">Se cortó la tele</p>
          <p className="estado-texto">
            La partida está en pausa y sigue sola cuando la tele vuelva. Si abrieron otra sala, escaneá el código nuevo.
          </p>
        </div>
      </Marco>
    );
  }
  return (
    <Marco>
      <div className="estado" role="status">
        <p className="estado-titulo">La sala se cerró</p>
        <p className="estado-texto">Escaneá el código nuevo de la tele, o entrá con las 4 letras.</p>
      </div>
      <div className="acciones">
        <button type="button" className="grande" onClick={() => location.assign(location.pathname)}>
          entrar a otra sala
        </button>
      </div>
    </Marco>
  );
}
