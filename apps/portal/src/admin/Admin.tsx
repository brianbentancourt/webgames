/**
 * El panel de administración, en `/admin`: qué se juega, cuánto y quiénes. Se baja aparte
 * del menú. Los datos los da `/api/admin`, que pide clave.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { enElTiempo, enRango, porHora, porJuego, porPersona, tiempo, totales, type Partida } from './resumen.js';
import './admin.css';

interface Sala {
  codigo: string;
  juego: string;
  desde: string;
  estado: 'esperando' | 'jugando' | 'terminada' | 'pausa';
  sinTele: boolean;
  personas: { nombre: string; conectada: boolean }[];
}

interface Datos {
  juegos: { id: string; nombre: string }[];
  partidas: Partida[];
  salas: Sala[];
}

type Pantalla = 'cargando' | 'apagado' | 'entrar' | 'sin_red' | 'panel';

const CADA_MS = 15_000;

const RANGOS = [
  { dias: 7, texto: '7 días' },
  { dias: 30, texto: '30 días' },
  { dias: null, texto: 'Todo' },
] as const;

const ESTADOS: Record<Sala['estado'], string> = {
  esperando: 'en la sala de espera',
  jugando: 'jugando',
  terminada: 'mirando el resultado',
  pausa: 'esperando a la tele',
};

const numero = (n: number, decimales = 0): string => n.toLocaleString('es-UY', { maximumFractionDigits: decimales });
const porciento = (parte: number, total: number): string => (total === 0 ? '—' : `${Math.round((parte / total) * 100)} %`);
const fechaCorta = (d: Date): string => d.toLocaleDateString('es-UY', { day: 'numeric', month: 'short' });
const fechaHora = (iso: string): string =>
  new Date(iso).toLocaleString('es-UY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export function Admin() {
  const [pantalla, setPantalla] = useState<Pantalla>('cargando');
  const [datos, setDatos] = useState<Datos | null>(null);

  const traer = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/datos');
      if (r.status === 401 || r.status === 404) {
        setDatos(null);
        setPantalla(r.status === 401 ? 'entrar' : 'apagado');
        return;
      }
      if (!r.ok) throw new Error(String(r.status));
      setDatos((await r.json()) as Datos);
      setPantalla('panel');
    } catch {
      setPantalla('sin_red');
    }
  }, []);

  useEffect(() => {
    document.title = 'Panel · Juegos';
    void traer();
  }, [traer]);

  useEffect(() => {
    if (pantalla !== 'panel' && pantalla !== 'sin_red') return;
    const reloj = setInterval(() => {
      if (!document.hidden) void traer();
    }, CADA_MS);
    return () => clearInterval(reloj);
  }, [pantalla, traer]);

  if (pantalla === 'panel' || (pantalla === 'sin_red' && datos)) {
    return (
      <Panel
        datos={datos!}
        sinRed={pantalla === 'sin_red'}
        salir={() => void fetch('/api/admin/salir', { method: 'POST' }).then(traer, traer)}
      />
    );
  }
  return (
    <main className="admin admin-puerta">
      <h1>Panel de administración</h1>
      {pantalla === 'cargando' && <p>cargando…</p>}
      {pantalla === 'sin_red' && <p>No se pudo hablar con el servidor. Se vuelve a intentar solo.</p>}
      {pantalla === 'apagado' && (
        <p>
          El panel está apagado: falta <code>ADMIN_CLAVE</code> en el servidor, o tiene menos de 12 caracteres.
        </p>
      )}
      {pantalla === 'entrar' && <Entrar alEntrar={traer} />}
      <a href="/">← juegos</a>
    </main>
  );
}

function Entrar({ alEntrar }: { alEntrar: () => Promise<void> }) {
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [probando, setProbando] = useState(false);

  const entrar = async () => {
    setProbando(true);
    setError(null);
    try {
      const r = await fetch('/api/admin/entrar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clave }),
      });
      if (r.ok) return await alEntrar();
      setError(r.status === 429 ? 'Demasiados intentos. Esperá 10 minutos.' : 'Esa no es la clave.');
    } catch {
      setError('No se pudo hablar con el servidor.');
    } finally {
      setProbando(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void entrar();
      }}
    >
      {/* Para que el navegador sepa con qué nombre guardar la clave. */}
      <input type="text" name="usuario" value="admin" autoComplete="username" readOnly hidden />
      <label>
        Clave
        <input type="password" value={clave} autoComplete="current-password" autoFocus onChange={(e) => setClave(e.target.value)} />
      </label>
      {error !== null && <p role="alert">{error}</p>}
      <button type="submit" disabled={clave === '' || probando}>
        {probando ? 'entrando…' : 'Entrar'}
      </button>
    </form>
  );
}

