import { useEffect, useRef, useState } from "react";

/*
 * Fundo da página: traçados de circuito no estilo da logo (linha com bolinha na ponta
 * e curvas de 45°). Uma luz percorre cada traçado da bolinha até a ponta conforme a
 * página desce: ela está no começo quando o traçado entra na tela e chega ao fim
 * quando ele sai. Fica atrás das seções, que são levemente transparentes.
 */

type Trilha = { d: string; cx: number; cy: number; topo: number; base: number };

/** Gerador pseudoaleatório fixo: o desenho é sempre o mesmo para a mesma página. */
function semente(n: number) {
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

function gerar(largura: number, altura: number): Trilha[] {
  const r = semente(7);
  const trilhas: Trilha[] = [];
  const estreita = largura < 720;
  // mais traçados nas laterais, onde quase não há texto
  const faixas: [number, number][] = estreita
    ? [[0.02, 0.14], [0.86, 0.98]]
    : [[0.01, 0.12], [0.12, 0.24], [0.76, 0.88], [0.88, 0.99]];
  const passo = estreita ? 620 : 520;
  for (const [a, b] of faixas) {
    for (let y = 80 + r() * 300; y < altura - 200; y += passo * (0.7 + r() * 0.6)) {
      let x = largura * (a + r() * (b - a));
      const pontos: [number, number][] = [[x, y]];
      let cy = y;
      const trechos = 2 + Math.floor(r() * 3);
      const lado = x < largura / 2 ? 1 : -1;
      for (let k = 0; k < trechos; k++) {
        cy += 60 + r() * 180; // desce na vertical
        pontos.push([x, cy]);
        if (k < trechos - 1) {
          const dx = (20 + r() * 50) * (r() < 0.65 ? lado : -lado); // curva de 45°
          x = Math.max(6, Math.min(largura - 6, x + dx));
          cy += Math.abs(dx);
          pontos.push([x, cy]);
        }
      }
      trilhas.push({
        d: pontos.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join(""),
        cx: pontos[0]![0],
        cy: pontos[0]![1],
        topo: y,
        base: cy,
      });
    }
  }
  return trilhas;
}

export function FundoCircuito() {
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ l: 0, a: 0 });
  const [trilhas, setTrilhas] = useState<Trilha[]>([]);

  // mede a página (o conteúdo muda de altura depois de carregar fontes e imagens)
  useEffect(() => {
    const el = caixa.current?.parentElement;
    if (!el) return;
    const medir = () => {
      const l = el.clientWidth, a = el.scrollHeight;
      setTam((t) => (Math.abs(t.l - l) < 2 && Math.abs(t.a - a) < 40 ? t : { l, a }));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (tam.l) setTrilhas(gerar(tam.l, tam.a));
  }, [tam]);

  // a luz de cada traçado anda conforme o traçado atravessa a tela
  useEffect(() => {
    const raiz = caixa.current;
    if (!raiz || !trilhas.length) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const luzes = Array.from(raiz.querySelectorAll<SVGPathElement>(".fc-luz"));
    let quadro = 0;
    const atualizar = () => {
      quadro = 0;
      const topoPagina = raiz.getBoundingClientRect().top; // posição do fundo na tela
      const h = window.innerHeight;
      luzes.forEach((luz, i) => {
        const t = trilhas[i]!;
        // 0 quando o começo do traçado entra por baixo da tela, 1 quando o fim chega a 20% do topo
        const ini = topoPagina + t.topo - h;
        const fim = topoPagina + t.base - h * 0.2;
        const prog = Math.min(1, Math.max(0, -ini / (fim - ini)));
        luz.style.strokeDashoffset = String(0.16 - prog * 1.16);
        luz.style.opacity = prog <= 0 || prog >= 1 ? "0" : "1";
      });
    };
    const pedir = () => { if (!quadro) quadro = requestAnimationFrame(atualizar); };
    atualizar();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      cancelAnimationFrame(quadro);
    };
  }, [trilhas]);

  return (
    <div ref={caixa} className="fundo-circuito" aria-hidden="true">
      {tam.l > 0 && (
        <svg width={tam.l} height={tam.a} viewBox={`0 0 ${tam.l} ${tam.a}`}>
          <g className="fc-trilhas">
            {trilhas.map((t, i) => (
              <g key={i}>
                <path d={t.d} />
                <circle cx={t.cx} cy={t.cy} r={3.5} />
              </g>
            ))}
          </g>
          <g className="fc-luzes">
            {trilhas.map((t, i) => <path key={i} className="fc-luz" d={t.d} pathLength={1} />)}
          </g>
        </svg>
      )}
    </div>
  );
}
