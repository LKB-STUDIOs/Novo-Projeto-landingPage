import { useIdioma } from "../lib/idioma";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { telasDo, type Projeto } from "../lib/projetos";
import { SetaDiagonal } from "./Icones";

const T = {
  pt: { abrir: "Abrir", tela: "Tela do projeto", demo: "Demonstração", ver: "Ver projeto" },
  en: { abrir: "Open", tela: "Screen from project", demo: "Demo", ver: "View project" },
  es: { abrir: "Abrir", tela: "Pantalla del proyecto", demo: "Demostración", ver: "Ver proyecto" },
};

const INTERVALO = 1400; // ms entre uma tela e a próxima

function LinkProjeto({ p, className, children, rotulo }: { p: Projeto; className?: string; children: ReactNode; rotulo?: string }) {
  return p.rota ? (
    <Link to={p.rota} className={className} aria-label={rotulo}>{children}</Link>
  ) : (
    <a href={p.href} className={className} aria-label={rotulo}>{children}</a>
  );
}

/**
 * Janela de navegador com as telas do projeto. Com o mouse em cima (ou foco do teclado),
 * as telas vão trocando como uma demonstração. Em telas de toque, troca sozinha enquanto
 * a janela está visível.
 */
export function CartaoProjeto({ p, detalhado = false }: { p: Projeto; detalhado?: boolean }) {
  const c = T[useIdioma()];
  const telas = telasDo(p);
  const [atual, setAtual] = useState(0);
  const [ativo, setAtivo] = useState(false);
  const ref = useRef<HTMLElement>(null);

  // toque: sem hover, a demonstração roda quando a janela está na tela
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(([e]) => setAtivo(!!e?.isIntersecting), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!ativo) return;
    setAtual((i) => (i + 1) % telas.length); // a primeira troca é imediata
    const t = window.setInterval(() => setAtual((i) => (i + 1) % telas.length), INTERVALO);
    return () => clearInterval(t);
  }, [ativo, telas.length]);

  return (
    <article
      ref={ref}
      className={`cartao-projeto ${ativo ? "ativo" : ""}`}
      style={{ ["--c" as string]: p.cor }}
      onMouseEnter={() => setAtivo(true)}
      onMouseLeave={() => { setAtivo(false); setAtual(0); }}
      onFocus={() => setAtivo(true)}
      onBlur={() => { setAtivo(false); setAtual(0); }}
    >
      <LinkProjeto p={p} className="janela" rotulo={`${c.abrir} ${p.nome}`}>
        <div className="janela-barra">
          <i /><i /><i />
          <span>{p.endereco}</span>
        </div>
        <div className="janela-telas">
          {telas.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={i === 0 ? `${c.tela} ${p.nome}` : ""}
              className={i === atual ? "visivel" : ""}
              loading="lazy"
              decoding="async"
              width={1000}
              height={625}
            />
          ))}
          <div className="janela-pontos" aria-hidden="true">
            {telas.map((_, i) => <b key={i} className={i === atual ? "on" : ""} />)}
          </div>
          <span className="janela-dica" aria-hidden="true">▶ {c.demo}</span>
        </div>
      </LinkProjeto>
      <div className="cartao-info">
        <p className="eyebrow">{p.tipo}</p>
        <h3>{p.nome}</h3>
        {detalhado && <p className="cartao-desc">{p.descricao}</p>}
        {detalhado && <ul className="chips">{p.chips.map((chip) => <li key={chip}>{chip}</li>)}</ul>}
        <div className="cartao-acoes">
          <LinkProjeto p={p} className="cartao-link">{c.ver} <SetaDiagonal size={16} /></LinkProjeto>
          {detalhado && p.extra && <a href={p.extra.href} className="cartao-link">{p.extra.rotulo} <SetaDiagonal size={16} /></a>}
        </div>
      </div>
    </article>
  );
}