function Panel({ datos, sinRed, salir }: { datos: Datos; sinRed: boolean; salir: () => void }) {
  const [dias, setDias] = useState<number | null>(30);
  const ahora = new Date();
  const partidas = enRango(datos.partidas, dias, ahora);
  const t = totales(partidas);
  const nombre = (id: string) => datos.juegos.find((j) => j.id === id)?.nombre ?? id;
  const juegos = porJuego(partidas, datos.juegos.map((j) => j.id));
  const personas = porPersona(partidas);
  const { cada, tramos } = enElTiempo(partidas, dias, ahora);
  const maximo = Math.max(1, ...juegos.map((j) => j.partidas));

  return (
    <main className="admin">
      <header className="admin-cabecera">
        <h1>Panel</h1>
        <div className="admin-rango" role="group" aria-label="Período">
          {RANGOS.map((r) => (
            <button key={r.texto} type="button" aria-pressed={dias === r.dias} onClick={() => setDias(r.dias)}>
              {r.texto}
            </button>
          ))}
        </div>
        <button type="button" className="admin-salir" onClick={salir}>
          Salir
        </button>
      </header>
      {sinRed && <p role="alert">Sin conexión con el servidor: los datos pueden estar viejos.</p>}

      <section>
        <h2>Ahora mismo</h2>
        {datos.salas.length === 0 ? (
          <p className="admin-suave">No hay ninguna sala abierta.</p>
        ) : (
          <ul className="admin-salas">
            {datos.salas.map((s) => (
              <li key={s.codigo}>
                <strong>{nombre(s.juego)}</strong> · {ESTADOS[s.estado]}
                <small>
                  {s.codigo} · desde {fechaHora(s.desde)}
                  {s.sinTele && ' · sin tele'}
                </small>
                <span>
                  {s.personas.length === 0
                    ? 'todavía no entró nadie'
                    : s.personas.map((p) => (p.conectada ? p.nombre : `${p.nombre} (sin conexión)`)).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dl className="admin-cifras">
        <Cifra titulo="Partidas" valor={numero(t.partidas)} />
        <Cifra titulo="Tiempo de juego" valor={tiempo(t.minutos)} />
        <Cifra titulo="Personas distintas" valor={numero(t.personas)} />
        <Cifra titulo="Llegaron al final" valor={t.terminadas === null ? '—' : `${Math.round(t.terminadas * 100)} %`} />
      </dl>

      <section>
        <h2>Juegos más jugados</h2>
        <Tabla cabezas={['Juego', 'Partidas', 'Tiempo', 'Personas por partida', 'Llegaron al final', 'Revanchas']}>
          {juegos.map((j) => (
            <tr key={j.juego}>
              <th scope="row">{nombre(j.juego)}</th>
              <td className="admin-barra">
                {j.partidas > 0 && <i style={{ width: `calc((100% - 44px) * ${j.partidas / maximo})` }} aria-hidden />}
                {numero(j.partidas)}
              </td>
              <td>{j.partidas === 0 ? '—' : tiempo(j.minutos)}</td>
              <td>{j.partidas === 0 ? '—' : numero(j.gente, 1)}</td>
              <td>{porciento(j.terminadas, j.partidas)}</td>
              <td>{porciento(j.revanchas, j.partidas)}</td>
            </tr>
          ))}
        </Tabla>
      </section>

      <div className="admin-dos">
        <Columnas
          titulo={`Partidas por ${cada}`}
          columnas={tramos.map((x) => ({
            nombre: cada === 'semana' ? `semana del ${fechaCorta(x.desde)}` : fechaCorta(x.desde),
            eje: fechaCorta(x.desde),
            valor: x.partidas,
          }))}
        />
        <Columnas
          titulo="A qué hora empiezan"
          columnas={porHora(partidas).map((valor, h) => ({ nombre: `de ${h} a ${h + 1} h`, eje: `${h} h`, valor }))}
        />
      </div>

      <section>
        <h2>Quiénes juegan</h2>
        <p className="admin-suave">Se reconoce a cada persona por el nombre que escribe en el celu.</p>
        {personas.length === 0 ? (
          <p className="admin-suave">Nadie jugó en este período.</p>
        ) : (
          <Tabla cabezas={['Nombre', 'Partidas', 'Ganadas', 'Qué tan seguido gana', 'El que más juega', 'Última vez']}>
            {personas.slice(0, 30).map((p) => (
              <tr key={p.nombre}>
                <th scope="row">{p.nombre}</th>
                <td>{numero(p.partidas)}</td>
                <td>{numero(p.ganadas)}</td>
                <td>{porciento(p.ganadas, p.terminadas)}</td>
                <td>{nombre(p.favorito)}</td>
                <td>{fechaHora(p.ultima)}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </section>

      <section>
        <h2>Últimas partidas</h2>
        {partidas.length === 0 ? (
          <p className="admin-suave">No hay partidas en este período.</p>
        ) : (
          <Tabla cabezas={['Cuándo', 'Juego', 'Duró', 'Jugaron', 'Ganó']}>
            {[...partidas]
              .reverse()
              .slice(0, 20)
              .map((p) => (
                <tr key={p.id}>
                  <th scope="row">{fechaHora(p.inicio)}</th>
                  <td>{nombre(p.juego)}</td>
                  <td>{p.duracionMs < 60_000 ? 'menos de 1 min' : tiempo(p.duracionMs / 60_000)}</td>
                  <td>
                    {p.personas.join(', ')}
                    {p.bots > 0 && ` + ${p.bots} bot${p.bots === 1 ? '' : 's'}`}
                  </td>
                  <td>{!p.completa ? 'no terminó' : p.ganaron.length > 0 ? p.ganaron.join(', ') : p.juego === 'asado' ? 'perdieron juntos' : p.bots > 0 ? 'un bot o empate' : 'empate'}</td>
                </tr>
              ))}
          </Tabla>
        )}
      </section>
    </main>
  );
}

function Cifra({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div>
      <dt>{titulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function Tabla({ cabezas, children }: { cabezas: string[]; children: ReactNode }) {
  return (
    // Se puede enfocar para correrla con el teclado cuando no entra.
    <div className="admin-tabla" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {cabezas.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Columnas de una sola serie. El número exacto sale al pasar por arriba o al tocar. */
function Columnas({ titulo, columnas }: { titulo: string; columnas: { nombre: string; eje: string; valor: number }[] }) {
  const [vista, setVista] = useState<number | null>(null);
  const maximo = Math.max(0, ...columnas.map((c) => c.valor));
  const elegida = vista === null ? undefined : columnas[vista];
  const cuenta = (n: number) => `${numero(n)} ${n === 1 ? 'partida' : 'partidas'}`;
  const pico = columnas.find((c) => c.valor === maximo);
  const medio = Math.floor((columnas.length - 1) / 2);
  return (
    <section>
      <h2>{titulo}</h2>
      <p className="admin-suave">
        {elegida
          ? `${elegida.nombre}: ${cuenta(elegida.valor)}`
          : maximo === 0
            ? 'Nada en este período.'
            : `El pico: ${pico!.nombre}, ${cuenta(maximo)}.`}
      </p>
      <div className="admin-columnas" onPointerLeave={() => setVista(null)}>
        {columnas.map((c, i) => (
          <button
            key={c.nombre}
            type="button"
            aria-label={`${c.nombre}: ${cuenta(c.valor)}`}
            onPointerEnter={() => setVista(i)}
            onClick={() => setVista(i)}
            onFocus={() => setVista(i)}
            onBlur={() => setVista(null)}
          >
            <i style={{ height: `${maximo === 0 ? 0 : (c.valor / maximo) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="admin-eje" aria-hidden>
        <span>{columnas[0]?.eje}</span>
        {columnas.length > 2 && <span>{columnas[medio]!.eje}</span>}
        {columnas.length > 1 && <span>{columnas.at(-1)!.eje}</span>}
      </div>
    </section>
  );
}
