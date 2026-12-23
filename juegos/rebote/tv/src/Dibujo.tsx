/** Las reglas, dibujadas: se entienden desde el sillón sin leer. */

const Tanquecito = ({ x, y, giro = 0, color, roto = false }: { x: number; y: number; giro?: number; color: string; roto?: boolean }) => (
  <g transform={`translate(${x} ${y}) rotate(${giro})`} stroke="#14161f" strokeWidth="2" opacity={roto ? 0.45 : 1}>
    <rect x="-13" y="-12" width="26" height="7" rx="3" fill="#4a5060" />
    <rect x="-13" y="5" width="26" height="7" rx="3" fill="#4a5060" />
    <rect x="4" y="-3" width="16" height="6" rx="2" fill={color} />
    <rect x="-12" y="-8" width="23" height="16" rx="4" fill={color} />
    <circle r="5" fill="#fff6e0" />
  </g>
);

const Bala = ({ x, y, pico = false }: { x: number; y: number; pico?: boolean }) => (
  <circle cx={x} cy={y} r="5" fill={pico ? '#ff5a4d' : '#ffcb3d'} stroke="#14161f" strokeWidth="2" />
);

const Estrella = ({ x, y }: { x: number; y: number }) => (
  <path
    transform={`translate(${x} ${y})`}
    d="M0-17 5-6 16-9 8 0 17 9 5 7 0 18-5 7-17 9-8 0-16-9-5-6Z"
    fill="#ffcb3d"
    stroke="#14161f"
    strokeWidth="2"
  />
);

export function Dibujo({ de }: { de: 'pulgares' | 'rebote' | 'puntos' | 'cajas' }) {
  return (
    <svg className="dibujo" viewBox="0 0 120 72" aria-hidden>
      {de === 'pulgares' && (
        <>
          <rect x="6" y="6" width="108" height="60" rx="11" fill="#14161f" stroke="#fff6e0" strokeWidth="3" />
          <circle cx="35" cy="37" r="19" fill="none" stroke="#fff6e0" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="42" cy="31" r="10" fill="#fff6e0" />
          <circle cx="86" cy="37" r="18" fill="#ff7a3c" />
          <path d="M86 26v22M75 37h22" stroke="#14161f" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {de === 'rebote' && (
        <>
          <rect x="0" y="0" width="120" height="13" rx="2" fill="#f2b84b" />
          <rect x="0" y="13" width="120" height="5" fill="#a56f27" />
          <path d="M30 50 62 20" stroke="#ffcb3d" strokeWidth="3" strokeDasharray="6 5" />
          <path d="M62 20 92 48" stroke="#ff5a4d" strokeWidth="3" strokeDasharray="6 5" />
          <Tanquecito x={20} y={56} giro={-43} color="#5fc45a" />
          <Bala x={92} y={48} pico />
        </>
      )}
      {de === 'puntos' && (
        <>
          <Tanquecito x={18} y={36} color="#3fa9f5" />
          <path d="M42 36h26" stroke="#ffcb3d" strokeWidth="3" strokeDasharray="6 5" />
          <Bala x={70} y={36} />
          <Estrella x={98} y={36} />
        </>
      )}
      {de === 'cajas' && (
        <>
          <Tanquecito x={22} y={38} color="#e0559b" />
          <rect x="58" y="14" width="46" height="46" rx="8" fill="#2b2350" stroke="#ffcb3d" strokeWidth="5" />
          <text x="81" y="47" fontSize="28" textAnchor="middle">
            🔱
          </text>
        </>
      )}
    </svg>
  );
}
