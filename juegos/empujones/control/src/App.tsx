/**
 * El celular. Una acción por pantalla, nunca dos.
 *
 * Acá vive entrar a la sala, marcarse listo. La partida la
 * maneja `JuegoControl`.
 */

import { useEffect, useState } from 'react';
import type { Aspecto, CodigoError, MensajeEntrante, VistaJugador } from '@empujones/core';
import { LIMITES, cara, repartir } from '@empujones/core';
import { Macaco } from '../../../asado/tv/src/VerMacaco.js';
import { useConexion } from './conexion.js';
import { useDespierto } from './despierto.js';
import { JuegoControl } from './JuegoControl.js';
import { Marco } from './Marco.js';
import { CambiarJuego } from './CambiarJuego.js';
import { SinTele } from './SinTele.js';
import { Vestir, aspectoGuardado, guardarAspecto } from '../../../asado/control/src/Vestir.js';
import { guardarNombre, nombreGuardado } from './nombre.js';
import { BotonInvitar, direccion, estaLejos, invitado } from './invitacion.js';

/** Lo que el servidor dice en código, dicho para una persona con el celu en la mano. */
const ERRORES: Partial<Record<CodigoError, string>> = {
  sala_inexistente: 'No hay ninguna sala con ese código. Fijate en la tele.',
  sala_llena: 'La sala está llena: entran hasta 10.',
  mensaje_ilegible: 'Algo salió mal. Probá de nuevo.',
  jugada_invalida: 'Revisá el código y el nombre.',
};

interface EnSala {
  id: string;
  nombre: string;
  listo: boolean;
  aspecto?: Aspecto;
}

function Entrada({
  codigo,
  setCodigo,
  nombre,
  setNombre,
  error,
  cargando,
  entrar,
}: {
  codigo: string;
  setCodigo: (v: string) => void;
  nombre: string;
  setNombre: (v: string) => void;
  error: string | null;
  cargando: boolean;
  entrar: () => void;
}) {
  const puede = codigo.length === 4 && nombre.trim().length > 0 && !cargando;
  return (
    <Marco
      clase="marco-entrada"
      derecha={
        <>
          <a className="enlace-volver" href="/">
            ← juegos
          </a>
        </>
      }
    >
      <div className="portada">
        <img className="portada-arte" src="/empujones/portada.svg" alt="" />
        <p className="portada-marca">A los empujones</p>
        <p className="portada-bajada">Empujá en los minijuegos y complicale la vida a todos en el tablero.</p>
      </div>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (puede) entrar();
        }}
      >
        <label className="campo">
          <span className="campo-etiqueta">código de la sala</span>
          <input
            className="campo-codigo"
            value={codigo}
            disabled={cargando}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
            placeholder="····"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
          />
          <span className="campo-ayuda">{invitado() ? 'ya viene en la invitación' : 'son las 4 letras grandes de la tele'}</span>
        </label>
        <label className="campo">
          <span className="campo-etiqueta">tu nombre</span>
          <input
            value={nombre}
            disabled={cargando}
            onChange={(e) => setNombre(e.target.value.slice(0, 16))}
            placeholder="como te dicen"
            autoComplete="nickname"
            enterKeyHint="go"
          />
        </label>
        {error !== null && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={!puede}>
          {cargando ? 'entrando…' : 'entrar'}
        </button>
        <span className="campo-ayuda">
          {invitado() ? (
            'El juego lo vas a ver acá, arriba de los botones.'
          ) : (
            <>
              Este juego necesita una pantalla grande: abrí <strong>{location.host}/empujones</strong> en la tele o en una compu.
            </>
          )}
        </span>
      </form>
    </Marco>
  );
}

