/** Un carpincho de perfil, mirando a la meta. El color dice quién es; el dibujo del lomo, también. */

import { CARPINCHOS, type Carpincho as Id } from '@carpinchos/core';

const LOMO = [
  // Mate
  <g key="0">
    <path d="M47 33 L41 45" stroke="#8d99a6" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M33 44 H51 C54 54 49 62 42 62 C35 62 30 54 33 44Z" fill="#7a4a22" />
    <path d="M32 44 H52" stroke="#3f7d2c" strokeWidth="4" strokeLinecap="round" />
  </g>,
  // Milanga
  <g key="1">
    <path d="M29 50 C27 41 37 35 45 38 C55 38 59 46 54 53 C50 61 38 62 33 57 C30 55 29 53 29 50Z" fill="#c9832e" />
    <g fill="#8f5716">
      <circle cx="37" cy="46" r="1.7" />
      <circle cx="46" cy="44" r="1.7" />
      <circle cx="42" cy="53" r="1.7" />
      <circle cx="50" cy="50" r="1.7" />
    </g>
  </g>,
  // Churro
  <g key="2" strokeLinecap="round">
    <path d="M33 58 L52 39" stroke="#b36a1d" strokeWidth="9" />
    <path d="M32 56 L50 38 M36 60 L54 42" stroke="#e7a955" strokeWidth="2" />
  </g>,
  // Termo
  <g key="3">
    <rect x="35" y="41" width="15" height="21" rx="4" fill="#c0392b" />
    <rect x="37" y="34" width="11" height="8" rx="2.5" fill="#39424e" />
    <rect x="35" y="48" width="15" height="4" fill="#fff" opacity=".7" />
  </g>,
  // Alfajor
  <g key="4">
    <rect x="29" y="38" width="27" height="8" rx="4" fill="#e9c48a" />
    <rect x="31" y="45.5" width="23" height="6" fill="#8a4b16" />
    <rect x="29" y="51" width="27" height="8" rx="4" fill="#e9c48a" />
  </g>,
];

const Cabeza = () => (
  <g className="cabeza">
    <path d="M70 34C68 14 78 6 92 7L112 10C124 12 128 20 127 32C126 44 120 49 108 50L88 52C78 52 71 46 70 34Z" fill="var(--c)" />
    <path d="M106 9.2C122 11 128 18 127 31C126 43 121 48 109 49.8C103 42 102 20 106 9.2Z" fill="var(--o)" opacity=".5" />
    <ellipse cx="79" cy="9" rx="7" ry="8" fill="var(--o)" />
    <ellipse cx="80" cy="10" rx="3.4" ry="4.4" fill="var(--c)" />
    <ellipse cx="97" cy="21" rx="5.4" ry="5.8" fill="#fff" />
    <circle cx="98.6" cy="22.4" r="3" fill="#20140a" />
    <path d="M90.6 19Q97 12.6 103.4 18.4L103.4 20Q97 17.4 90.6 21Z" fill="var(--o)" />
    <ellipse cx="122" cy="21" rx="3" ry="3.6" fill="#20140a" />
    <path d="M106 41Q114 45 122 39" stroke="#20140a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <circle cx="92" cy="35" r="4.6" fill="#fff" opacity=".22" />
  </g>
);

export function Carpincho({ quien, cara = false }: { quien: Id; cara?: boolean }) {
  const { color, oscuro, nombre } = CARPINCHOS[quien]!;
  return (
    <svg
      className="carpincho"
      viewBox={cara ? '66 -2 66 58' : '6 0 124 95'}
      style={{ '--c': color, '--o': oscuro } as React.CSSProperties}
      role="img"
      aria-label={nombre}
    >
      {!cara && (
        <>
          <g fill="var(--o)" className="patas patas-lejos">
            <rect x="24" y="66" width="13" height="26" rx="6" />
            <rect x="66" y="66" width="13" height="26" rx="6" />
          </g>
          <path d="M10 56C8 30 26 18 52 18C66 18 74 20 84 24L92 62C92 74 82 80 66 80L32 80C18 80 11 72 10 56Z" fill="var(--c)" />
          <path d="M11 62C20 74 30 75 46 75L70 75C80 75 88 71 92 62C93 75 82 80 66 80L32 80C20 80 12 74 11 62Z" fill="var(--o)" opacity=".6" />
          <circle cx="43" cy="49" r="18" fill="#fff8e8" />
          {LOMO[quien]}
          <g fill="var(--o)" className="patas">
            <rect x="14" y="68" width="14" height="25" rx="6" />
            <rect x="78" y="68" width="14" height="25" rx="6" />
          </g>
        </>
      )}
      <Cabeza />
    </svg>
  );
}
