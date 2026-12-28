/**
 * El celular durante la partida: el mismo mapa que la tele, para tocar adónde ir.
 * Sin bomba es un toque. Con bomba son dos: dónde me paro y dónde la tiro.
 */

import { useEffect, useRef, useState } from 'react';
import type { MensajeEntrante, Pos, VistaJugador } from '@salvese/core';
import { adentro, clave, explosion, igual, personaje, total } from '@salvese/core';
import { Abandonar, irse } from './Abandonar.js';
import { BotonSonido } from './BotonSonido.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { sonidos } from './sonido.js';

function useSegundos(restanteMs: number | null, paso: number): number | null {
  const [vence, setVence] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    setVence(restanteMs === null ? null : Date.now() + restanteMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, restanteMs === null]);
  useEffect(() => {
    if (vence === null) return;
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, [vence]);
  return vence === null ? null : Math.max(0, Math.ceil((vence - ahora) / 1000));
}

function Mapa({
  vista,
  alcanzables,
  destino,
  bomba,
  apuntando,
  tocar,
}: {
  vista: VistaJugador;
  alcanzables: Pos[];
  destino: Pos | null;
  bomba: Pos | null;
  /** Eligiendo dónde cae la bomba: todo el mapa es tocable. */
  apuntando: boolean;
  tocar: ((p: Pos) => void) | null;
}) {
  const rocas = new Set(vista.rocas.map(clave));
  const puedo = new Set(alcanzables.map(clave));
  const zona = new Set(bomba ? explosion(vista, bomba).map(clave) : []);

  return (
    <div
      className={`mapa ${apuntando ? 'mapa-apuntando' : ''}`}
      style={{ gridTemplateColumns: `repeat(${vista.ancho}, 1fr)` }}
    >
      {Array.from({ length: vista.ancho * vista.alto }, (_, i) => {
        const p = { x: i % vista.ancho, y: Math.floor(i / vista.ancho) };
        const k = clave(p);
        const gente = vista.jugadores.filter((j) => igual(j.pos, p));
        const yo = gente.find((j) => j.id === vista.yo.id);
        const otro = yo ?? gente[0];
        const oro = vista.oro.find((o) => igual(o, p));
        const cofre = vista.cofre && igual(vista.cofre, p) ? vista.cofre : null;
        const seca = adentro(vista, p);
        const peligra = seca && vista.subeAgua && !adentro(vista, p, vista.nivel + 1);
        const carpa = vista.carpa && igual(vista.carpa, p);
        const activa = tocar !== null && seca && (apuntando || puedo.has(k));
        return (
          <button
            key={k}
            type="button"
            disabled={!activa}
            aria-label={`casilla ${p.x + 1}, ${p.y + 1}`}
            onClick={() => tocar?.(p)}
            className={[
              'celda',
              !seca ? 'celda-agua' : '',
              peligra ? 'celda-peligro' : '',
              !apuntando && puedo.has(k) ? 'celda-puedo' : '',
              destino && igual(destino, p) ? 'celda-destino' : '',
              zona.has(k) ? 'celda-zona' : '',
              yo ? 'celda-yo' : '',
            ].join(' ')}
          >
            {!seca ? null : rocas.has(k) ? (
              '🪨'
            ) : otro ? (
              <span className="peon" style={{ background: personaje(otro.asiento).color }}>
                {personaje(otro.asiento).emoji}
              </span>
            ) : cofre ? (
              '🎁'
            ) : carpa ? (
              '⛺'
            ) : oro ? (
              <span className="moneda">{oro.v}</span>
            ) : null}
            {bomba && igual(bomba, p) && <span className="celda-bomba">💣</span>}
          </button>
        );
      })}
    </div>
  );
}

