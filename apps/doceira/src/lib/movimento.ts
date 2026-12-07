import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
gsap.defaults({ ease: "power3.out", duration: 0.9 });

/** Quem pediu menos movimento no sistema vê tudo parado e já visível. */
export const SEM_MOVIMENTO = "(prefers-reduced-motion: reduce)";
export const COM_MOVIMENTO = "(prefers-reduced-motion: no-preference)";

export const fontesProntas = () => (document.fonts?.ready ?? Promise.resolve()).then(() => undefined);

/**
 * Títulos de seção entram linha por linha, por trás de uma máscara,
 * e blocos marcados com data-revela sobem de leve quando aparecem na tela.
 */
export function revelarAoRolar(raiz: HTMLElement) {
  const mm = gsap.matchMedia();
  let vivo = true;
  mm.add(COM_MOVIMENTO, () => {
    const splits: SplitText[] = [];
    fontesProntas().then(() => {
      if (!vivo) return;
      raiz.querySelectorAll<HTMLElement>("[data-titulo]").forEach((el) => {
        const s = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "linha-split" });
        splits.push(s);
        gsap.set(el, { autoAlpha: 1 });
        gsap.from(s.lines, {
          yPercent: 105,
          duration: 1.1,
          stagger: 0.09,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 86%", once: true },
        });
      });
      ScrollTrigger.batch(raiz.querySelectorAll("[data-revela]"), {
        start: "top 90%",
        once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, stagger: 0.08, duration: 1, overwrite: true }),
      });
      ScrollTrigger.refresh();
    });
    return () => splits.forEach((s) => s.revert());
  });
  return () => {
    vivo = false;
    mm.revert();
  };
}

export { Flip, gsap, ScrollTrigger, SplitText };