function SalaDeEspera({
  miId,
  jugadores,
  bots,
  corta,
  cuentaRegresiva,
  codigo,
  publica,
  lejos,
  mandar,
  elegir,
}: {
  miId: string | null;
  jugadores: EnSala[];
  bots: boolean;
  corta: boolean;
  cuentaRegresiva: number | null;
  codigo: string;
  publica: string | null;
  lejos: boolean;
  mandar: (m: MensajeEntrante) => void;
  elegir: (a: Aspecto) => void;
}) {
  const asiento = Math.max(0, jugadores.findIndex((j) => j.id === miId));
  const yo = jugadores[asiento];
  const listo = yo?.listo ?? false;
  const aspectos = repartir(jugadores.map((j) => j.aspecto));
  const mio = aspectos[asiento];
  const [vistiendo, setVistiendo] = useState(false);

  return (
    <Marco
      ficha={yo && mio ? { ...cara(mio), nombre: yo.nombre } : undefined}
      derecha={<span className="sala-codigo">{codigo}</span>}
    >
      {cuentaRegresiva !== null ? (
        <div className="estado">
          <span className="cuenta" key={cuentaRegresiva}>
            {cuentaRegresiva}
          </span>
          <p>{lejos ? 'Ya arranca.' : 'Mirá la tele.'}</p>
        </div>
      ) : (
        <>
          <div className="estado">
            {mio && (
              <button type="button" className="mi-macaco" onClick={() => setVistiendo(true)}>
                <Macaco aspecto={mio} className="mi-macaco-dibujo" />
                <span>✏️ cambiar tu macaco</span>
              </button>
            )}
            <p className="estado-titulo">{listo ? '¡Listo!' : 'Ya estás adentro'}</p>
            <p>
              {listo ? 'Arranca cuando estén todos.' : 'Cuando estén todos los que van a jugar, tocá listo.'}
            </p>
          </div>
          <ul className="lista-jugadores">
            {jugadores.map((j, i) => (
              <li key={j.id}>
                {cara(aspectos[i]!).emoji} {j.id === miId ? `${j.nombre} (vos)` : j.nombre}
                <span>{j.listo ? '✓' : ''}</span>
              </li>
            ))}
          </ul>
          <BotonInvitar codigo={codigo} publica={publica} />
          <CambiarJuego mandar={mandar} discreto />
          <div className="modos" role="group" aria-label="Qué partida">
            <button type="button" aria-pressed={!corta} onClick={() => mandar({ t: 'modo', modo: 'tablero' })}>
              🏆 Con tablero<small>unos 8 minutos</small>
            </button>
            <button type="button" aria-pressed={corta} onClick={() => mandar({ t: 'modo', modo: 'corta' })}>
              👊 Corta<small>unos 3 minutos</small>
            </button>
          </div>
          <div className="acciones">
            {jugadores.length < LIMITES.mesaConBots && (
              <label className="opcion-bots">
                <input type="checkbox" checked={bots} onChange={(e) => mandar({ t: 'bots', activos: e.target.checked })} />
                completar con bots hasta {LIMITES.mesaConBots}
              </label>
            )}
            <button
              type="button"
              className={`grande ${listo ? 'secundario' : ''}`}
              onClick={() => mandar({ t: 'listo', listo: !listo })}
            >
              {listo ? 'esperá, todavía no' : 'estoy listo'}
            </button>
          </div>
          {vistiendo && mio && (
            <Vestir aspecto={mio} otros={aspectos.filter((_, i) => i !== asiento)} elegir={elegir} cerrar={() => setVistiendo(false)} />
          )}
        </>
      )}
    </Marco>
  );
}

