import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { linkWhatsApp } from "../lib/contato";
import { rolarPara, travarPagina } from "../lib/scroll";
import { BotaoTema } from "./BotaoTema";
import { SeletorIdioma } from "./SeletorIdioma";
import { useIdioma } from "../lib/idioma";
import { IconeCadeado, IconeWhats } from "./Icones";
import { Logo, MARCA_CUBO } from "./Logo";

/** Tamanho do cubo quando vai para a margem, em relação ao da logo no topo. */
const ESCALA_CUBO = 0.85;
/** Largura do botão do WhatsApp só com o ícone (18px + 12px de cada lado). */
const ICONE_CTA = 42;

const T = {
  pt: { links: ["Serviços", "Projetos", "Equipe", "Contato"], inicio: "Ápice, voltar ao início", principal: "Principal", area: "Área administrativa", falarAria: "Falar agora pelo WhatsApp", falar: "Falar agora", abrir: "Abrir menu", fechar: "Fechar menu" },
  en: { links: ["Services", "Projects", "Team", "Contact"], inicio: "Ápice, back to top", principal: "Main", area: "Admin area", falarAria: "Chat now on WhatsApp", falar: "Chat now", abrir: "Open menu", fechar: "Close menu" },
  es: { links: ["Servicios", "Proyectos", "Equipo", "Contacto"], inicio: "Ápice, volver al inicio", principal: "Principal", area: "Área administrativa", falarAria: "Hablar ahora por WhatsApp", falar: "Hablar ahora", abrir: "Abrir menú", fechar: "Cerrar menú" },
};
const ALVOS = ["#servicos", "#projetos", "#equipe", "#contato"];

