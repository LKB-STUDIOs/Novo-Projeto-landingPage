import { useGSAP } from "@gsap/react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import { Nav } from "../components/Nav";
import { Preloader } from "../components/Preloader";
import { Progresso } from "../components/Progresso";
import { WhatsFlutuante } from "../components/WhatsFlutuante";
import { cena } from "../lib/cena";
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

// o Three.js (o pedaço mais pesado) é baixado em paralelo, sem travar o primeiro desenho da página
const Cena3D = lazy(() => import("../three/Cena3D"));

function temWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function Home() {
  const raiz = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);
  const [webgl] = useState(temWebGL);

  useEffect(() => {
    document.title = "LBK System — Sites e sistemas que levam sua empresa adiante";
    Object.assign(cena, { morph: 0, offsetX: 0.22, spin: 0, dim: 1, camZ: 6, camY: 0, tilt: 0 });
    return iniciarScrollSuave();
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const pequeno = window.innerWidth < 720;

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (pequeno) cena.dim = 0.5;
        // entrada: a câmera chega de longe
        gsap.from(cena, { camZ: 14, spin: -2, duration: 2.8, ease: "power3.out", delay: 0.2 });

        // hero sai: texto afunda em 3D e a câmera mergulha na esfera
        gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1 } })
          .to(".hero-inner", { rotateX: 32, z: -280, yPercent: -18, opacity: 0, ease: "none" }, 0)
          .to(".hero-rodape", { opacity: 0, ease: "none" }, 0)
          .to(cena, { camZ: 2.2, offsetX: 0, spin: 0.8, ease: "power1.in" }, 0);

        // manifesto: câmera sobe e vê a onda; palavras acendem uma a uma
        gsap.to(cena, {
          morph: 1, camZ: 6.5, camY: 2.2, dim: 0.4, spin: 1.6, ease: "none",
          scrollTrigger: { trigger: ".manifesto", start: "top bottom", end: "bottom top", scrub: 1 },
        });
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

        // serviços: partículas escurecem para não brigar com os cartões
        gsap.to(cena, { dim: 0.25, scrollTrigger: { trigger: ".servicos", start: "top bottom", end: "top 30%", scrub: 1 } });

        // processo: as etapas descem com a página; cada uma entra em foco ao chegar
        // na tela e a linha do tempo à esquerda vai enchendo
        gsap.to(cena, {
          morph: 2, camY: 0.3, camZ: 6.8, dim: 0.7, offsetX: 0.2, tilt: 0.15, spin: 3.4, ease: "none",
          scrollTrigger: { trigger: ".processo", start: "top bottom", end: "bottom top", scrub: 1 },
        });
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

        // vitrine: cartões em grade que descem com a página e entram girando de leve;
        // as partículas viram uma casa enquanto a seção passa
        gsap.to(cena, {
          morph: 3, camY: 0.6, camZ: 7, dim: 0.35, offsetX: 0, tilt: 0.1, spin: 5.5, ease: "none",
          scrollTrigger: { trigger: ".nichos", start: "top bottom", end: "bottom top", scrub: 1 },
        });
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
        gsap.to(cena, { dim: 0.18, camZ: 9, scrollTrigger: { trigger: ".projetos", start: "top bottom", end: "top center", scrub: 1 } });

        // contato: casa vira anel em volta do título
        gsap.to(cena, {
          morph: 4, dim: 0.9, camZ: 5, camY: 0, tilt: 0.75, spin: 7.5, ease: "none",
          scrollTrigger: { trigger: ".contato", start: "top bottom", end: "top top", scrub: 1 },
        });
        gsap.from(".contato-titulo", {
          scale: 0.7, rotateX: 50, z: -300, opacity: 0, ease: "power2.out",
          scrollTrigger: { trigger: ".contato", start: "top 85%", end: "top 25%", scrub: 1 },
        });

        // rodapé: letras gigantes sobem
        gsap.from(".rodape-gigante", {
          yPercent: 60, opacity: 0, ease: "power3.out",
          scrollTrigger: { trigger: ".rodape", start: "top bottom", end: "bottom bottom", scrub: 1 },
        });

      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        cena.dim = 0.4;
      });
    },
    { scope: raiz },
  );

  // recalcula as posições depois que fontes e cena 3D terminam de carregar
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
      {webgl ? (
        <Suspense fallback={null}>
          <Cena3D />
        </Suspense>
      ) : (
        <div className="cena-fallback" aria-hidden="true" />
      )}
      <div className="grao" aria-hidden="true" />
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
      <WhatsFlutuante />
    </div>
  );
}
