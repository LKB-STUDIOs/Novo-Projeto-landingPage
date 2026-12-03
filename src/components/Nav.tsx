import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { linkWhatsApp } from "../lib/contato";
import { rolarPara, travarPagina } from "../lib/scroll";
import { IconeWhats } from "./Icones";
import { Logo, MARCA_CUBO } from "./Logo";

/** Tamanho do cubo quando vai para a margem, em relação ao da logo no topo. */
const ESCALA_CUBO = 0.85;

const LINKS = [
  ["#servicos", "Serviços"],
  ["#nichos", "Nichos"],
  ["#projetos", "Projetos"],
  ["#equipe", "Equipe"],
  ["#contato", "Contato"],
] as const;

export function Nav({ pronto = true }: { pronto?: boolean }) {
  const { scrollY } = useScroll();
  const [escondida, setEscondida] = useState(false);
  const [solida, setSolida] = useState(false);
  const [aberto, setAberto] = useState(false);
  // ao destravar a página, o salto de volta à posição não conta como "rolou para baixo"
  const ignorarAte = useRef(0);

  // logo ao rolar: o nome some e o cubo vai para a margem esquerda, fora do conteúdo,
  // e fica ali mesmo quando o cabeçalho se esconde (só onde a margem tem espaço)
  const cabecalho = useRef<HTMLElement>(null);
  const marca = useRef<HTMLAnchorElement>(null);
  const [lateral, setLateral] = useState<{ x: number; altura: number } | null>(null);
  useEffect(() => {
    const medir = () => {
      const a = marca.current, h = cabecalho.current;
      if (!a || !h) return;
      const svg = a.querySelector("svg");
      const margem = a.offsetLeft; // = --pad
      const cubo = (svg?.getBoundingClientRect().width ?? 0) * MARCA_CUBO * ESCALA_CUBO;
      const sobra = margem - cubo;
      setLateral(sobra >= 24 ? { x: sobra / 2 - margem, altura: h.offsetHeight } : null);
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  const avanco = useTransform(scrollY, [0, 320], [0, 1]);
  const nomeOpacidade = useTransform(avanco, [0, 0.7], [1, 0]);
  const marcaX = useTransform(avanco, (p) => (lateral ? p * lateral.x : 0));
  const marcaEscala = useTransform(avanco, (p) => (lateral ? 1 - p * (1 - ESCALA_CUBO) : 1));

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
        aria-label="LBK System, voltar ao início"
        style={{ x: marcaX, scale: marcaEscala, "--nome": nomeOpacidade } as never}
        // anula o recuo do cabeçalho escondido: o cubo continua visível na margem
        animate={{ y: escondida && lateral ? lateral.altura * 1.1 : 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <Logo desenhar={pronto} />
      </motion.a>
      <nav className="nav-links" aria-label="Principal">
        {LINKS.map(([href, label]) => (
          <a key={href} href={href} onClick={(e) => { e.preventDefault(); ir(href); }}>
            <span data-texto={label}>{label}</span>
          </a>
        ))}
      </nav>
      <a className="nav-cta" href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">
        <IconeWhats size={18} /> <span>Falar agora</span>
      </a>
      <button className="nav-menu" aria-expanded={aberto} aria-controls="menu-movel" onClick={() => setAberto((v) => !v)}>
        <span className="sr-only">{aberto ? "Fechar menu" : "Abrir menu"}</span>
        <i /><i />
      </button>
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
          </motion.nav>
        )}
      </AnimatePresence>,
      document.querySelector(".home") ?? document.body,
      )}
    </motion.header>
  );
}
