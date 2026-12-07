import { useLayoutEffect, useRef, useState } from "react";
import { CATEGORIAS, PRODUTOS, type CategoriaId, type Produto } from "../data/catalogo";
import { brl } from "../lib/moeda";
import { COM_MOVIMENTO, Flip, gsap } from "../lib/movimento";

export function precoDe(p: Produto): string {
  switch (p.modo) {
    case "bolo":
      return `${brl(p.precoKg)} o kg`;
    case "kit":
      return brl(p.preco);
    case "fixo": {
      const min = Math.min(...p.variantes.map((v) => v.preco));
      const max = Math.max(...p.variantes.map((v) => v.preco));
      return min === max ? brl(min) : `a partir de ${brl(min)}`;
    }
    case "unidade": {
      const min = Math.min(...p.variantes.map((v) => v.preco));
      const max = Math.max(...p.variantes.map((v) => v.preco));
      const cento = p.rotuloPreco.includes("cento");
      const txt = cento ? `${brl(min * 100)} o cento` : `${brl(min)} a unidade`;
      return min === max ? txt : `a partir de ${txt}`;
    }
  }
}

export function Cardapio({ onEscolher }: { onEscolher: (p: Produto) => void }) {
  const [cat, setCat] = useState<CategoriaId | "todos">("todos");
  const lista = PRODUTOS.filter((p) => cat === "todos" || p.cat === cat);
  const grade = useRef<HTMLDivElement>(null);
  const estado = useRef<Flip.FlipState | null>(null);
  const abas = useRef<HTMLDivElement>(null);
  const marca = useRef<HTMLSpanElement>(null);

  // cartões entram em sequência na primeira vez que a grade aparece
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(COM_MOVIMENTO, () => {
      gsap.from(grade.current!.children, {
        autoAlpha: 0,
        y: 50,
        stagger: 0.07,
        duration: 1.1,
        scrollTrigger: { trigger: grade.current, start: "top 85%", once: true },
      });
    });
    return () => mm.revert();
  }, []);

  // o sublinhado da aba desliza até a aba escolhida
  useLayoutEffect(() => {
    const ativa = abas.current?.querySelector<HTMLElement>("button.on");
    if (!ativa || !marca.current) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.to(marca.current, {
      x: ativa.offsetLeft,
      width: ativa.offsetWidth,
      duration: reduz ? 0 : 0.6,
      ease: "expo.out",
    });
  }, [cat]);

  // troca de categoria: os cartões que ficam deslizam, os novos surgem
  useLayoutEffect(() => {
    const s = estado.current;
    if (!s) return;
    estado.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    Flip.from(s, {
      targets: grade.current!.querySelectorAll(".card"),
      duration: 0.7,
      ease: "expo.inOut",
      stagger: 0.02,
      prune: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.92, y: 30 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.7, stagger: 0.05, delay: 0.15 }),
    });
  }, [cat]);

  function escolher(c: CategoriaId | "todos") {
    if (c === cat) return;
    const cards = grade.current?.querySelectorAll(".card");
    if (cards?.length) {
      gsap.set(cards, { clearProps: "opacity,visibility,transform" });
      estado.current = Flip.getState(cards);
    }
    setCat(c);
  }

  return (
    <section className="secao" id="cardapio">
      <div className="secao-topo">
        <p className="etq"><span>01</span> Cardápio</p>
        <h2 data-titulo>Escolha, personalize e <em>monte o seu pedido</em></h2>
        <p className="sub" data-revela>Tudo feito por encomenda. Adicione ao pedido e finalize pelo WhatsApp com a mensagem já escrita.</p>
      </div>

      <div className="abas" role="tablist" aria-label="Categorias" ref={abas}>
        <button role="tab" aria-selected={cat === "todos"} className={cat === "todos" ? "on" : ""} onClick={() => escolher("todos")}>
          Tudo <sup>{PRODUTOS.length}</sup>
        </button>
        {CATEGORIAS.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "on" : ""} onClick={() => escolher(c.id)}>
            {c.nome} <sup>{PRODUTOS.filter((p) => p.cat === c.id).length}</sup>
          </button>
        ))}
        <span className="abas-marca" ref={marca} aria-hidden="true" />
      </div>

      <div className="grade" ref={grade}>
        {lista.map((p) => (
          <article className="card" key={p.id} data-flip-id={p.id}>
            <button className="card-foto" onClick={() => onEscolher(p)} aria-label={`Escolher ${p.nome}`}>
              {p.fotos && p.fotos.length > 1 ? (
                <span className="trio">
                  {p.fotos.map((f) => (
                    <img key={f} src={`img/${f}.webp`} alt="" loading="lazy" width={320} height={320} />
                  ))}
                </span>
              ) : (
                <img src={`img/${p.foto}.webp`} alt={p.nome} loading="lazy" width={320} height={320} />
              )}
              {p.selo && <span className="selo-card">{p.selo}</span>}
            </button>
            <div className="card-corpo">
              <h3>{p.nome}</h3>
              <p>{p.desc}</p>
              <div className="card-rodape">
                <strong>{precoDe(p)}</strong>
                <button className="card-acao" onClick={() => onEscolher(p)}>
                  Escolher <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
