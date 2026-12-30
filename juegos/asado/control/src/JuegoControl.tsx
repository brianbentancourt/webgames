/** El celular durante la partida: dos flechas, un botón y un renglón que dice qué te pasa. */

import { useEffect, useState } from 'react';
import { cara, type Aspecto, type MensajeEntrante, type Paso, type VistaJugador } from '@asado/core';
import { Mando } from './Mando.js';
import { Abandonar, irse } from './Abandonar.js';
import { CambiarJuego } from './CambiarJuego.js';
import { Marco } from './Marco.js';
import { Pantalla } from './Pantalla.js';
import { Vestir } from './Vestir.js';

type Mandar = (m: MensajeEntrante) => void;
/** `aspecto`: lo último que eligió, que puede no ser lo que tuvo puesto en esta partida. */
type Ropa = { aspecto: Aspecto | null; elegir: (a: Aspecto) => void };
type Cartel = [titulo: string, detalle: string];

function cartelDelPaso({ que, cuantas, por }: Paso): Cartel {
  switch (que) {
    case 'cayo':
      return ['¡Te caíste!', 'Flotá hasta alguien'];
    case 'atras':
      return ['Quedaste atrás', 'Alcanzalos flotando'];
    case 'picotazo':
      if (por !== 'paloma') return [por === 'vapor' ? '¡El vapor!' : '¡Una maceta!', `${cuantas > 0 ? `Te tiró ${cuantas}. ` : ''}${por === 'vapor' ? 'Pasá cuando para' : 'Mirá la sombra'}`];
      return ['¡Una paloma!', cuantas > 0 ? `Te tiró ${cuantas}. Saltales arriba` : 'Saltales arriba para espantarlas'];
    case 'siguio':
      return [`¡Ahora vale ${cuantas}!`, 'Si te caés, perdés todo'];
    case 'revento':
      return [`¡${por} te rescató!`, ''];
    case 'pase':
      return [`¡${por} te pasó una!`, ''];
    case 'guardo':
      return [`¡Guardaste ${cuantas}!`, ''];
  }
}

const VIBRA: Partial<Record<Paso['que'], number | number[]>> = { cayo: [70, 40, 90], picotazo: [60, 40, 60], revento: 30, pase: 30 };

