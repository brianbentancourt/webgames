/** Las reglas, dibujadas: se entienden desde el sillón sin leer. */

const Bicho = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <g transform={`translate(${x} ${y})`} stroke="#14161f" strokeWidth="2">
    <rect x="-9" y="-4" width="7" height="5" rx="2" fill={color} />
    <rect x="2" y="-4" width="7" height="5" rx="2" fill={color} />
    <rect x="-11" y="-24" width="22" height="22" rx="7" fill={color} />
    <circle cx="-4" cy="-14" r="1.6" fill="#14161f" />
    <circle cx="4" cy="-14" r="1.6" fill="#14161f" />
  </g>
);

const Empanada = ({ x, y }: { x: number; y: number }) => (
  <path transform={`translate(${x} ${y})`} d="M-10 5A10 10 0 0 1 10 5Q0 10-10 5Z" fill="#e9a94a" stroke="#14161f" strokeWidth="2" />
);

export function Dibujo({ de }: { de: 'pulgares' | 'torre' | 'tanque' }) {
  return (
    <svg className="dibujo" viewBox="0 0 120 72" aria-hidden>
      {de === 'pulgares' && (
        <>
          <rect x="6" y="6" width="108" height="60" rx="11" fill="#14161f" stroke="#fff6e0" strokeWidth="3" />
          <path d="M30 26 18 36 30 46ZM42 26 54 36 42 46Z" fill="#fff6e0" />
          <rect x="68" y="11" width="36" height="13" rx="6.5" fill="#ffcb3d" />
          <circle cx="86" cy="44" r="16" fill="#5fc45a" />
          <path d="M86 53V37M79 43 86 35 93 43" fill="none" stroke="#14161f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {de === 'torre' && (
        <>
          <rect x="74" y="14" width="46" height="58" fill="#5b7fb0" stroke="#14161f" strokeWidth="2" />
          <rect x="74" y="14" width="46" height="7" fill="#e8d3b0" stroke="#14161f" strokeWidth="2" />
          <Bicho x={58} y={70} color="#5fc45a" />
          <Bicho x={58} y={45} color="#ff7a3c" />
          <path d="M34 30Q46 2 76 6" fill="none" stroke="#ffcb3d" strokeWidth="3" strokeDasharray="6 5" />
          <Bicho x={24} y={56} color="#3fa9f5" />
        </>
      )}
      {de === 'tanque' && (
        <>
          <path d="M20 70V50M56 70V50" stroke="#14161f" strokeWidth="5" />
          <rect x="12" y="20" width="52" height="34" rx="6" fill="#7fd4ff" stroke="#14161f" strokeWidth="3" />
          <path d="M8 20 38 5 68 20Z" fill="#3fa9f5" stroke="#14161f" strokeWidth="3" strokeLinejoin="round" />
          <Empanada x={38} y={36} />
          <Bicho x={96} y={70} color="#e0559b" />
          <Empanada x={96} y={38} />
          <Empanada x={96} y={28} />
          <Empanada x={96} y={18} />
        </>
      )}
    </svg>
  );
}
