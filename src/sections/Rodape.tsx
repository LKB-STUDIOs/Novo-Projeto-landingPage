import { useIdioma } from "../lib/idioma";
import { SeloPQC } from "../components/SeloPQC";
import { Link } from "react-router";
import { linkWhatsApp, WHATSAPP_EXIBICAO } from "../lib/contato";

const ARIA = { pt: "Rodapé", en: "Footer", es: "Pie de página" };

export function Rodape() {
  const idioma = useIdioma();
  return (
    <footer className="rodape">
      <div className="rodape-linha">
        <span>© {new Date().getFullYear()} Ápice · Lahel, Bruno e Kenni <SeloPQC compacto /></span>
        <nav aria-label={ARIA[idioma]}>
          <Link to="/projetos/ferrus">Ferrus OS</Link>
          <Link to="/projetos/brisa">Brisa Temporadas</Link>
          <a href={`${import.meta.env.BASE_URL}casa-beulah-park/`}>Lume Residence</a>
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">WhatsApp {WHATSAPP_EXIBICAO}</a>
        </nav>
      </div>
    </footer>
  );
}
