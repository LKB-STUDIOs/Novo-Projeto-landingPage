import { useEffect } from "react";
import { Link } from "react-router";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/sora";
import { CartaoProjeto } from "../components/CartaoProjeto";
import { IconeWhats, Seta } from "../components/Icones";
import { Logo } from "../components/Logo";
import { linkWhatsApp } from "../lib/contato";
import { projetosEm } from "../lib/projetos.i18n";
import { useIdioma } from "../lib/idioma";
import { SeletorIdioma } from "../components/SeletorIdioma";
import "./home.css";

const T = {
  pt: { titulo: "Projetos — Ápice", inicio: "Ápice, voltar ao início", voltar: "Voltar ao início", mensagem: "Olá! Vi os projetos no site da Ápice e quero um orçamento.", falar: "Falar agora", portfolio: "Portfólio", todos: "Todos os", projetos: "projetos.", sub: "Passe o mouse em cada janela para ver a demonstração. Clique para abrir o projeto.", quer: "Quer um projeto assim?", quero: "Quero meu projeto" },
  en: { titulo: "Projects — Ápice", inicio: "Ápice, back to home", voltar: "Back to home", mensagem: "Hi! I saw the projects on the Ápice website and would like a quote.", falar: "Chat now", portfolio: "Portfolio", todos: "All", projetos: "projects.", sub: "Hover over each window to see the demo. Click to open the project.", quer: "Want a project like this?", quero: "I want my project" },
  es: { titulo: "Proyectos — Ápice", inicio: "Ápice, volver al inicio", voltar: "Volver al inicio", mensagem: "¡Hola! Vi los proyectos en el sitio de Ápice y quiero un presupuesto.", falar: "Hablar ahora", portfolio: "Portafolio", todos: "Todos los", projetos: "proyectos.", sub: "Pasa el cursor por cada ventana para ver la demostración. Haz clic para abrir el proyecto.", quer: "¿Quieres un proyecto así?", quero: "Quiero mi proyecto" },
};

/** Página com todos os projetos do portfólio. */
export default function TodosProjetos() {
  const idioma = useIdioma();
  const t = T[idioma];
  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { document.title = t.titulo; }, [t]);

  return (
    <div className="home pagina-projetos">
      <header className="nav solida">
        <Link to="/" aria-label={t.inicio}><Logo /></Link>
        <Link to="/" className="voltar-inicio" aria-label={t.voltar}><Seta size={16} /> <span>{t.voltar}</span></Link>
        <SeletorIdioma />
        <a className="nav-cta" href={linkWhatsApp(t.mensagem)} target="_blank" rel="noopener noreferrer">
          <IconeWhats size={18} /> <span>{t.falar}</span>
        </a>
      </header>
      <main className="projetos todos">
        <div className="cabeca">
          <p className="eyebrow">{t.portfolio}</p>
          <h2>{t.todos} <span className="destaque">{t.projetos}</span></h2>
          <p className="todos-sub">{t.sub}</p>
        </div>
        <div className="grade-projetos">
          {projetosEm(idioma).map((p) => <CartaoProjeto key={p.id} p={p} detalhado />)}
        </div>
        <div className="todos-fim">
          <h3>{t.quer}</h3>
          <a className="btn btn-impacto" href={linkWhatsApp(t.mensagem)} target="_blank" rel="noopener noreferrer">
            <IconeWhats /> {t.quero}
          </a>
        </div>
      </main>
    </div>
  );
}
