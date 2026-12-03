import { useEffect } from "react";
import { Link } from "react-router";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import { CartaoProjeto } from "../components/CartaoProjeto";
import { IconeWhats, Seta } from "../components/Icones";
import { Logo } from "../components/Logo";
import { WhatsFlutuante } from "../components/WhatsFlutuante";
import { linkWhatsApp } from "../lib/contato";
import { PROJETOS } from "../lib/projetos";
import "./home.css";

/** Página com todos os projetos do portfólio. */
export default function TodosProjetos() {
  useEffect(() => {
    document.title = "Projetos — LBK System";
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="home pagina-projetos">
      <header className="nav solida">
        <Link to="/" aria-label="LBK System, voltar ao início"><Logo /></Link>
        <Link to="/" className="voltar-inicio"><Seta size={16} /> Voltar ao início</Link>
        <a className="nav-cta" href={linkWhatsApp("Olá! Vi os projetos no site da LBK System e quero um orçamento.")} target="_blank" rel="noopener noreferrer">
          <IconeWhats size={18} /> <span>Falar agora</span>
        </a>
      </header>
      <main className="projetos todos">
        <div className="cabeca">
          <p className="eyebrow">Portfólio</p>
          <h2>Todos os <span className="destaque">projetos.</span></h2>
          <p className="todos-sub">Passe o mouse em cada janela para ver a demonstração. Clique para abrir o projeto.</p>
        </div>
        <div className="grade-projetos">
          {PROJETOS.map((p) => <CartaoProjeto key={p.id} p={p} detalhado />)}
        </div>
        <div className="todos-fim">
          <h3>Quer um projeto assim?</h3>
          <a className="btn btn-impacto" href={linkWhatsApp("Olá! Vi os projetos no site da LBK System e quero um orçamento.")} target="_blank" rel="noopener noreferrer">
            <IconeWhats /> Quero meu projeto
          </a>
        </div>
      </main>
      <WhatsFlutuante />
    </div>
  );
}
