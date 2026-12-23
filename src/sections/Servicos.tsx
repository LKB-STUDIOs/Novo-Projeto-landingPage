import { useIdioma } from "../lib/idioma";
import { Link } from "react-router";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "motion/react";
import type { PointerEvent } from "react";

const T = {
  pt: {
    olho: "O que fazemos", demo: "Ver o atendente em ação →", a: "Tudo o que sua empresa precisa", b: "no digital.",
    itens: [
      ["Sites institucionais", "Presença profissional, rápida e fácil de achar no Google."],
      ["Landing pages", "Páginas focadas em conversão para campanhas e lançamentos."],
      ["Lojas virtuais", "Catálogo, carrinho e pagamento, integrados ao WhatsApp."],
      ["Sistemas sob medida", "Gestão, produção, estoque e relatórios do jeito da sua empresa."],
      ["Automação e IA", "Atendimento, prospecção e tarefas repetitivas no piloto automático."],
      ["Manutenção e SEO", "Seu site sempre atualizado, seguro e subindo nas buscas."],
    ],
  },
  en: {
    olho: "What we do", demo: "Try the WhatsApp demo (in Portuguese) →", a: "Everything your company needs", b: "in digital.",
    itens: [
      ["Company websites", "A professional presence, fast and easy to find on Google."],
      ["Landing pages", "Conversion-focused pages for campaigns and launches."],
      ["Online stores", "Catalog, cart and payment, integrated with WhatsApp."],
      ["Custom systems", "Management, production, inventory and reports built around your company."],
      ["Automation and AI", "Customer service, prospecting and repetitive tasks on autopilot."],
      ["Maintenance and SEO", "Your site always up to date, secure and climbing in search."],
    ],
  },
  es: {
    olho: "Qué hacemos", demo: "Ver la demo de WhatsApp (en portugués) →", a: "Todo lo que tu empresa necesita", b: "en lo digital.",
    itens: [
      ["Sitios corporativos", "Presencia profesional, rápida y fácil de encontrar en Google."],
      ["Landing pages", "Páginas enfocadas en conversión para campañas y lanzamientos."],
      ["Tiendas online", "Catálogo, carrito y pago, integrados con WhatsApp."],
      ["Sistemas a medida", "Gestión, producción, inventario e informes a la manera de tu empresa."],
      ["Automatización e IA", "Atención, prospección y tareas repetitivas en piloto automático."],
      ["Mantenimiento y SEO", "Tu sitio siempre actualizado, seguro y subiendo en las búsquedas."],
    ],
  },
};

type Servico = { n: string; t: string; d: string; c: string; demo?: string };

function Cartao({ s, i }: { s: Servico; i: number }) {
  const rx = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 });
  const mx = useMotionValue(50);
  const my = useMotionValue(50);
  const brilho = useMotionTemplate`radial-gradient(420px circle at ${mx}% ${my}%, color-mix(in oklab, ${s.c} 22%, transparent), transparent 60%)`;

  const mover = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * 14);
    rx.set(-(py - 0.5) * 14);
    mx.set(px * 100);
    my.set(py * 100);
  };

  return (
    <motion.article
      className="servico"
      style={{ rotateX: rx, rotateY: ry, ["--c" as string]: s.c }}
      onPointerMove={mover}
      onPointerLeave={() => { rx.set(0); ry.set(0); }}
      initial={{ opacity: 0, y: 70, rotateX: -25 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.9, delay: (i % 3) * 0.1, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.span className="servico-brilho" style={{ background: brilho }} aria-hidden="true" />
      <span className="servico-num">{s.n}</span>
      <h3>{s.t}</h3>
      <p>{s.d}</p>
      {s.demo && <Link className="servico-demo" to="/projetos/atendente">{s.demo}</Link>}
    </motion.article>
  );
}

export function Servicos() {
  const x = T[useIdioma()];
  const servicos: Servico[] = x.itens.map(([t, d], i) => ({ n: `0${i + 1}`, t: t!, d: d!, c: "var(--accent)", demo: i === 4 ? x.demo : undefined }));
  return (
    <section className="servicos" id="servicos">
      <div className="cabeca">
        <p className="eyebrow">{x.olho}</p>
        <h2>
          {x.a} <span className="destaque">{x.b}</span>
        </h2>
      </div>
      <div className="servicos-grade">
        {servicos.map((s, i) => (
          <Cartao key={s.n} s={s} i={i} />
        ))}
      </div>
    </section>
  );
}