/** Lo que recién pasó, un ratito. El teléfono vibra: los ojos están en la tele. */
function usePaso(paso: Paso | null): Paso | null {
  const [visto, setVisto] = useState<Paso | null>(null);
  // El que ya estaba cuando entró (recargó la página) no se repite.
  const [desde] = useState(paso?.n ?? 0);
  const n = paso?.n ?? 0;
  useEffect(() => {
    if (paso === null || n <= desde) return;
    const vibra = VIBRA[paso.que];
    if (vibra !== undefined) navigator.vibrate?.(vibra);
    setVisto(paso);
    const id = setTimeout(() => setVisto(null), 1400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return visto;
}

/** `pantalla`: el código de la sala cuya terraza hay que mostrar acá. `null`: hay tele. */
function Jugar({ vista, mandar, pantalla }: { vista: VistaJugador; mandar: Mandar; pantalla: string | null }) {
  const { yo, fase } = vista;
  const { nombre, aspecto } = vista.jugadores.find((j) => j.id === yo.id)!;
  const { emoji, color } = cara(aspecto);
  const paso = usePaso(yo.paso);

  let cartel: Cartel;
  if (paso !== null) cartel = cartelDelPaso(paso);
  else if (yo.burbuja) cartel = ['¡En la burbuja!', 'Flotá hasta alguien para que te reviente'];
  else if (yo.banca > 0) cartel = [yo.banca === 1 ? '¡Estás bancando a uno!' : `¡Estás bancando a ${yo.banca}!`, 'Podés caminar. Si saltás, se caen'];
  else if (fase === 'calienta') cartel = [`Sos ${emoji}: probá los botones`, 'Corré, saltá y tirá empanadas'];
  else if (yo.llego) cartel = ['¡Llegaste al asado!', 'Esperando al resto'];
  else if (yo.lleva > 0) cartel = [yo.vale > yo.lleva ? `🥟 Lo que llevás vale ${yo.vale}` : `🥟 Llevás ${yo.lleva}`, 'Frená en un tanque para guardar'];
  else cartel = [pantalla ? '¡A la parrilla!' : 'Mirá la tele', 'Juntá empanadas y lleguen todos'];

  return (
    <div className={`jugar ${pantalla ? 'con-pantalla' : ''}`}>
      <header className="jugar-barra">
        <span className="ficha">
          <span className="ficha-cara" style={{ background: color }} aria-hidden>
            {emoji}
          </span>
          <span className="ficha-nombre">{nombre}</span>
        </span>
        <p className={`cartel ${paso?.que ?? ''}`}>
          {cartel[0]}
          <small>{cartel[1]}</small>
        </p>
        <Abandonar mandar={mandar} />
      </header>
      {pantalla && <Pantalla codigo={pantalla} />}
      <Mando color={color} sopla={yo.burbuja} tiene={yo.burbuja ? 0 : fase === 'calienta' ? 1 : yo.lleva} mandar={mandar} />
    </div>
  );
}

/** Qué sigue: otra, a la sala, o me voy. */
function Despues({ vista, mandar, aspecto, elegir }: { vista: VistaJugador; mandar: Mandar } & Ropa) {
  const [vistiendo, setVistiendo] = useState(false);
  const puesto = aspecto ?? vista.jugadores.find((j) => j.id === vista.yo.id)?.aspecto;
  const { voto } = vista.final!;
  const yaVote = voto.otraVez.includes(vista.yo.id);
  const nombres = (ids: string[]) => ids.map((id) => vista.jugadores.find((j) => j.id === id)?.nombre ?? '?').join(', ');

  // Sin un div que los agrupe: la barra de abajo se fija contra toda la pantalla.
  return (
    <>
      {voto.otraVez.length > 0 && (
        <p className="voto">
          Quieren otra: {nombres(voto.otraVez)}
          {voto.faltan.length > 0 && <small>{voto.faltan.length === 1 ? 'falta 1' : `faltan ${voto.faltan.length}`}</small>}
        </p>
      )}
      <div className="acciones">
        <button type="button" className="grande" disabled={yaVote} onClick={() => mandar({ t: 'revancha' })}>
          {yaVote ? 'esperando a los demás…' : '🔁 otra vez'}
        </button>
        {yaVote && voto.sinEsperar && (
          <button type="button" className="grande secundario" onClick={() => mandar({ t: 'revancha', forzar: true })}>
            arrancar sin esperar
          </button>
        )}
      </div>
      <button type="button" className="grande secundario" onClick={() => mandar({ t: 'volver_sala' })}>
        volver a la sala
        <small>para que entre alguien más</small>
      </button>
      <button type="button" className="grande secundario" onClick={() => setVistiendo(true)}>
        cambiar tu macaco
        <small>para la próxima partida</small>
      </button>
      {vistiendo && puesto && (
        <Vestir
          aspecto={puesto}
          otros={vista.jugadores.filter((j) => j.id !== vista.yo.id).map((j) => j.aspecto)}
          elegir={elegir}
          cerrar={() => setVistiendo(false)}
        />
      )}
      <CambiarJuego mandar={mandar} />
      <button type="button" className="salir" onClick={() => irse(mandar)}>
        salir del juego
      </button>
    </>
  );
}

function Final({ vista, mandar, ...ropa }: { vista: VistaJugador; mandar: Mandar } & Ropa) {
  const { gano, faltaron, estrellas, guardadas, premio } = vista.final!;
  return (
    <>
      <div className="estado">
        <span className="estado-icono">{gano ? '🥩🌽' : '💨'}</span>
        <p className="estado-titulo">{gano ? (faltaron ? 'Llegaron, pero no todos' : '¡Llegaron al asado!') : 'Se apagó el fuego'}</p>
        {gano && (
          <p>
            {'⭐'.repeat(estrellas)} · {guardadas} empanadas entre todos
          </p>
        )}
      </div>
      {premio && (
        <p className="premio-celu">
          {premio.icono} {premio.titulo}
          <small>{premio.detalle}</small>
        </p>
      )}
      <Despues vista={vista} mandar={mandar} {...ropa} />
    </>
  );
}

export function JuegoControl({
  vista,
  mandar,
  lejos,
  codigo,
  ...ropa
}: { vista: VistaJugador; mandar: Mandar; lejos: boolean; codigo: string } & Ropa) {
  if (vista.fase !== 'final') return <Jugar vista={vista} mandar={mandar} pantalla={lejos ? codigo : null} />;
  const yo = vista.jugadores.find((j) => j.id === vista.yo.id);
  return (
    <Marco ficha={yo && { ...cara(yo.aspecto), nombre: yo.nombre }}>
      <Final vista={vista} mandar={mandar} {...ropa} />
    </Marco>
  );
}
