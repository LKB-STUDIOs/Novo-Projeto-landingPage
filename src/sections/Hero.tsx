import { motion } from "motion/react";
import { Magnetico } from "../components/Magnetico";
import { Seta } from "../components/Icones";
import { rolarPara } from "../lib/scroll";

const LINHAS = ["Sites e sistemas", "que levam sua", "empresa adiante."];
const TELA = (pasta: string) => `${import.meta.env.BASE_URL}telas-projetos/${pasta}/1.webp`;

export function Hero({ pronto }: { pronto: boolean }) {
  return (
    <section className="hero" id="topo">
      <div className="hero-inner">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, y: 16 }}
          animate={pronto ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <span className="ponto-vivo" /> Tecnologia sob medida · Joinville/SC · atendemos todo o Brasil
        </motion.p>
        <h1 className="hero-titulo" aria-label={LINHAS.join(" ")}>
          {LINHAS.map((linha, i) => (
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
          Do pequeno comércio à indústria: criamos sites que vendem, sistemas que organizam a operação e
          experiências que fazem o cliente lembrar da sua marca.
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
            Ver projetos <Seta />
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
          <div className="hv-selo"><span className="ponto-vivo" /> Projetos no ar</div>
        </div>
      </motion.div>
      <motion.div
        className="hero-rodape"
        initial={{ opacity: 0 }}
        animate={pronto ? { opacity: 1 } : {}}
        transition={{ delay: 1.1, duration: 1 }}
      >
        {/* indicador de rolagem: mouse com a rodinha descendo e uma seta logo abaixo */}
        <a
          className="rolar-indicador"
          href="#conteudo"
          onClick={(e) => { e.preventDefault(); rolarPara(".manifesto"); }}
        >
          <span className="rolar-mouse" aria-hidden="true"><i /></span>
          <span>Role para explorar</span>
          <svg className="rolar-seta" viewBox="0 0 16 10" aria-hidden="true"><path d="M1 1l7 7 7-7" /></svg>
        </a>
      </motion.div>
    </section>
  );
}
