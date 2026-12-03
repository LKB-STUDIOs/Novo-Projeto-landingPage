import { useEffect, useId, useState } from "react";
import { MARCA_H, MARCA_TRACOS, MARCA_W } from "./marcaTracos";

const SRC = `${import.meta.env.BASE_URL}marca/lbk-system-horizontal.webp`;
const PASSO = 0.07; // s entre um traço e o próximo
const DURACAO = 0.55; // s de cada traço
const FIM_DESENHO = (MARCA_TRACOS.length - 1) * PASSO + DURACAO; // ≈ 2,4 s
/** Onde termina o cubo e começa o nome, em unidades do viewBox. */
export const MARCA_CORTE = Math.round(MARCA_W * 0.26);
/** Largura do cubo em relação à logo inteira (o cubo ocupa ~22% da imagem). */
export const MARCA_CUBO = 0.22;
export const MARCA_SILHUETA = MARCA_TRACOS.map(([, d]) => d).join("");

/** Silhueta da logo (para os esqueletos de carregamento). */
export function LogoSilhueta({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo-silhueta ${className}`} viewBox={`0 0 ${MARCA_W} ${MARCA_H}`} aria-hidden="true">
      <path d={MARCA_SILHUETA} fillRule="evenodd" />
    </svg>
  );
}

/**
 * Logo LBK System do menu (versão horizontal para fundo escuro).
 * Enquanto `desenhar` é falso mostra a silhueta (esqueleto); quando vira verdadeiro,
 * os contornos são desenhados traço a traço e a imagem original aparece por cima.
 */
export function Logo({ desenhar = true }: { desenhar?: boolean }) {
  const id = useId();
  const [fase, setFase] = useState<"esperando" | "desenhando" | "pronta">("esperando");

  useEffect(() => {
    if (!desenhar) return;
    setFase("desenhando");
    const t = window.setTimeout(() => setFase("pronta"), (FIM_DESENHO + 0.7) * 1000);
    return () => clearTimeout(t);
  }, [desenhar]);

  return (
    <span className={`logo logo-${fase}`}>
      <svg viewBox={`0 0 ${MARCA_W} ${MARCA_H}`} role="img" aria-label="LBK System">
        <path className="logo-fantasma" d={MARCA_SILHUETA} fillRule="evenodd" />
        <g className="logo-tracos">
          {MARCA_TRACOS.map(([cor, d], i) => (
            <path
              key={i}
              d={d}
              className={cor}
              pathLength={1}
              style={{ transitionDelay: `${i * PASSO}s`, transitionDuration: `${DURACAO}s` }}
            />
          ))}
        </g>
        <defs>
          <clipPath id={`${id}c`}><rect width={MARCA_CORTE} height={MARCA_H} /></clipPath>
          <clipPath id={`${id}t`}><rect x={MARCA_CORTE} width={MARCA_W - MARCA_CORTE} height={MARCA_H} /></clipPath>
        </defs>
        {/* a mesma imagem em duas partes: o cubo e o nome (que some ao rolar a página) */}
        {(["c", "t"] as const).map((parte) => (
          <g key={parte} className={parte === "c" ? "logo-cubo" : "logo-nome"} clipPath={`url(#${id}${parte})`}>
            <image
              className="logo-imagem"
              href={SRC}
              width={MARCA_W}
              height={MARCA_H}
              style={{ transitionDelay: fase === "desenhando" ? `${FIM_DESENHO - 0.2}s` : "0s" }}
            />
          </g>
        ))}
      </svg>
    </span>
  );
}
