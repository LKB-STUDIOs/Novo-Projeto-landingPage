import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

/** Rolagem suave (Lenis) sincronizada com o relógio do GSAP. */
export function iniciarScrollSuave(): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis?.destroy();
    lenis = null;
  };
}

export function rolarPara(alvo: string | number) {
  if (lenis) lenis.scrollTo(alvo, { offset: 0, duration: 1.6 });
  else if (typeof alvo === "string") document.querySelector(alvo)?.scrollIntoView({ behavior: "smooth" });
  else window.scrollTo({ top: alvo, behavior: "smooth" });
}

export function pausarScroll(pausar: boolean) {
  if (!lenis) return;
  if (pausar) lenis.stop();
  else lenis.start();
}

/**
 * Trava a página por baixo de um menu ou modal, sem mudar a posição dela:
 * pausa a rolagem suave, esconde a barra de rolagem e bloqueia roda do mouse e
 * arrasto com o dedo (o Safari do iPhone ignora só o overflow: hidden ao arrastar).
 * Devolve a função que destrava.
 */
export function travarPagina(): () => void {
  const html = document.documentElement.style;
  const body = document.body.style;
  const antes = [html.overflow, body.overflow, html.overscrollBehavior];
  const bloquear = (e: Event) => e.preventDefault();
  const opcoes: AddEventListenerOptions = { passive: false };
  lenis?.stop();
  html.overflow = "hidden";
  body.overflow = "hidden";
  html.overscrollBehavior = "none";
  window.addEventListener("wheel", bloquear, opcoes);
  window.addEventListener("touchmove", bloquear, opcoes);
  return () => {
    window.removeEventListener("wheel", bloquear);
    window.removeEventListener("touchmove", bloquear);
    [html.overflow, body.overflow, html.overscrollBehavior] = antes as [string, string, string];
    lenis?.start();
  };
}

export { gsap, ScrollTrigger };
