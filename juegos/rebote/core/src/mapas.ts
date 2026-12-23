/**
 * Los mapas. Se dibuja media pantalla y la otra mitad sale sola, así son parejos
 * para todos. `.` piso, `#` pared, `+` ladrillo (se rompe), `o` barril (explota).
 */

export const ANCHO = 26;
export const ALTO = 12;

/** Todas las filas pegadas: ANCHO × ALTO letras. */
export type Mapa = string;

interface Plano {
  nombre: string;
  /** La otra mitad: en espejo, o además patas para arriba. */
  copia: 'espejo' | 'vuelta';
  mitad: string[];
}

const PLANOS: Plano[] = [
  {
    nombre: 'El patio',
    copia: 'espejo',
    mitad: [
      '.............',
      '.##...+...##.',
      '.#....+....#.',
      '......+......',
      '...##....o...',
      '...#.....+...',
      '...#.....+...',
      '...##....o...',
      '......+......',
      '.#....+....#.',
      '.##...+...##.',
      '.............',
    ],
  },
  {
    nombre: 'El conventillo',
    copia: 'vuelta',
    mitad: [
      '....#........',
      '.##.#..##.##.',
      '.#..+..#...#.',
      '.#.##..#.#.#.',
      '.........#...',
      '.##.##.#...#.',
      '.#...#.##.##.',
      '.#.#.........',
      '.....##.#.##.',
      '.##.....#..#.',
      '.#..##.+..o..',
      '...o.........',
    ],
  },
  {
    nombre: 'El polvorín',
    copia: 'vuelta',
    mitad: [
      '.............',
      '.++..#...o...',
      '.+o..#.......',
      '.....#..##...',
      '..........#..',
      '###..o....#..',
      '.........+...',
      '...#.....+..o',
      '...#..##.....',
      '...#......##.',
      '.o......+....',
      '........+....',
    ],
  },
  {
    nombre: 'Las trincheras',
    copia: 'vuelta',
    mitad: [
      '.............',
      '..######..+..',
      '..........+..',
      '.............',
      '.####...####.',
      '........#....',
      '....#........',
      '.####...####.',
      '.............',
      '..+..........',
      '..+..######..',
      '.............',
    ],
  },
  {
    nombre: 'El damero',
    copia: 'espejo',
    mitad: [
      '.............',
      '.#..+..#..+..',
      '.............',
      '..+..#..+..#.',
      '.............',
      '.#..o..+..#..',
      '..#..+..o..#.',
      '.............',
      '.+..#..+..#..',
      '.............',
      '..#..+..#..+.',
      '.............',
    ],
  },
  {
    nombre: 'Los cuartos',
    copia: 'espejo',
    mitad: [
      '......#......',
      '......#...o..',
      '......+......',
      '..##..#..##..',
      '..#........#.',
      '.............',
      '##+##....##+#',
      '.............',
      '..#........#.',
      '..##..#..##..',
      '......+......',
      '..o...#......',
    ],
  },
];

const reves = (fila: string) => [...fila].reverse().join('');

export const MAPAS: readonly { nombre: string; mapa: Mapa }[] = PLANOS.map(({ nombre, copia, mitad }) => ({
  nombre,
  mapa: mitad.map((fila, y) => fila + reves(copia === 'espejo' ? fila : mitad[ALTO - 1 - y]!)).join(''),
}));

/** Afuera del mapa es todo pared. */
export const celda = (m: Mapa, cx: number, cy: number): string =>
  cx < 0 || cy < 0 || cx >= ANCHO || cy >= ALTO ? '#' : m[cy * ANCHO + cx]!;

export const esPiso = (m: Mapa, cx: number, cy: number) => celda(m, cx, cy) === '.';

export const conCelda = (m: Mapa, cx: number, cy: number, que: string): Mapa => {
  const i = cy * ANCHO + cx;
  return m.slice(0, i) + que + m.slice(i + 1);
};

/** Los índices de todas las casillas por las que se puede andar. */
export const pisos = (m: Mapa): number[] => [...m].flatMap((c, i) => (c === '.' ? [i] : []));

/** El centro de una casilla. */
export const centro = (i: number) => ({ x: (i % ANCHO) + 0.5, y: Math.floor(i / ANCHO) + 0.5 });

export const indiceDe = (p: { x: number; y: number }) => Math.floor(p.y) * ANCHO + Math.floor(p.x);
