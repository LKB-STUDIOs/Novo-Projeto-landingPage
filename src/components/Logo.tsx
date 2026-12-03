import { useId } from "react";

/*
 * Logo LBK System: cubo isométrico com as letras L, B e K nas faces
 * e trilhas de circuito. Cada face é um quadrado 50×50 projetado.
 */
const FACE_TOPO = "matrix(0.866 -0.5 0.866 0.5 6.7 30)";
const FACE_ESQ = "matrix(0.866 0.5 0 1 6.7 30)";
const FACE_DIR = "matrix(0.866 -0.5 0 1 50 55)";

function Trilha({ d, ponto }: { d: string; ponto: [number, number] }) {
  return (
    <>
      <path d={d} fill="none" stroke="#3cc4f2" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={ponto[0]} cy={ponto[1]} r="2.6" fill="#a8ecff" />
    </>
  );
}

export function Cubo({ tamanho = 32 }: { tamanho?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 110" width={tamanho} height={tamanho * 1.1} aria-hidden="true" className="logo-cubo">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#11588a" />
          <stop offset="1" stopColor="#0a3a62" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d3f66" />
          <stop offset="1" stopColor="#082c4b" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a3456" />
          <stop offset="1" stopColor="#06233c" />
        </linearGradient>
      </defs>
      <polygon points="50,5 93.3,30 50,55 6.7,30" fill={`url(#${id}t)`} />
      <polygon points="6.7,30 50,55 50,105 6.7,80" fill={`url(#${id}l)`} />
      <polygon points="50,55 93.3,30 93.3,80 50,105" fill={`url(#${id}r)`} />

      <g transform={FACE_TOPO}>
        <Trilha d="M9 6 L9 20 L4 25" ponto={[4, 25]} />
        <Trilha d="M44 41 L44 30 L48 26" ponto={[44, 41]} />
        <text x="25" y="38" textAnchor="middle" className="logo-letra" transform="rotate(-90 25 25)">B</text>
      </g>
      <g transform={FACE_ESQ}>
        <Trilha d="M6 12 L6 36 L14 41" ponto={[16, 42]} />
        <Trilha d="M17 6 L32 6 L38 12 L38 30" ponto={[17, 6]} />
        <text x="24" y="39" textAnchor="middle" className="logo-letra">L</text>
      </g>
      <g transform={FACE_DIR}>
        <Trilha d="M7 30 L7 46 L22 46" ponto={[25, 46]} />
        <Trilha d="M30 6 L44 6 L44 30" ponto={[30, 6]} />
        <text x="25" y="39" textAnchor="middle" className="logo-letra">K</text>
      </g>

      <path
        d="M50 5 L93.3 30 L93.3 80 L50 105 L6.7 80 L6.7 30 Z"
        fill="none" stroke="#7fdfff" strokeWidth="5" strokeLinejoin="round"
      />
      <path d="M6.7 30 L50 55 L93.3 30 M50 55 L50 105" fill="none" stroke="#2fb4e6" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ compacto = false }: { compacto?: boolean }) {
  return (
    <span className="logo" aria-label="LBK System">
      <Cubo />
      {!compacto && (
        <span className="logo-texto">
          LBK<em>system</em>
        </span>
      )}
    </span>
  );
}
