/** Las reglas, dibujadas: se entienden desde el sillón sin leer. */

const Monito = ({ x, y, color, giro = 0 }: { x: number; y: number; color: string; giro?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${giro})`} stroke="#14161f" strokeWidth="2.5">
    <rect x="-9" y="8" width="7" height="6" rx="2" fill={color} />
    <rect x="2" y="8" width="7" height="6" rx="2" fill={color} />
    <rect x="-12" y="-14" width="24" height="25" rx="9" fill={color} />
    <circle cx="-4" cy="-4" r="1.6" fill="#14161f" />
    <circle cx="5" cy="-4" r="1.6" fill="#14161f" />
  </g>
);

export function Dibujo({ de }: { de: 'pulgares' | 'empujon' | 'maldad' }) {
  return (
    <svg className="dibujo" viewBox="0 0 120 72" aria-hidden>
      {de === 'pulgares' && (
        <>
          <rect x="6" y="6" width="108" height="60" rx="11" fill="#14161f" stroke="#fff6e0" strokeWidth="3" />
          <circle cx="35" cy="37" r="19" fill="none" stroke="#fff6e0" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="42" cy="31" r="10" fill="#fff6e0" />
          <circle cx="86" cy="37" r="18" fill="#ff7a3c" />
          <text x="86" y="45" fontSize="21" textAnchor="middle">
            👊
          </text>
        </>
      )}
      {de === 'empujon' && (
        <>
          <rect x="0" y="50" width="78" height="14" fill="#d98a5f" stroke="#ffe0b8" strokeWidth="2" />
          <path d="M8 26h13M4 35h14" stroke="#fff6e0" strokeWidth="3" strokeLinecap="round" />
          <Monito x={42} y={36} color="#5fc45a" giro={14} />
          <path d="M62 30l7-6M64 37h9" stroke="#ffcb3d" strokeWidth="3" strokeLinecap="round" />
          <Monito x={95} y={36} color="#e0559b" giro={48} />
        </>
      )}
      {de === 'maldad' && (
        <>
          <Monito x={24} y={42} color="#3fa9f5" />
          <path d="M42 38h22m-7-6 8 6-8 6" stroke="#ffcb3d" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <Monito x={92} y={44} color="#f2c233" />
          <path d="M80 24l4-12 8 8 8-8 4 12z" fill="#ffcb3d" stroke="#14161f" strokeWidth="2" />
          <text x="58" y="26" fontSize="19" textAnchor="middle">
            🧼
          </text>
        </>
      )}
    </svg>
  );
}
