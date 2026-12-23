import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/sora";
import { FundoCircuito } from "../components/FundoCircuito";
import { Nav } from "../components/Nav";
import { Preloader } from "../components/Preloader";
import { Progresso } from "../components/Progresso";
import { gsap, iniciarScrollSuave, ScrollTrigger } from "../lib/scroll";
import { Contato } from "../sections/Contato";
import { Equipe } from "../sections/Equipe";
import { Hero } from "../sections/Hero";
import { Manifesto } from "../sections/Manifesto";
import { Numeros } from "../sections/Numeros";
import { Processo } from "../sections/Processo";
import { Projetos } from "../sections/Projetos";
import { Rodape } from "../sections/Rodape";
import { Seguranca } from "../sections/Seguranca";
import { Servicos } from "../sections/Servicos";
import { useIdioma } from "../lib/idioma";
import "./home.css";

const T = {
  pt: { titulo: "Ápice — Sites e sistemas que levam sua empresa adiante", descricao: "Criamos sites, sistemas e experiências digitais sob medida para empresas de todos os tamanhos. Fale com a Ápice pelo WhatsApp.", pular: "Pular para o conteúdo" },
  en: { titulo: "Ápice — Websites and systems that move your company forward", descricao: "We build custom websites, systems and digital experiences for companies of every size. Talk to Ápice on WhatsApp.", pular: "Skip to content" },
  es: { titulo: "Ápice — Sitios y sistemas que impulsan tu empresa", descricao: "Creamos sitios, sistemas y experiencias digitales a medida para empresas de todos los tamaños. Habla con Ápice por WhatsApp.", pular: "Saltar al contenido" },
};

export default function Home() {
  const raiz = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  const idioma = useIdioma();
  const t = T[idioma];

  useEffect(() => iniciarScrollSuave(), []);
  useEffect(() => {
    document.title = t.titulo;
    document.querySelector('meta[name="description"]')?.setAttribute("content", t.descricao);
  }, [t]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // hero sai: texto afunda em 3D
        gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1 } })
          .to(".hero-inner", { rotateX: 32, z: -280, yPercent: -18, opacity: 0, ease: "none" }, 0)
          // a opacidade da entrada (motion) fica no .hero-visual/.hero-rodape; a da saída (GSAP) nos filhos,
          // senão o GSAP grava a opacidade do meio da entrada e a imagem some ao voltar ao topo
          .to(".hero-rodape > *", { opacity: 0, ease: "none" }, 0)
          // vitrine: fica parada e só some aos poucos. A opacidade vai em cada peça, não no .hv-palco:
          // opacidade no palco achata o 3D e faz celular, janela e selo pularem de lugar
          .to(".hv-palco > *", { opacity: 0, ease: "power1.in" }, 0);

        // manifesto: palavras acendem uma a uma
        // cada palavra entra em foco ao subir até cerca de 2/3 da altura da tela:
        // abaixo de ~2/3 da tela fica desfocada; ao chegar nessa altura (67%) já está em foco
        gsap.utils.toArray<HTMLElement>(".manifesto .w").forEach((w) => {
          gsap.fromTo(w,
            { opacity: 0.1, rotateX: -60, z: -80, filter: "blur(6px)" },
            {
              opacity: 1, rotateX: 0, z: 0, filter: "blur(0px)", ease: "none",
              scrollTrigger: { trigger: w, start: "top 82%", end: "bottom 67%", scrub: 0.6 },
            });
        });

        // processo: as etapas descem com a página; cada uma entra em foco ao chegar
        // na tela e a linha do tempo à esquerda vai enchendo
        gsap.fromTo(".processo-barra span", { scaleY: 0 }, {
          scaleY: 1, ease: "none",
          scrollTrigger: { trigger: ".processo-trilha", start: "top 75%", end: "bottom 55%", scrub: 0.6 },
        });
        gsap.utils.toArray<HTMLElement>(".etapa").forEach((el) => {
          gsap.fromTo(el,
            { opacity: 0.12, y: 90, rotateX: -28, filter: "blur(4px)" },
            {
              opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)", ease: "power2.out",
              scrollTrigger: { trigger: el, start: "top 92%", end: "top 55%", scrub: 0.8 },
            });
          // ilustração: os elementos entram um a um enquanto a etapa sobe na tela
          const visual = el.querySelector(".etapa-visual");
          if (!visual) return;
          const tl = gsap.timeline({ scrollTrigger: { trigger: visual, start: "top 85%", end: "bottom 85%", scrub: 0.8 } });
          tl.from(visual.querySelectorAll(".rv:not(.selo)"), { opacity: 0, y: 18, scale: 0.94, stagger: 0.25, ease: "power2.out" }, 0);
          const cor = visual.querySelector(".tela-cor");
          if (cor) tl.fromTo(cor, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", ease: "none", duration: 1.2 }, 0.1);
          const selo = visual.querySelector(".selo");
          if (selo) tl.from(selo, { opacity: 0, scale: 0.6, ease: "back.out(2)", duration: 0.4 }, ">");
        });

        // projetos: as três janelas entram girando, uma depois da outra
        gsap.from(".projetos .cartao-projeto", {
          y: 120, rotateX: 35, z: -200, opacity: 0, stagger: 0.12, ease: "power2.out",
          scrollTrigger: { trigger: ".grade-projetos", start: "top 90%", end: "top 45%", scrub: 1 },
        });

        // contato: o título entra em 3D
        gsap.from(".contato-titulo", {
          scale: 0.7, rotateX: 50, z: -300, opacity: 0, ease: "power2.out",
          scrollTrigger: { trigger: ".contato", start: "top 85%", end: "top 25%", scrub: 1 },
        });

      });
    },
    { scope: raiz, dependencies: [idioma], revertOnUpdate: true },
  );

  // recalcula as posições depois que as fontes terminam de carregar
  useEffect(() => {
    if (!pronto) return;
    const t = setTimeout(() => ScrollTrigger.refresh(), 300);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => clearTimeout(t);
  }, [pronto, idioma]);

  return (
    <div ref={raiz} className="home">
      <a className="skip" href="#conteudo">{t.pular}</a>
      <Preloader aoTerminar={() => setPronto(true)} />
      <Progresso />
      <Nav pronto={pronto} />
      {/* a troca de idioma remonta o conteúdo, para as animações valerem para o texto novo */}
      <main id="conteudo" key={idioma}>
        <FundoCircuito />
        <Hero pronto={pronto} />
        <Manifesto />
        <Servicos />
        <Processo />
        <Projetos />
        <Numeros />
        <Seguranca />
        <Equipe />
        <Contato />
      </main>
      <Rodape />
    </div>
  );
}
