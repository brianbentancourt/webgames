import type { Pos, VistaTV } from '@salvese/core';
import { clave, explosion, personaje } from '@salvese/core';
import type { Escena } from './escena.js';

/** Posiciona algo sobre una casilla, en unidades de casilla. */
const en = (p: Pos) => ({ transform: `translate(calc(${p.x} * var(--celda)), calc(${p.y} * var(--celda)))` });

export function Tablero({ vista, escena }: { vista: VistaTV; escena: Escena }) {
  const rocas = new Set(vista.rocas.map(clave));
  const quemadas = escena.explotaron
    ? new Set((vista.resolucion?.bombas ?? []).flatMap((b) => explosion(vista, b.pos)).map(clave))
    : new Set<string>();

  // Varios en la misma casilla se corren un poco para que se vean todos.
  const vistos = new Map<string, number>();

  return (
    <div
      className={`tablero ${escena.explotaron && quemadas.size > 0 ? 'tablero-sacude' : ''}`}
      style={{ '--ancho': vista.ancho, '--alto': vista.alto } as React.CSSProperties}
    >
      {Array.from({ length: vista.ancho * vista.alto }, (_, i) => {
        const p = { x: i % vista.ancho, y: Math.floor(i / vista.ancho) };
        return (
          <div key={i} className={`casilla ${(p.x + p.y) % 2 ? 'casilla-b' : ''}`} style={en(p)}>
            {rocas.has(clave(p)) && <span className="roca">🪨</span>}
          </div>
        );
      })}

      {escena.cofre && (
        <div className="pieza cofre-marca" style={en(escena.cofre)}>
          <span className="cofre-sombra">🎁</span>
          <strong>{escena.cofre.v}</strong>
        </div>
      )}

      {escena.oro.map((o) => (
        <div key={`o${clave(o)}`} className={`pieza oro ${o.v >= 8 ? 'oro-grande' : ''}`} style={en(o)}>
          <span className="oro-moneda">{o.v}</span>
        </div>
      ))}

      {vista.jugadores.map((j) => {
        const pos = escena.posiciones.get(j.id) ?? j.pos;
        const k = clave(pos);
        const n = vistos.get(k) ?? 0;
        vistos.set(k, n + 1);
        const p = personaje(j.asiento);
        const golpe = escena.explotaron ? vista.resolucion?.golpeados.find((g) => g.jugador === j.id) : undefined;
        return (
          <div key={j.id} className="pieza ficha-pos" style={en(pos)}>
            <div
              className={`ficha ${golpe ? 'ficha-golpeada' : ''} ${j.conectado ? '' : 'ficha-ausente'}`}
              style={{ '--color': p.color, '--corrido': n } as React.CSSProperties}
            >
              <span className="ficha-emoji">{p.emoji}</span>
              <span className="ficha-nombre">{j.nombre}</span>
              {vista.fase === 'elegir' && j.eligio && !j.bot && <span className="ficha-lista">✓</span>}
              {golpe && <span className="ficha-perdida">−{golpe.cuanto}</span>}
            </div>
          </div>
        );
      })}

      {escena.bombas &&
        vista.resolucion?.bombas.map((b) => (
          <div key={`b${b.de}`} className="pieza" style={en(b.pos)}>
            <span className={escena.explotaron ? 'bomba bomba-fuera' : 'bomba'}>💣</span>
          </div>
        ))}

      {[...quemadas].map((k) => {
        const [x, y] = k.split(',').map(Number) as [number, number];
        return (
          <div key={`x${k}`} className="pieza fuego" style={en({ x, y })}>
            <span>💥</span>
          </div>
        );
      })}
    </div>
  );
}
