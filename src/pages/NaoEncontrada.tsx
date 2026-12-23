import { Link } from "react-router";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/sora";
import { useIdioma } from "../lib/idioma";
import "./home.css";

const T = {
  pt: { erro: "Erro 404", a: "Essa página", b: "não existe.", voltar: "Voltar ao início" },
  en: { erro: "Error 404", a: "This page", b: "doesn't exist.", voltar: "Back to home" },
  es: { erro: "Error 404", a: "Esta página", b: "no existe.", voltar: "Volver al inicio" },
};

export default function NaoEncontrada() {
  const t = T[useIdioma()];
  return (
    <main className="home nao-encontrada">
      <p className="eyebrow">{t.erro}</p>
      <h2>
        {t.a} <span className="destaque">{t.b}</span>
      </h2>
      <Link to="/" className="btn btn-primario">{t.voltar}</Link>
    </main>
  );
}