function Eleccion({ vista, mandar }: { vista: VistaJugador; mandar: (m: MensajeEntrante) => void }) {
  const [conBomba, setConBomba] = useState(false);
  const [paso, setPaso] = useState<Pos | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const segundos = useSegundos(vista.restanteMs, vista.paso);
  const jugada = cambiando ? null : vista.yo.jugada;
  const hayBomba = vista.yo.conBomba.length > 0;

  useEffect(() => {
    try {
      navigator.vibrate?.(50);
    } catch {
      // sin vibración, sin drama
    }
  }, []);

  const enviar = (ir: Pos, bomba: Pos | null) => {
    mandar({ t: 'jugar', ir, bomba });
    setCambiando(false);
    setPaso(null);
  };

  const elegirModo = (bomba: boolean) => {
    setConBomba(bomba);
    setPaso(null);
    setCambiando(true);
  };

  const tocar = (p: Pos) => {
    if (!conBomba) enviar(p, null);
    else if (paso === null) setPaso(p);
    else enviar(paso, p);
  };

  let ayuda: string;
  if (jugada) ayuda = '¡Listo! Tocá un botón si querés cambiar.';
  else if (!conBomba) ayuda = 'Tocá adónde correr';
  else if (paso === null) ayuda = '1) Tocá dónde te parás';
  else ayuda = '2) Tocá dónde cae la bomba';

  return (
    <>
      <div className="modos">
        <button type="button" className={`modo ${!conBomba ? 'activo' : ''}`} onClick={() => elegirModo(false)}>
          🏃 correr
        </button>
        <button
          type="button"
          className={`modo modo-bomba ${conBomba ? 'activo' : ''}`}
          disabled={!hayBomba}
          onClick={() => elegirModo(true)}
        >
          💣 {hayBomba ? 'bomba' : 'recargando'}
        </button>
        <span className={`segundos ${segundos !== null && segundos <= 5 ? 'urgente' : ''}`}>{segundos}</span>
      </div>
      <p className="ayuda-turno">
        {ayuda}
        {vista.subeAgua && <small>🌊 Lo azul se inunda este turno</small>}
      </p>
      <Mapa
        vista={vista}
        alcanzables={conBomba ? (paso === null ? vista.yo.conBomba : []) : vista.yo.correr}
        destino={jugada?.ir ?? paso}
        bomba={jugada?.bomba ?? null}
        apuntando={!jugada && conBomba && paso !== null}
        tocar={jugada ? null : tocar}
      />
    </>
  );
}

/** Lo que me pasó suena cuando se lo cuenta: el celular no ve la jugada de los demás. */
function useSonidos(vista: VistaJugador, contado: boolean): void {
  useEffect(() => {
    if (vista.fase === 'elegir') sonidos.turno();
    if (vista.fase === 'final') sonidos.fanfarria();
  }, [vista.fase, vista.turno]);
  useEffect(() => {
    const r = vista.resumen;
    if (!contado || r === null) return;
    if (r.volado !== null || r.pegue !== null) sonidos.boom();
    else if (r.mojado !== null) sonidos.agua();
    else if (r.guardado > 0) sonidos.guardar();
    else if (r.ganado < 0) sonidos.choque();
    else if (r.ganado > 0) sonidos.moneda();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso, contado]);
}

/** `false` mientras la tele todavía está contando el turno: el celu no se adelanta. */
function useContado(vista: VistaJugador): boolean {
  const enMs = vista.resumen?.enMs ?? null;
  const [paso, setPaso] = useState<number | null>(null);
  useEffect(() => {
    if (enMs === null) return;
    const id = setTimeout(() => setPaso(vista.paso), enMs);
    return () => clearTimeout(id);
  }, [vista.paso, enMs]);
  return enMs === null || paso === vista.paso;
}

function Resumen({ vista, contado, lejos }: { vista: VistaJugador; contado: boolean; lejos: boolean }) {
  const r = vista.resumen;
  const fuerte = contado && r !== null && (r.volado !== null || r.pegue !== null || r.mojado !== null);
  useEffect(() => {
    try {
      if (fuerte) navigator.vibrate?.([80, 60, 120]);
    } catch {
      // sin vibración, sin drama
    }
  }, [fuerte]);

  const y = (n: string[]) => (n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);
  const menos = (n: number) => (n > 0 ? ` −${n}` : '');
  // Lo más importante va grande; el resto, abajo en chico.
  const cosas: [icono: string, texto: string, tono: 'bien' | 'mal' | 'neutro'][] = [];
  if (r && contado) {
    if (r.volado) {
      const otros = r.volado.por.filter((n) => n !== 'vos');
      cosas.push(
        otros.length === 0
          ? ['🤡', `¡Te volaste solo!${menos(r.volado.cuanto)}`, 'mal']
          : ['💥', `¡Te ${otros.length > 1 ? 'volaron' : 'voló'} ${y(otros)}!${menos(r.volado.cuanto)}`, 'mal'],
      );
    }
    if (r.pegue) cosas.push(['🎯', `¡Volaste a ${y(r.pegue.a)}!${r.pegue.botin > 0 ? ` +${r.pegue.botin}` : ''}`, 'bien']);
    if (r.mojado !== null) cosas.push(['🌊', `¡Te agarró el agua!${menos(r.mojado)}`, 'mal']);
    if (r.guardado > 0) cosas.push(['⛺', `Guardaste ${r.guardado}`, 'bien']);
    if (r.ganado < 0) cosas.push(['🤜', `Te robaron ${-r.ganado}`, 'mal']);
    if (r.ganado > 0) cosas.push(['🪙', `+${r.ganado} de oro`, 'bien']);
  }
  const [icono, titulo, tono] = cosas[0] ?? ['👀', contado ? 'Esta vez, nada' : lejos ? 'A ver qué pasó…' : 'Mirá la tele', 'neutro'];
  return (
    <div key={String(contado)} className={`estado estado-${tono}`}>
      <span className="estado-icono">{icono}</span>
      <p className="estado-titulo">{titulo}</p>
      {cosas.length > 1 && (
        <p>
          {cosas
            .slice(1)
            .map(([i, t]) => `${i} ${t}`)
            .join(' · ')}
        </p>
      )}
    </div>
  );
}

