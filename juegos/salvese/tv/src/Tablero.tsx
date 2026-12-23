import type { Pos, VistaTV } from '@salvese/core';
import { adentro, clave, explosion, personaje } from '@salvese/core';
import type { Escena } from './escena.js';

/** Posiciona algo sobre una casilla, en unidades de casilla. */
const en = (p: Pos) => ({ transform: `translate(calc(${p.x} * var(--celda)), calc(${p.y} * var(--celda)))` });

export function Tablero({ vista, escena }: { vista: VistaTV; escena: Escena }) {
  const rocas = new Set(vista.rocas.map(clave));
  // Todo se mira con el agua como está en este momento de la animación.
  const mapa = { ...vista, nivel: escena.nivel };
  const nivelBombas = vista.resolucion?.agua ? vista.resolucion.agua.nivel - 1 : vista.nivel;
  const quemadas = escena.explotaron
    ? new Set((vista.resolucion?.bombas ?? []).flatMap((b) => explosion({ ...vista, nivel: nivelBombas }, b.pos)).map(clave))
    : new Set<string>();

  // Varios en la misma casilla se corren un poco para que se vean todos.
  const vistos = new Map<string, number>();

  const autor = (id: string) => personaje(vista.jugadores.find((j) => j.id === id)?.asiento ?? 0);
  // Mientras se elige, lo que va a quedar bajo el agua; mientras se cuenta el turno, también.
  const peligra = (p: Pos) =>
    (vista.subeAgua || (vista.resolucion?.agua && !escena.subio)) && !adentro(mapa, p, escena.nivel + 1);

  return (
    <div
      className={`tablero ${escena.explotaron && quemadas.size > 0 ? 'tablero-sacude' : ''}`}
      style={{ '--ancho': vista.ancho, '--alto': vista.alto } as React.CSSProperties}
    >
      {Array.from({ length: vista.ancho * vista.alto }, (_, i) => {
        const p = { x: i % vista.ancho, y: Math.floor(i / vista.ancho) };
        const seca = adentro(mapa, p);
        const clase = !seca ? 'casilla-agua' : peligra(p) ? 'casilla-peligro' : '';
        return (
          <div key={i} className={`casilla ${(p.x + p.y) % 2 ? 'casilla-b' : ''} ${clase}`} style={en(p)}>
            {seca && rocas.has(clave(p)) && <span className="roca">🪨</span>}
          </div>
        );
      })}

      {escena.carpa && (
        <div className="pieza carpa" style={en(escena.carpa)}>
          <span>⛺</span>
        </div>
      )}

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
        const r = vista.resolucion;
        const lleva = escena.puntos.get(j.id)?.oro ?? 0;
        // De a un cartelito por vez: lo último que le pasó.
        const golpe = escena.explotaron ? r?.golpeados.find((g) => g.jugador === j.id) : undefined;
        const botin = escena.explotaron
          ? (r?.golpeados ?? []).filter((g) => g.jugador !== j.id && g.por.includes(j.id)).reduce((s, g) => s + g.botin, 0)
          : 0;
        const guardo = escena.guardaron ? (r?.guardados.find((g) => g.jugador === j.id)?.cuanto ?? 0) : 0;
        const mojado = escena.subio ? r?.agua?.mojados.find((m) => m.jugador === j.id) : undefined;
        return (
          <div key={j.id} className="pieza ficha-pos" style={en(pos)}>
            <div
              className={`ficha ${golpe ? 'ficha-golpeada' : ''} ${j.conectado ? '' : 'ficha-ausente'}`}
              style={{ '--color': p.color, '--corrido': n } as React.CSSProperties}
            >
              <span className="ficha-emoji">{p.emoji}</span>
              <span className="ficha-nombre">{j.nombre}</span>
              {vista.fase === 'elegir' && j.eligio && !j.bot && <span className="ficha-lista">✓</span>}
              {lleva > 0 && <span className="ficha-bolsa">{lleva}</span>}
              {mojado ? (
                <span key="agua" className="ficha-perdida">
                  🌊{mojado.cuanto > 0 && ` −${mojado.cuanto}`}
                </span>
              ) : guardo > 0 ? (
                <span key="carpa" className="ficha-perdida ficha-suma">
                  ⛺ {guardo}
                </span>
              ) : (
                <>
                  {golpe && golpe.cuanto > 0 && <span className="ficha-perdida">−{golpe.cuanto}</span>}
                  {botin > 0 && <span className="ficha-perdida ficha-suma">+{botin}</span>}
                </>
              )}
            </div>
          </div>
        );
      })}

      {escena.bombas &&
        vista.resolucion?.bombas.map((b) => (
          <div key={`b${b.de}`} className="pieza pieza-bomba" style={en(b.pos)}>
            <span className={escena.explotaron ? 'bomba bomba-fuera' : 'bomba'}>💣</span>
            <span className="bomba-autor" style={{ background: autor(b.de).color }}>
              {autor(b.de).emoji}
            </span>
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
