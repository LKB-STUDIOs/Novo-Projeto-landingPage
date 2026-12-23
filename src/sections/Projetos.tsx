import { Link } from "react-router";
import { CartaoProjeto } from "../components/CartaoProjeto";
import { Seta } from "../components/Icones";
import { projetosEm } from "../lib/projetos.i18n";
import { useIdioma } from "../lib/idioma";

const T = {
  pt: { olho: "Projetos em destaque", a: "O que já", b: "construímos.", mais: "Mais projetos" },
  en: { olho: "Featured projects", a: "What we've", b: "built.", mais: "More projects" },
  es: { olho: "Proyectos destacados", a: "Lo que ya", b: "construimos.", mais: "Más proyectos" },
};

export function Projetos() {
  const idioma = useIdioma();
  const t = T[idioma];
  return (
    <section className="projetos" id="projetos">
      <div className="cabeca projetos-cabeca">
        <div>
          <p className="eyebrow">{t.olho}</p>
          <h2>
            {t.a} <span className="destaque">{t.b}</span>
          </h2>
        </div>
        <Link to="/projetos" className="btn btn-impacto mais-projetos">
          {t.mais} <Seta />
        </Link>
      </div>
      <div className="grade-projetos">
        {projetosEm(idioma).slice(0, 3).map((p) => <CartaoProjeto key={p.id} p={p} />)}
      </div>
    </section>
  );
}