export function Nav({ pronto = true }: { pronto?: boolean }) {
  const idioma = useIdioma();
  const t = T[idioma];
  const LINKS = ALVOS.map((href, i) => [href, t.links[i]!] as const);
  const { scrollY } = useScroll();
  const [escondida, setEscondida] = useState(false);
  const [solida, setSolida] = useState(false);
  const [aberto, setAberto] = useState(false);
  // ao destravar a página, o salto de volta à posição não conta como "rolou para baixo"
  const ignorarAte = useRef(0);

  // logo ao rolar: o nome some e o símbolo vai para a margem esquerda, fora do conteúdo,
  // e fica ali mesmo quando o cabeçalho se esconde (só onde a margem tem espaço).
  // O botão do WhatsApp faz o mesmo do outro lado: o texto some e o ícone
  // vai para a margem direita, sempre visível no canto de cima.
  const cabecalho = useRef<HTMLElement>(null);
  const marca = useRef<HTMLAnchorElement>(null);
  const cta = useRef<HTMLAnchorElement>(null);
  const [medidas, setMedidas] = useState({ marcaX: 0, ctaX: 0, altura: 0 });
  useEffect(() => {
    const medir = () => {
      const a = marca.current, c = cta.current, h = cabecalho.current;
      if (!a || !c || !h) return;
      const svg = a.querySelector("svg");
      const margem = a.offsetLeft; // = --pad
      const cubo = (svg?.getBoundingClientRect().width ?? 0) * MARCA_CUBO * ESCALA_CUBO;
      const sobra = margem - cubo;
      const margemDir = h.clientWidth - (c.offsetLeft + c.offsetWidth);
      const sobraDir = margemDir - ICONE_CTA;
      setMedidas({
        marcaX: sobra >= 24 ? sobra / 2 - margem : 0,
        ctaX: sobraDir >= 24 ? margemDir - sobraDir / 2 : 0,
        altura: h.offsetHeight,
      });
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [idioma]);
  const lateral = medidas.marcaX !== 0;
  const avanco = useTransform(scrollY, [0, 320], [0, 1]);
  const nomeOpacidade = useTransform(avanco, [0, 0.7], [1, 0]);
  const marcaX = useTransform(avanco, (p) => p * medidas.marcaX);
  const marcaEscala = useTransform(avanco, (p) => (lateral ? 1 - p * (1 - ESCALA_CUBO) : 1));
  // o menu some primeiro; só depois o WhatsApp desliza para o canto (sem passar por cima dele)
  const menuOpacidade = useTransform(avanco, [0, 0.3], [1, 0]);
  const menuVisivel = useTransform(menuOpacidade, (o) => (o < 0.05 ? "hidden" : "visible"));
  const ctaX = useTransform(avanco, (p) => Math.max(0, (p - 0.3) / 0.7) * medidas.ctaX);
  const fixar = { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const };
  // anula o recuo do cabeçalho escondido
  const descer = escondida ? medidas.altura * 1.1 : 0;

  useMotionValueEvent(scrollY, "change", (y) => {
    const ant = scrollY.getPrevious() ?? 0;
    if (aberto || performance.now() < ignorarAte.current) return setSolida(y > 40);
    setEscondida(y > ant && y > 400);
    setSolida(y > 40);
  });

  // menu aberto: trava a página por baixo (Lenis + rolagem nativa/toque) e fecha com Esc
  useEffect(() => {
    if (!aberto) return;
    const destravar = travarPagina();
    setEscondida(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => {
      ignorarAte.current = performance.now() + 400;
      destravar();
      window.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const ir = (href: string) => {
    // vindo do menu, espera a página destravar antes de rolar até a seção
    const doMenu = aberto;
    setAberto(false);
    if (doMenu) setTimeout(() => rolarPara(href), 80);
    else rolarPara(href);
  };

  return (
    <motion.header
      ref={cabecalho}
      className={`nav ${solida ? "solida" : ""}`}
      animate={{ y: escondida ? "-110%" : "0%" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.a
        ref={marca}
        className="nav-marca"
        href="#topo"
        onClick={(e) => { e.preventDefault(); ir("#topo"); }}
        aria-label={t.inicio}
        style={{ x: marcaX, scale: marcaEscala, "--nome": nomeOpacidade } as never}
        animate={{ y: lateral ? descer : 0 }}
        transition={fixar}
      >
        <Logo desenhar={pronto} />
      </motion.a>
      <nav className="nav-links" aria-label={t.principal}>
        {LINKS.map(([href, label]) => (
          <a key={href} href={href} onClick={(e) => { e.preventDefault(); ir(href); }}>
            <span data-texto={label}>{label}</span>
          </a>
        ))}
      </nav>
      {/* acesso da equipe à Plataforma Ápice (/admin) */}
      <motion.div className="nav-admin" style={{ opacity: menuOpacidade, visibility: menuVisivel }}>
        <SeletorIdioma />
        <BotaoTema />
        <Link to="/admin" aria-label={t.area}>
          <IconeCadeado size={15} /><span>Admin</span>
        </Link>
      </motion.div>
      <motion.a
        ref={cta}
        className="nav-cta"
        href={linkWhatsApp()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t.falarAria}
        style={{ x: ctaX, "--cta": nomeOpacidade } as never}
        animate={{ y: descer }}
        transition={fixar}
      >
        <IconeWhats size={18} /><span>{t.falar}</span>
      </motion.a>
      {/* no celular o botão do menu some ao rolar a página e o WhatsApp fica sozinho no canto */}
      <motion.button
        className="nav-menu"
        aria-expanded={aberto}
        aria-controls="menu-movel"
        onClick={() => setAberto((v) => !v)}
        style={aberto ? undefined : { opacity: menuOpacidade, visibility: menuVisivel }}
      >
        <span className="sr-only">{aberto ? t.fechar : t.abrir}</span>
        <i /><i />
      </motion.button>
      {/* o menu vai para fora do cabeçalho: o cabeçalho usa transform, o que
          prenderia o "position: fixed" dele à altura do próprio cabeçalho */}
      {typeof document !== "undefined" && createPortal(
      <AnimatePresence>
        {aberto && (
          <motion.nav
            id="menu-movel"
            className="menu-movel"
            initial={{ clipPath: "circle(0% at 100% 0%)" }}
            animate={{ clipPath: "circle(150% at 100% 0%)" }}
            exit={{ clipPath: "circle(0% at 100% 0%)" }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            aria-label="Menu"
          >
            {LINKS.map(([href, label], i) => (
              <motion.a
                key={href}
                href={href}
                onClick={(e) => { e.preventDefault(); ir(href); }}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.06 }}
              >
                {label}
              </motion.a>
            ))}
            <a className="btn" href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">
              <IconeWhats /> WhatsApp
            </a>
            <Link className="menu-admin" to="/admin" onClick={() => setAberto(false)}>
              <IconeCadeado size={16} /> {t.area}
            </Link>
            <BotaoTema className="menu-tema" comTexto />
            <SeletorIdioma />
          </motion.nav>
        )}
      </AnimatePresence>,
      document.querySelector(".home") ?? document.body,
      )}
    </motion.header>
  );
}
