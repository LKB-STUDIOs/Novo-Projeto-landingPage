import { useEffect, useRef, useState } from "react";
import type { Forno } from "../three/forno";

type Passo = { a: number; b: number; n: string; titulo: string; texto: string };

/** Legendas da história, sincronizadas com a cena (mesmos números de src/three/forno.ts). */
const PASSOS: Passo[] = [
  { a: 0.03, b: 0.12, n: "01", titulo: "Trigo peneirado", texto: "A base de tudo: farinha fofinha, caindo devagar na tigela." },
  { a: 0.12, b: 0.25, n: "02", titulo: "Ovos fresquinhos", texto: "Três ovos quebrados na hora, com gema bem amarelinha." },
  { a: 0.25, b: 0.29, n: "03", titulo: "Fermento", texto: "Uma pitada para a massa crescer macia." },
  { a: 0.29, b: 0.34, n: "04", titulo: "Açúcar", texto: "Doce na medida certa." },
  { a: 0.34, b: 0.395, n: "05", titulo: "Manteiga", texto: "Para uma massa úmida e cheia de sabor." },
  { a: 0.395, b: 0.445, n: "06", titulo: "Leite", texto: "O toque final antes de bater." },
  { a: 0.445, b: 0.55, n: "07", titulo: "Bata até ficar cremoso", texto: "Tudo misturado até virar uma massa lisinha." },
  { a: 0.55, b: 0.63, n: "08", titulo: "Direto para a forma", texto: "Sem sobrar nada na tigela." },
  { a: 0.63, b: 0.7, n: "09", titulo: "Hora do forno", texto: "A forma viaja até o forno pré-aquecido." },
  { a: 0.7, b: 0.81, n: "10", titulo: "180 °C de pura magia", texto: "Aqui dentro a massa cresce e dourada. É só esperar." },
  { a: 0.81, b: 0.915, n: "11", titulo: "Saindo do forno", texto: "Fora da forma, fresquinho e cheiroso." },
  { a: 0.915, b: 0.985, n: "12", titulo: "Cobertura e capricho", texto: "Chantilly liso, bicos de confeiteiro e morangos frescos." },
  { a: 0.985, b: 1.01, n: "✦", titulo: "Pronto!", texto: "Agora é a sua vez: escolha o seu no cardápio." },
];

function temWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Hero3D() {
  const secao = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const [passo, setPasso] = useState(-1);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "sem3d">("carregando");

  useEffect(() => {
    if (!temWebGL()) {
      setEstado("sem3d");
      return;
    }
    let forno: Forno | undefined;
    let morto = false;
    let ultimoPasso = -2;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const progresso = () => {
      const el = secao.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      // o fim da história chega a 96% da rolagem: sobra um pouco de pausa com o bolo pronto
      return total <= 0 ? 0 : Math.min(1, Math.max(0, -r.top / (total * 0.96)));
    };
    const sincroniza = () => {
      const p = progresso();
      forno?.setProgress(p);
      if (barra.current) barra.current.style.transform = `scaleX(${p})`;
      palco.current?.style.setProperty("--p", String(p));
      const i = PASSOS.findIndex((s) => p >= s.a && p < s.b);
      if (i !== ultimoPasso) {
        ultimoPasso = i;
        setPasso(i);
      }
    };

    import("../three/forno")
      .then(({ criarForno }) => {
        if (morto || !tela.current) return;
        forno = criarForno(tela.current, reduzir);
        forno.setProgress(progresso(), true);
        setEstado("pronto");
        const r = secao.current?.getBoundingClientRect();
        if (r && r.bottom > -300 && r.top < window.innerHeight + 300) forno.setAtivo(true);
        sincroniza();
      })
      .catch(() => !morto && setEstado("sem3d"));

    const io = new IntersectionObserver(([e]) => forno?.setAtivo(e.isIntersecting), { rootMargin: "300px" });
    if (secao.current) io.observe(secao.current);
    const ro = new ResizeObserver(() => forno?.resize());
    if (tela.current) ro.observe(tela.current);

    window.addEventListener("scroll", sincroniza, { passive: true });
    window.addEventListener("resize", sincroniza);
    return () => {
      morto = true;
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", sincroniza);
      window.removeEventListener("resize", sincroniza);
      forno?.dispose();
    };
  }, []);

  const atual = passo >= 0 ? PASSOS[passo] : null;
  const intro = passo < 0 && estado !== "sem3d";

  if (estado === "sem3d") {
    return (
      <section className="hero-fallback" id="historia">
        <img src="img/bolo-chantilly.webp" alt="Bolo com chantilly e morangos" width={640} height={640} />
        <div>
          <p className="etq">Confeitaria artesanal</p>
          <h1>Do zero ao <em>bolo perfeito</em></h1>
          <p>Bolos, kits de festa, doces e salgados feitos por encomenda.</p>
          <a className="btn" href="#cardapio">Ver cardápio</a>
        </div>
      </section>
    );
  }

  return (
    <section className="hero" id="historia" ref={secao}>
      <div className="hero-palco" ref={palco}>
        <div className="hero-tela" ref={tela} />
        {estado === "carregando" && <div className="hero-carrega"><span /> Preparando a cozinha…</div>}

        <div className={"hero-intro" + (intro ? " on" : "")}>
          <p className="etq">Confeitaria artesanal · Jardim Iririú</p>
          <h1>
            Do zero ao <em>bolo perfeito</em>
          </h1>
          <p>Role a página e veja cada ingrediente virar o bolo que vai para a sua festa.</p>
          <span className="rolar" aria-hidden="true">role para baixo</span>
        </div>

        <div className={"hero-legenda" + (atual ? " on" : "")} aria-live="polite">
          {atual && (
            <div key={atual.n}>
              <span className="num">{atual.n}</span>
              <h2>{atual.titulo}</h2>
              <p>{atual.texto}</p>
              {atual.n === "✦" && (
                <a className="btn" href="#cardapio">Ver o cardápio</a>
              )}
            </div>
          )}
        </div>

        <a className="pular" href="#cardapio">Pular para o cardápio ↓</a>
        <div className="hero-barra" aria-hidden="true"><div ref={barra} /></div>
      </div>
    </section>
  );
}
