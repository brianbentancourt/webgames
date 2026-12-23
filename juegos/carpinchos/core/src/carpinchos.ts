/** Los cinco que corren. El índice es su identidad en todo el juego. */

export type Carpincho = number;

export interface FichaCarpincho {
  nombre: string;
  color: string;
  /** El color de la sombra del pelaje y de las patas. */
  oscuro: string;
  lema: string;
}

export const CARPINCHOS: readonly FichaCarpincho[] = [
  { nombre: 'Mate', color: '#4caf50', oscuro: '#2c7a35', lema: 'Amargo, pero parejo.' },
  { nombre: 'Milanga', color: '#f0532d', oscuro: '#a83016', lema: 'Va con todo. Y con fritas.' },
  { nombre: 'Churro', color: '#ffc21f', oscuro: '#b9820a', lema: 'Relleno de confianza.' },
  { nombre: 'Termo', color: '#2f8fe0', oscuro: '#1a5c99', lema: 'No se calienta por nada.' },
  { nombre: 'Alfajor', color: '#9a5fd6', oscuro: '#65379b', lema: 'Triple. Jamás simple.' },
];

export const TODOS: readonly Carpincho[] = CARPINCHOS.map((_, i) => i);

export const nombreCarpincho = (c: Carpincho) => CARPINCHOS[c]!.nombre;
