/**
 * El registro de juegos. Es la única lista: de acá salen las rutas que se montan,
 * el JSON que consume el menú y, cuando existan los motores, cuál se instancia
 * para cada sala.
 *
 * Agregar un juego es agregar una entrada acá y una carpeta en `/juegos`. Si
 * alguna vez hace falta tocar el servidor para que un juego funcione, la costura
 * está en el lugar equivocado.
 */

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import type { Montaje } from './estaticos.js';

export const raizRepo = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');

export interface FichaJuego {
  /** Va en la URL: `/salvese`. */
  id: string;
  nombre: string;
  /** Una línea. Es lo que se lee en el menú, a tres metros o en la mano. */
  resumen: string;
  jugadores: string;
  minutos: number;
  /** `jugable` aparece en el menú; `en_obra` se muestra apagado y no se puede abrir. */
  estado: 'jugable' | 'en_obra';
  /** Carpeta del juego dentro de `/juegos`. */
  carpeta: string;
}

export const JUEGOS: readonly FichaJuego[] = [
  {
    id: 'salvese',
    nombre: 'Sálvese Quien Pueda',
    resumen: 'Corré por el oro y tirá bombas donde creas que van a estar los demás. Todos a la vez.',
    jugadores: '1 a 10',
    minutos: 4,
    estado: 'jugable',
    carpeta: 'salvese',
  },
  {
    id: 'unamas',
    nombre: '¡Una más!',
    resumen: 'Pedí otra carta o plantate. Si repetís número, perdés la ronda.',
    jugadores: '1 a 10',
    minutos: 7,
    estado: 'jugable',
    carpeta: 'unamas',
  },
  {
    id: 'avalancha',
    nombre: 'Avalancha',
    resumen: 'Duelo de nieve: juntá bolas iguales y tirale rocas al otro.',
    jugadores: '1 a 2',
    minutos: 6,
    estado: 'jugable',
    carpeta: 'avalancha',
  },
  {
    id: 'naval',
    nombre: 'Batalla Naval',
    resumen: 'Dos equipos, dos flotas escondidas. Pónganse de acuerdo dónde disparar.',
    jugadores: '1 a 10',
    minutos: 10,
    estado: 'jugable',
    carpeta: 'naval',
  },
  {
    id: 'colado',
    nombre: 'El Colado',
    resumen: 'Dibujen juntos una palabra, un trazo cada uno. Hay uno que no sabe cuál es.',
    jugadores: '3 a 10',
    minutos: 10,
    estado: 'jugable',
    carpeta: 'colado',
  },
  {
    id: 'carpinchos',
    nombre: 'Gran Premio Carpincho',
    resumen: 'Apostá en plena carrera. Los carpinchos se trepan unos a otros y el último puede ganar.',
    jugadores: '1 a 10',
    minutos: 6,
    estado: 'jugable',
    carpeta: 'carpinchos',
  },
  {
    id: 'rebote',
    nombre: 'Rebote',
    resumen: 'Tanques en un laberinto y balas que rebotan. El celu es el joystick; la tele, la pista.',
    jugadores: '1 a 10',
    minutos: 5,
    estado: 'jugable',
    carpeta: 'rebote',
  },
  {
    id: 'bondi',
    nombre: 'Se llenó el bondi',
    resumen: 'Mandá a tu gente a la parada. El sexto no entra y se come las quejas de todos.',
    jugadores: '1 a 10',
    minutos: 6,
    estado: 'jugable',
    carpeta: 'bondi',
  },
  {
    id: 'asado',
    nombre: 'Todos al asado',
    resumen: 'Corran, salten y háganse torre para llegar juntos a la parrilla antes de que se apague el fuego.',
    jugadores: '1 a 10',
    minutos: 2,
    estado: 'jugable',
    carpeta: 'asado',
  },
  {
    id: 'empujones',
    nombre: 'A los empujones',
    resumen: 'Minijuegos cortos con un solo botón: empujar. El último le elige una maldad al primero.',
    jugadores: '1 a 10',
    minutos: 4,
    estado: 'jugable',
    carpeta: 'empujones',
  },
];

/**
 * Rutas de estáticos. El menú va en la raíz; cada juego cuelga de su id, y su
 * cliente de celular de `/<id>/control`.
 */
export function montajes(): Montaje[] {
  const candidatos: Montaje[] = [{ prefijo: '/', raiz: resolve(raizRepo, 'apps/portal/dist') }];

  for (const juego of JUEGOS) {
    const base = resolve(raizRepo, 'juegos', juego.carpeta);
    candidatos.push(
      { prefijo: `/${juego.id}/`, raiz: resolve(base, 'tv/dist') },
      { prefijo: `/${juego.id}/control/`, raiz: resolve(base, 'control/dist') },
    );
  }

  // Sin builds no se monta nada: en desarrollo cada cliente lo sirve su propio Vite.
  return candidatos.filter((m) => existsSync(m.raiz));
}
