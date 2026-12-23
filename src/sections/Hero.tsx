import { useIdioma } from "../lib/idioma";
import { motion } from "motion/react";
import { Magnetico } from "../components/Magnetico";
import { Seta } from "../components/Icones";
import { rolarPara } from "../lib/scroll";

const T = {
  pt: { linhas: ["Sites e sistemas", "que levam sua", "empresa adiante."], local: "Tecnologia sob medida · Joinville/SC · atendemos todo o Brasil", sub: "Do pequeno comércio à indústria: criamos sites que vendem, sistemas que organizam a operação e experiências que fazem o cliente lembrar da sua marca.", ver: "Ver projetos", noAr: "Projetos no ar", role: "Role para explorar" },
  en: { linhas: ["Websites and", "systems that move", "you forward."], local: "Custom technology · Joinville, Brazil · serving all of Brazil", sub: "From small shops to industry: we build websites that sell, systems that organize your operation and experiences that make customers remember your brand.", ver: "View projects", noAr: "Projects live", role: "Scroll to explore" },
  es: { linhas: ["Sitios y sistemas", "que impulsan", "tu empresa."], local: "Tecnología a medida · Joinville, Brasil · atendemos todo Brasil", sub: "Del pequeño comercio a la industria: creamos sitios que venden, sistemas que organizan la operación y experiencias que hacen que el cliente recuerde tu marca.", ver: "Ver proyectos", noAr: "Proyectos en línea", role: "Desliza para explorar" },
};
const TELA = (pasta: string) => `${import.meta.env.BASE_URL}telas-projetos/${pasta}/1.webp`;

export function Hero({ pronto }: { pronto: boolean }) {
  const t = T[useIdioma()];
  return (
    <section className="hero" id="topo">
      <div className="hero-inner">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, y: 16 }}
          animate={pronto ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <span className="ponto-vivo" /> {t.local}
        </motion.p>
        <h1 className="hero-titulo" aria-label={t.linhas.join(" ")}>
          {t.linhas.map((linha, i) => (
            <span className="linha" key={i} aria-hidden="true">
              <motion.span
                className={i === 2 ? "destaque" : ""}
                initial={{ y: "115%", rotateX: -70 }}
                animate={pronto ? { y: "0%", rotateX: 0 } : {}}
                transition={{ duration: 1.3, delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
              >
                {linha}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.p
          className="hero-sub"
          initial={{ opacity: 0, y: 24 }}
          animate={pronto ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.9, delay: 0.6 }}
        >
          {t.sub}
        </motion.p>
        <motion.div
          className="hero-ctas"
          initial={{ opacity: 0, y: 24 }}
          animate={pronto ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.9, delay: 0.75 }}
        >
          <Magnetico
            className="btn btn-fantasma"
            href="#projetos"
            onClick={(e) => {
              e.preventDefault();
              rolarPara("#projetos");
            }}
          >
            {t.ver} <Seta />
          </Magnetico>
        </motion.div>
      </div>
      {/* vitrine de projetos reais: notebook com o Ferrus OS, janela com a Lume e celular com a Brisa */}
      <motion.div
        className="hero-visual"
        aria-hidden="true"
        initial={{ opacity: 0, y: 60, rotateX: 18 }}
        animate={pronto ? { opacity: 1, y: 0, rotateX: 0 } : {}}
        transition={{ duration: 1.4, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="hv-palco">
          <div className="hv-janela">
            <div className="hv-barra"><i /><i /><i /><span>lume-residence</span></div>
            <img src={TELA("lume")} alt="" loading="eager" decoding="async" />
          </div>
          <div className="hv-notebook">
            <div className="hv-tela"><img src={TELA("ferrus")} alt="" loading="eager" decoding="async" /></div>
            <div className="hv-base" />
          </div>
          <div className="hv-celular">
            <div className="hv-cel-tela"><img src={`${import.meta.env.BASE_URL}telas-projetos/brisa/celular.webp`} alt="" loading="eager" decoding="async" /></div>
          </div>
          <div className="hv-selo"><span className="ponto-vivo" /> {t.noAr}</div>
        </div>
      </motion.div>
      <motion.div
        className="hero-rodape"
        initial={{ opacity: 0 }}
        animate={pronto ? { opacity: 1 } : {}}
        transition={{ delay: 1.1, duration: 1 }}
      >
        <span>{t.role}</span>
        <i className="rolar-linha" aria-hidden="true" />
        <span>2026 ©</span>
      </motion.div>
    </section>
  );
}
