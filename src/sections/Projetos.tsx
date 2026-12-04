import { Link } from "react-router";
import { CartaoProjeto } from "../components/CartaoProjeto";
import { Seta } from "../components/Icones";
import { PROJETOS } from "../lib/projetos";

const NICHOS = ["Indústria", "Imobiliário e temporada", "Assistência técnica", "Saúde e clínicas", "Restaurantes", "Varejo e e-commerce", "Serviços"];

export function Projetos() {
  return (
    <section className="projetos" id="projetos">
      <div className="cabeca projetos-cabeca">
        <div>
          <p className="eyebrow">Projetos em destaque</p>
          <h2>
            O que já <span className="destaque">construímos.</span>
          </h2>
        </div>
        <Link to="/projetos" className="btn btn-impacto mais-projetos">
          Mais projetos <Seta />
        </Link>
      </div>
      <ul className="nichos-atendidos" aria-label="Nichos que atendemos">
        <li aria-hidden="true">Atendemos</li>
        {NICHOS.map((n) => <li key={n}>{n}</li>)}
      </ul>
      <div className="grade-projetos">
        {PROJETOS.slice(0, 3).map((p) => <CartaoProjeto key={p.id} p={p} />)}
      </div>
    </section>
  );
}
