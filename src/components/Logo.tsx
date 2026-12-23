import { useEffect, useState } from "react";

/*
 * Logo Ápice: "um núcleo em órbita". Três círculos (o anel maior contém o menor,
 * e o ponto cheio é o núcleo) e o nome "apice" em letras geométricas.
 * Tudo é desenhado com traços, para poder aparecer traço a traço na abertura.
 */
export const MARCA_W = 346;
export const MARCA_H = 100;
/** Largura do símbolo em relação à logo inteira. */
export const MARCA_CUBO = 100 / MARCA_W;

const ANEL = { cx: 50, cy: 50, r: 47 };
const ORBITA = { cx: 30.4, cy: 50, r: 27.3 };
const NUCLEO = { cx: 49.6, cy: 50, r: 11 };

/** Letras do nome, cada uma em traços de espessura única (ordem = ordem do desenho). */
const LETRAS = [
  "M165.5 51A19.5 19.5 0 1 1 126.5 51A19.5 19.5 0 1 1 165.5 51", // a: bojo
  "M165.5 27V75", // a: haste
  "M184.5 27V97", // p: haste
  "M223.5 51A19.5 19.5 0 1 1 184.5 51A19.5 19.5 0 1 1 223.5 51", // p: bojo
  "M242.5 27V75", // i
  "M284.79 37.21A19.5 19.5 0 1 0 284.79 64.79", // c
  "M301.5 51H340.5A19.5 19.5 0 1 0 335.94 63.53", // e
];
const PINGO = { cx: 242.5, cy: 12.5, r: 5.8 };

const PASSO = 0.12; // s entre um traço e o próximo
const DURACAO = 0.6; // s de cada traço
const TRACOS = 2 + LETRAS.length;
const FIM_DESENHO = (TRACOS - 1) * PASSO + DURACAO + 0.3; // ≈ 2 s

const circulo = ({ cx, cy, r }: { cx: number; cy: number; r: number }) =>
  `M${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}`;

function atraso(i: number) {
  return { transitionDelay: `${i * PASSO}s`, transitionDuration: `${DURACAO}s` };
}

/** Silhueta da logo (para os esqueletos de carregamento). */
export function LogoSilhueta({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo-silhueta ${className}`} viewBox={`0 0 ${MARCA_W} ${MARCA_H}`} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="10">
        <path d={circulo(ANEL)} strokeWidth="4.5" />
        {LETRAS.map((d, i) => <path key={i} d={d} />)}
      </g>
      <circle {...NUCLEO} fill="currentColor" />
      <circle {...PINGO} fill="currentColor" />
    </svg>
  );
}

/**
 * Logo Ápice do menu. Enquanto `desenhar` é falso mostra a silhueta (esqueleto);
 * quando vira verdadeiro, os anéis e as letras são desenhados traço a traço e o
 * núcleo acende no fim. Depois, ao passar o mouse, o anel menor dá uma volta em órbita.
 */
export function Logo({ desenhar = true }: { desenhar?: boolean }) {
  const [fase, setFase] = useState<"esperando" | "desenhando" | "pronta">("esperando");

  useEffect(() => {
    if (!desenhar) return;
    setFase("desenhando");
    const t = window.setTimeout(() => setFase("pronta"), (FIM_DESENHO + 0.4) * 1000);
    return () => clearTimeout(t);
  }, [desenhar]);

  return (
    <span className={`logo logo-${fase}`}>
      <svg viewBox={`0 0 ${MARCA_W} ${MARCA_H}`} role="img" aria-label="Ápice">
        <LogoSilhueta className="logo-fantasma" />
        <g className="logo-cubo">
          <path className="logo-traco logo-anel" d={circulo(ANEL)} pathLength={1} style={atraso(0)} />
          <g className="logo-orbita">
            <path className="logo-traco logo-anel-menor" d={circulo(ORBITA)} pathLength={1} style={atraso(1)} />
          </g>
          <circle className="logo-ponto" {...NUCLEO} style={{ transitionDelay: `${FIM_DESENHO - 0.3}s` }} />
        </g>
        <g className="logo-nome">
          {LETRAS.map((d, i) => (
            <path key={i} className="logo-traco logo-letra" d={d} pathLength={1} style={atraso(i + 2)} />
          ))}
          <circle className="logo-ponto" {...PINGO} style={{ transitionDelay: `${6 * PASSO + DURACAO * 0.6}s` }} />
        </g>
      </svg>
    </span>
  );
}

/** Logo Ápice parada, já desenhada (para telas sem a animação, como a Plataforma). */
export function LogoEstatica({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${MARCA_W} ${MARCA_H}`} role="img" aria-label="Ápice">
      <g fill="none" stroke="currentColor" strokeWidth="10">
        <path d={circulo(ANEL)} strokeWidth="4.5" />
        <path d={circulo(ORBITA)} strokeWidth="3.6" stroke="var(--accent)" />
        {LETRAS.map((d, i) => <path key={i} d={d} />)}
      </g>
      <circle {...NUCLEO} fill="currentColor" />
      <circle {...PINGO} fill="currentColor" />
    </svg>
  );
}
