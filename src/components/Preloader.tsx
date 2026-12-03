import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { pausarScroll } from "../lib/scroll";
import { Esqueleto } from "./Esqueleto";
import { MARCA_H, MARCA_TRACOS, MARCA_W } from "./marcaTracos";

export const MARCA_SRC = `${import.meta.env.BASE_URL}marca/lbk-system.webp`;

/*
 * Ritmo do desenho: cada contorno começa um pouco depois do anterior.
 * Cubo e circuitos primeiro, depois as letras do cubo, o "LBK" e o "SYSTEM".
 */
const PASSO = 0.085; // s entre um traço e o próximo
const DURACAO = 0.6; // s de cada traço
const FIM_DESENHO = (MARCA_TRACOS.length - 1) * PASSO + DURACAO; // ≈ 2,7 s
const SILHUETA = MARCA_TRACOS.map(([, d]) => d).join("");

function carregarImagem(src: string) {
  return new Promise<void>((r) => {
    const img = new Image();
    img.onload = img.onerror = () => r();
    img.src = src;
    img.decode?.().then(() => r(), () => r());
  });
}

/** Espera fontes, página e a logo carregarem (com teto, para conexões lentas não travarem a abertura). */
function esperarCarregamento() {
  const fontes = document.fonts?.ready ?? Promise.resolve();
  const pagina =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
  const teto = new Promise<void>((r) => setTimeout(r, 4000));
  const minimo = new Promise<void>((r) => setTimeout(r, 650));
  return Promise.all([Promise.race([Promise.all([fontes, pagina, carregarImagem(MARCA_SRC)]), teto]), minimo]);
}

/** Abertura: esqueleto da página e da logo enquanto carrega; depois a logo é desenhada traço a traço. */
export function Preloader({ aoTerminar }: { aoTerminar: () => void }) {
  const reduzir = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [desenhando, setDesenhando] = useState(false);
  const [terminando, setTerminando] = useState(false);
  const [visivel, setVisivel] = useState(!reduzir);

  useEffect(() => {
    if (reduzir) {
      aoTerminar();
      return;
    }
    pausarScroll(true);
    let vivo = true;
    let t = 0;
    let t2 = 0;
    esperarCarregamento().then(() => {
      if (!vivo) return;
      setDesenhando(true);
      t2 = window.setTimeout(() => setTerminando(true), (FIM_DESENHO + 0.6) * 1000);
      t = window.setTimeout(() => setVisivel(false), (FIM_DESENHO + 1.3) * 1000);
    });
    return () => {
      vivo = false;
      clearTimeout(t);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatePresence
      onExitComplete={() => {
        pausarScroll(false);
        aoTerminar();
      }}
    >
      {visivel && (
        <motion.div
          className={`preloader ${desenhando ? "desenhando" : "carregando"} ${terminando ? "terminando" : ""}`}
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden="true"
        >
          <Esqueleto className="preloader-esqueleto" />
          <svg className="marca-svg" viewBox={`0 0 ${MARCA_W} ${MARCA_H}`}>
            {/* esqueleto da logo: a silhueta pulsando enquanto carrega */}
            <path className="marca-fantasma" d={SILHUETA} fillRule="evenodd" />
            {/* os contornos, desenhados um a um */}
            <g className="marca-tracos">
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
            {/* a logo original aparece por cima quando o desenho termina */}
            <image
              className="marca-final"
              href={MARCA_SRC}
              width={MARCA_W}
              height={MARCA_H}
              style={{ transitionDelay: `${FIM_DESENHO - 0.15}s` }}
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
