import { useIdioma } from "../lib/idioma";
import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const VALORES = [{ v: 6, s: "" }, { v: 100, s: "%" }, { v: 90, s: "+" }, { v: 24, s: "h" }];
const T = {
  pt: { aria: "Números", rotulos: ["nichos atendidos", "responsivo e acessível", "nota de desempenho que buscamos no Lighthouse", "para responder seu contato"] },
  en: { aria: "Numbers", rotulos: ["niches served", "responsive and accessible", "Lighthouse performance score we aim for", "to reply to your message"] },
  es: { aria: "Cifras", rotulos: ["nichos atendidos", "adaptable y accesible", "puntuación de rendimiento que buscamos en Lighthouse", "para responder tu mensaje"] },
};

function Contador({ v, s }: { v: number; s: string }) {
  const ref = useRef<HTMLElement>(null);
  const visto = useInView(ref, { once: true, margin: "-15% 0px" });
  const reduzir = useReducedMotion();
  useEffect(() => {
    if (!visto || !ref.current) return;
    if (reduzir) {
      ref.current.textContent = v + s;
      return;
    }
    const c = animate(0, v, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => { if (ref.current) ref.current.textContent = Math.round(n) + s; },
    });
    return () => c.stop();
  }, [visto, v, s, reduzir]);
  return <strong ref={ref}>0{s}</strong>;
}

export function Numeros() {
  const t = T[useIdioma()];
  return (
    <section className="numeros-faixa" aria-label={t.aria}>
      <div className="numeros">
      {VALORES.map((n, i) => (
        <div className="numero" key={n.s + n.v}>
          <Contador v={n.v} s={n.s} />
          <span>{t.rotulos[i]}</span>
        </div>
      ))}
      </div>
    </section>
  );
}
