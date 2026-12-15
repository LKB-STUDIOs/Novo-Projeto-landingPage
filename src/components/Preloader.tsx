import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { pausarScroll } from "../lib/scroll";
import { Esqueleto } from "./Esqueleto";

/** Espera fontes e página carregarem (com teto, para conexões lentas não travarem a abertura). */
function esperarCarregamento() {
  const fontes = document.fonts?.ready ?? Promise.resolve();
  const pagina =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
  const teto = new Promise<void>((r) => setTimeout(r, 4000));
  const minimo = new Promise<void>((r) => setTimeout(r, 700));
  return Promise.all([Promise.race([Promise.all([fontes, pagina]), teto]), minimo]);
}

/**
 * Abertura: esqueleto da página (com a silhueta da logo no menu) enquanto carrega.
 * Quando termina, o esqueleto se dissolve e a logo do menu é desenhada traço a traço.
 */
export function Preloader({ aoTerminar }: { aoTerminar: () => void }) {
  const reduzir = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [visivel, setVisivel] = useState(!reduzir);

  useEffect(() => {
    if (reduzir) {
      aoTerminar();
      return;
    }
    pausarScroll(true);
    let vivo = true;
    esperarCarregamento().then(() => {
      if (!vivo) return;
      setVisivel(false);
      aoTerminar(); // a logo começa a se desenhar enquanto o esqueleto some
    });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatePresence onExitComplete={() => pausarScroll(false)}>
      {visivel && (
        <motion.div
          className="preloader"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          aria-hidden="true"
        >
          <Esqueleto className="preloader-esqueleto" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