export function JuegoControl({
  vista,
  mandar,
  lejos,
}: {
  vista: VistaJugador;
  mandar: (m: MensajeEntrante) => void;
  lejos: boolean;
}) {
  const [pidio, setPidio] = useState(false);
  useEffect(() => {
    if (vista.fase !== 'final') setPidio(false);
  }, [vista.fase]);

  const yo = vista.jugadores.find((j) => j.id === vista.yo.id)!;
  const ficha = { ...personaje(yo.asiento), nombre: yo.nombre };
  const contado = useContado(vista);
  useSonidos(vista, contado);
  // Hasta que la tele lo cuente, arriba queda el oro de antes.
  const visto = useRef({ oro: yo.oro, guardado: yo.guardado });
  if (contado) visto.current = { oro: yo.oro, guardado: yo.guardado };
  const oro = (
    <span className="mi-oro">
      🪙 {total(visto.current)}
      {vista.turno > 0 && vista.fase !== 'final' && (
        <small>
          {visto.current.guardado > 0 && `⛺ ${visto.current.guardado} a salvo · `}
          turno {vista.turno}/{vista.turnos}
        </small>
      )}
    </span>
  );

  if (vista.fase === 'final' && vista.final) {
    const f = vista.final;
    return (
      <Marco ficha={ficha} derecha={oro}>
        <div className="estado">
          <span className="estado-icono">{f.puesto === 1 ? '🏆' : f.puesto === f.de ? '🪦' : '🎒'}</span>
          <p className="estado-titulo">{f.puesto === 1 ? '¡Ganaste!' : `Saliste ${f.puesto}º de ${f.de}`}</p>
          {f.premios.map((p) => (
            <p key={p} className="premio-celu">
              {p}
            </p>
          ))}
        </div>
        <div className="acciones">
          <button
            type="button"
            className="grande"
            disabled={pidio}
            onClick={() => {
              setPidio(true);
              mandar({ t: 'revancha' });
            }}
          >
            {pidio ? 'arrancando…' : 'revancha'}
          </button>
        </div>
        <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
          volver a la sala
        </button>
        <CambiarJuego mandar={mandar} />
        <button type="button" className="salir" onClick={() => irse(mandar)}>
          salir del juego
        </button>
      </Marco>
    );
  }

  return (
    <Marco
      ficha={ficha}
      derecha={
        <>
          {oro}
          {lejos && <BotonSonido />}
          <Abandonar mandar={mandar} />
        </>
      }
    >
      {vista.fase === 'elegir' ? (
        <Eleccion key={vista.turno} vista={vista} mandar={mandar} />
      ) : (
        <>
          {vista.fase === 'intro' ? (
            <div className="estado">
              <span className="estado-icono">{ficha.emoji}</span>
              <p className="estado-titulo">Sos este</p>
              <p>{lejos ? 'En unos segundos se elige. El ? tiene todas las reglas.' : 'Miren la tele: en unos segundos se elige.'}</p>
            </div>
          ) : (
            <Resumen vista={vista} contado={contado} lejos={lejos} />
          )}
          {contado && <Mapa vista={vista} alcanzables={[]} destino={null} bomba={null} apuntando={false} tocar={null} />}
        </>
      )}
    </Marco>
  );
}
