import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import { Nav } from "../components/Nav";
import { Preloader } from "../components/Preloader";
import { Progresso } from "../components/Progresso";
import { gsap, iniciarScrollSuave, ScrollTrigger } from "../lib/scroll";
import { Contato } from "../sections/Contato";
import { Equipe } from "../sections/Equipe";
import { Hero } from "../sections/Hero";
import { Manifesto } from "../sections/Manifesto";
import { Nichos } from "../sections/Nichos";
import { Numeros } from "../sections/Numeros";
import { Processo } from "../sections/Processo";
import { Projetos } from "../sections/Projetos";
import { Rodape } from "../sections/Rodape";
import { Seguranca } from "../sections/Seguranca";
import { Servicos } from "../sections/Servicos";
import "./home.css";

export default function Home() {
  const raiz = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    document.title = "LBK System — Sites e sistemas que levam sua empresa adiante";
    return iniciarScrollSuave();
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // hero sai: texto afunda em 3D
        gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1 } })
          .to(".hero-inner", { rotateX: 32, z: -280, yPercent: -18, opacity: 0, ease: "none" }, 0)
          .to(".hero-rodape", { opacity: 0, ease: "none" }, 0)
          // vitrine: as telas giram e se separam em camadas enquanto o hero sai
          .to(".hv-palco", { rotateY: -32, rotateX: 14, yPercent: -12, ease: "none" }, 0)
          .to(".hv-celular", { yPercent: -30, ease: "none" }, 0)
          .to(".hv-janela", { yPercent: 25, ease: "none" }, 0)
          .to(".hero-visual", { opacity: 0, ease: "power1.in" }, 0);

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

        // vitrine: cartões em grade que descem com a página e entram girando de leve
        gsap.utils.toArray<HTMLElement>(".nicho").forEach((el, i) => {
          gsap.fromTo(el,
            { opacity: 0, y: 110, rotateX: 22, z: -120 },
            {
              opacity: 1, y: 0, rotateX: 0, z: 0, ease: "power2.out",
              scrollTrigger: { trigger: el, start: `top ${96 - (i % 4) * 3}%`, end: "top 60%", scrub: 0.8 },
            });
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
    { scope: raiz },
  );

  // recalcula as posições depois que as fontes terminam de carregar
  useEffect(() => {
    if (!pronto) return;
    const t = setTimeout(() => ScrollTrigger.refresh(), 300);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => clearTimeout(t);
  }, [pronto]);

  return (
    <div ref={raiz} className="home">
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <Preloader aoTerminar={() => setPronto(true)} />
      <Progresso />
      <Nav pronto={pronto} />
      <main id="conteudo">
        <Hero pronto={pronto} />
        <Manifesto />
        <Servicos />
        <Processo />
        <Nichos />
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
