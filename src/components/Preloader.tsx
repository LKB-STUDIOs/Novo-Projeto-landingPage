import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { pausarScroll } from "../lib/scroll";
import { Esqueleto } from "./Esqueleto";

/*
 * Traços da marca, na ordem em que são desenhados. Cada um tem atraso e duração (s).
 * viewBox 0 0 380 120: anel + ponto à esquerda, "LBK" em traço único à direita.
 */
const TRACOS = [
  { d: "M60 18 a42 42 0 1 1 0 84 a42 42 0 1 1 0 -84", atraso: 0, dur: 0.7 }, // anel
  { d: "M147 20 V93 H200", atraso: 0.55, dur: 0.45 }, // L
  { d: "M229 20 V100", atraso: 0.85, dur: 0.25 }, // B: haste
  { d: "M222 27 H260 a16.5 16.5 0 0 1 0 33 H229", atraso: 1.0, dur: 0.35 }, // B: bojo de cima
  { d: "M229 60 H264 a16.5 16.5 0 0 1 0 33 H222", atraso: 1.25, dur: 0.35 }, // B: bojo de baixo
  { d: "M307 20 V100", atraso: 1.5, dur: 0.25 }, // K: haste
  { d: "M362 20 L312 64", atraso: 1.65, dur: 0.25 }, // K: braço
  { d: "M327 51 L366 100", atraso: 1.8, dur: 0.25 }, // K: perna
];
const FIM_DESENHO = 2.35; // s, com o ponto e o "studio" entrando no fim

/** Espera fontes e a página carregarem (com teto, para conexões lentas não travarem a abertura). */
function esperarCarregamento() {
  const fontes = document.fonts?.ready ?? Promise.resolve();
  const pagina =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
  const teto = new Promise<void>((r) => setTimeout(r, 4000));
  const minimo = new Promise<void>((r) => setTimeout(r, 650));
  return Promise.all([Promise.race([Promise.all([fontes, pagina]), teto]), minimo]);
}

/** Abertura: esqueleto da página e da logo enquanto carrega; depois a logo é desenhada traço a traço. */
export function Preloader({ aoTerminar }: { aoTerminar: () => void }) {
  const reduzir = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [desenhando, setDesenhando] = useState(false);
  const [visivel, setVisivel] = useState(!reduzir);

  useEffect(() => {
    if (reduzir) {
      aoTerminar();
      return;
    }
    pausarScroll(true);
    let vivo = true;
    let t = 0;
    esperarCarregamento().then(() => {
      if (!vivo) return;
      setDesenhando(true);
      t = window.setTimeout(() => setVisivel(false), (FIM_DESENHO + 0.45) * 1000);
    });
    return () => {
      vivo = false;
      clearTimeout(t);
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
          className={`preloader ${desenhando ? "desenhando" : "carregando"}`}
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden="true"
        >
          <Esqueleto className="preloader-esqueleto" />
          <div className="preloader-marca">
            <svg viewBox="0 0 380 120" className="marca-svg">
              {/* esqueleto da logo: a silhueta pulsando enquanto carrega */}
              <g className="marca-fantasma">
                {TRACOS.map((t, i) => (
                  <path key={i} d={t.d} />
                ))}
                <circle cx="60" cy="60" r="13" />
              </g>
              {/* a logo de verdade, desenhada por cima */}
              <g className="marca-tracos">
                {TRACOS.map((t, i) => (
                  <path
                    key={i}
                    d={t.d}
                    pathLength={1}
                    style={{ transitionDelay: `${t.atraso}s`, transitionDuration: `${t.dur}s` }}
                  />
                ))}
              </g>
              <circle className="marca-ponto" cx="60" cy="60" r="13" />
            </svg>
            <em className="marca-studio">studio</em>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