export function App() {
  useDespierto();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState(nombreGuardado);
  const [dentro, setDentro] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [cuentaRegresiva, setCuentaRegresiva] = useState<number | null>(null);
  const [vistaJuego, setVistaJuego] = useState<VistaJugador | null>(null);
  const [enEspera, setEnEspera] = useState(false);
  const [jugadores, setJugadores] = useState<EnSala[]>([]);
  const [miId, setMiId] = useState<string | null>(null);
  const [bots, setBots] = useState(true);
  const [corta, setCorta] = useState(false);
  /** La sala tiene tele, pero este celu está en otro lado y no la ve. */
  const [lejos, setLejos] = useState(false);
  /** La página de este juego desde internet: es la que va en las invitaciones. */
  const [publica, setPublica] = useState<string | null>(null);

  const [aspecto, setAspecto] = useState(aspectoGuardado);

  const [volviendoSolo, setVolviendoSolo] = useState(false);
  const [tele, setTele] = useState<'cortada' | 'volvio' | 'cerrada'>('volvio');

  const { estado, mandar, desactualizado } = useConexion((msg) => {
    if (msg.t === 'bienvenida' && msg.jugador !== undefined) {
      setVolviendoSolo(false);
      setDentro(true);
      if (aspecto !== null) mandar({ t: 'aspecto', aspecto });
      setTele('volvio');
      setMiId(msg.jugador);
      const deLejos = estaLejos(msg.sala);
      setLejos(deLejos);
      setPublica(msg.direccionPublica ?? null);
      setCodigo(msg.sala);
      // Que al recargar la página vuelva a esta sala y no a la de un QR viejo.
      history.replaceState(null, '', direccion(msg.sala, deLejos));
      setError(null);
      setCargando(false);
    }
    if (msg.t === 'error') {
      // La vuelta automática falló (la sala ya no existe): se olvida y se
      // muestra el formulario limpio, sin un error que nadie pidió.
      if (volviendoSolo && (msg.codigo === 'sala_inexistente' || msg.codigo === 'sesion_invalida')) {
        localStorage.removeItem('empujones.sesion');
        localStorage.removeItem('empujones.sala');
        setVolviendoSolo(false);
        setCargando(false);
        setCodigo('');
        // Estaba jugando: hay que decirle que la sala ya no está.
        if (dentro) setTele('cerrada');
        return;
      }
      if (msg.codigo === 'sesion_invalida') {
        localStorage.removeItem('empujones.sesion');
        localStorage.removeItem('empujones.sala');
        mandar({ t: 'unirse', sala: codigo, nombre: nombre.trim() });
        return;
      }
      setError(
        msg.codigo === 'sala_inexistente' && invitado()
          ? 'Esa sala ya se cerró. Pedí que te inviten de nuevo.'
          : (ERRORES[msg.codigo] ?? msg.mensaje),
      );
      setCargando(false);
    }
    if (msg.t === 'sala') {
      setCuentaRegresiva(msg.cuentaRegresiva ?? null);
      setJugadores(msg.jugadores);
      setBots(msg.bots);
      setCorta(msg.modo === 'corta');
      setVistaJuego(null);
      // Volvieron todos a la sala: el que esperaba ya está adentro.
      setEnEspera(false);
    }
    if (msg.t === 'jugador') {
      setEnEspera(false);
      setVistaJuego(msg.vista);
    }
    if (msg.t === 'en_espera') setEnEspera(true);
    if (msg.t === 'tele') {
      setTele(msg.estado);
      if (msg.estado === 'cerrada') {
        localStorage.removeItem('empujones.sesion');
        localStorage.removeItem('empujones.sala');
      }
    }
  });

  useEffect(() => {
    const sala = new URLSearchParams(window.location.search).get('sala');
    if (sala) setCodigo(sala.toUpperCase().slice(0, 4));
  }, []);

  // Cada vez que el socket abre —al cargar, al recargar, o porque se cortó el
  // WiFi— el servidor no sabe quién es este socket hasta que se presenta. Si
  // hay sesión guardada para esta sala, se presenta solo y vuelve a su asiento:
  // a nadie se le pide que escriba de nuevo su nombre.
  useEffect(() => {
    if (estado !== 'abierta') return;
    const sala = localStorage.getItem('empujones.sala');
    const sesion = localStorage.getItem('empujones.sesion');
    const guardado = localStorage.getItem('empujones.nombre');
    const salaUrl = new URLSearchParams(window.location.search).get('sala')?.toUpperCase();
    if (!sala || !sesion || !guardado || (salaUrl && salaUrl !== sala)) return;
    setCodigo(sala);
    setNombre(guardado);
    setVolviendoSolo(true);
    mandar({ t: 'unirse', sala, nombre: guardado, sesion });
  }, [estado, mandar]);

  // Si el servidor no contesta, el formulario no puede quedar bloqueado.
  useEffect(() => {
    if (!cargando) return;
    const reloj = setTimeout(() => {
      setCargando(false);
      setError('No llegó respuesta del servidor. Probá de nuevo.');
    }, 8000);
    return () => clearTimeout(reloj);
  }, [cargando]);

  const elegir = (a: Aspecto) => {
    setAspecto(a);
    guardarAspecto(a);
    mandar({ t: 'aspecto', aspecto: a });
  };

  const entrar = () => {
    if (cargando) return;
    setCargando(true);
    setError(null);
    guardarNombre(nombre.trim());
    const salaGuardada = localStorage.getItem('empujones.sala');
    const sesionGuardada = localStorage.getItem('empujones.sesion');
    mandar({
      t: 'unirse',
      sala: codigo,
      nombre: nombre.trim(),
      ...(salaGuardada === codigo && sesionGuardada ? { sesion: sesionGuardada } : {}),
    });
  };

  // Recargarse solo ya se intentó una vez en `conexion.ts` y no alcanzó: acá el
  // problema no es el caché, así que se dice y no se reintenta en loop.
  if (desactualizado) {
    return (
      <Marco>
        <div className="estado">
          <p className="estado-etiqueta">esta pantalla quedó vieja</p>
          <p className="estado-titulo">El servidor se actualizó.</p>
          <p className="estado-texto">Cerrá la pestaña y volvé a entrar con el código de la sala.</p>
        </div>
      </Marco>
    );
  }

  if (estado !== 'abierta') {
    return (
      <Marco>
        <div className="estado">
          <p className="estado-etiqueta">{estado === 'cerrada' ? 'se cortó' : 'conectando'}</p>
          <p className="estado-titulo">{estado === 'cerrada' ? 'Reconectando…' : 'Un segundo…'}</p>
          {dentro && <p className="estado-texto">No cierres la pestaña: volvés a tu lugar solo.</p>}
        </div>
      </Marco>
    );
  }

  if (tele !== 'volvio') return <SinTele cerrada={tele === 'cerrada'} />;

  if (enEspera) {
    return (
      <Marco ficha={{ color: '#6b6b6b', emoji: '⏳', nombre: nombre || 'vos' }}>
        <div className="estado">
          <span className="estado-icono" aria-hidden>
            ⏳
          </span>
          <p className="estado-titulo">La partida ya empezó.</p>
          <p className="estado-texto">
            Entrás en la próxima: cuando termine, alguien pide otra y quedás adentro. Dura hasta ocho minutos.
          </p>
        </div>
      </Marco>
    );
  }

  if (vistaJuego) return <JuegoControl vista={vistaJuego} mandar={mandar} lejos={lejos} codigo={codigo} elegir={elegir} />;

  if (!dentro && volviendoSolo) {
    return (
      <Marco>
        <div className="estado">
          <p className="estado-etiqueta">volviendo</p>
          <p className="estado-titulo">A tu lugar…</p>
        </div>
      </Marco>
    );
  }

  if (!dentro) {
    return (
      <Entrada
        codigo={codigo}
        setCodigo={setCodigo}
        nombre={nombre}
        setNombre={setNombre}
        error={error}
        cargando={cargando}
        entrar={entrar}
      />
    );
  }

  return (
    <SalaDeEspera
      miId={miId}
      jugadores={jugadores}
      bots={bots}
      corta={corta}
      cuentaRegresiva={cuentaRegresiva}
      codigo={codigo}
      publica={publica}
      lejos={lejos}
      mandar={mandar}
      elegir={elegir}
    />
  );
}
