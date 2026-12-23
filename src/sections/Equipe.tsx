import { useIdioma } from "../lib/idioma";
import { useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

/**
 * Fotos: coloque os arquivos em public/equipe/ com estes nomes (JPG, vertical, de preferência 800×1000 ou mais).
 * Enquanto a foto não existir, o cartão mostra a inicial do nome.
 */
const FOTO = (arquivo: string) => `${import.meta.env.BASE_URL}equipe/${arquivo}`;

const PESSOAS = [
  { i: "L", n: "Lahel", foto: "lahel.jpg" },
  { i: "B", n: "Bruno", foto: "bruno.jpg" },
  { i: "K", n: "Kenni", foto: "kenni.jpg" },
];

const T = {
  pt: {
    olho: "Quem faz", a: "Três sócios,", b: "um time.", foto: "Foto de",
    perfis: [
      { papel: "CTO · tecnologia, arquitetura e produção", texto: "Define a direção tecnológica e os padrões do time. Coordena a arquitetura e as decisões técnicas, e põe a mão no código quando o projeto pede.", chips: ["Arquitetura", "Decisões técnicas", "Padrões", "Desenvolvimento"] },
      { papel: "Financeiro e segurança", texto: "Cuida do caixa, dos controles financeiros e das práticas de segurança da empresa, e também participa das entregas.", chips: ["Financeiro", "Controles", "Segurança", "Entregas"] },
      { papel: "Comercial e relacionamento com clientes", texto: "Lidera a prospecção, as propostas e a negociação, acompanha cada cliente do primeiro contato à entrega e também participa das entregas.", chips: ["Prospecção", "Propostas", "Negociação", "Relacionamento"] },
    ],
  },
  en: {
    olho: "Who we are", a: "Three partners,", b: "one team.", foto: "Photo of",
    perfis: [
      { papel: "CTO · technology, architecture and production", texto: "Sets the technical direction and the team's standards. Leads architecture and technical decisions, and writes code when the project calls for it.", chips: ["Architecture", "Tech decisions", "Standards", "Development"] },
      { papel: "Finance and security", texto: "Looks after cash flow, financial controls and the company's security practices, and also takes part in deliveries.", chips: ["Finance", "Controls", "Security", "Delivery"] },
      { papel: "Sales and client relations", texto: "Leads prospecting, proposals and negotiation, follows each client from first contact to delivery and also takes part in deliveries.", chips: ["Prospecting", "Proposals", "Negotiation", "Relationships"] },
    ],
  },
  es: {
    olho: "Quiénes somos", a: "Tres socios,", b: "un equipo.", foto: "Foto de",
    perfis: [
      { papel: "CTO · tecnología, arquitectura y producción", texto: "Define la dirección tecnológica y los estándares del equipo. Coordina la arquitectura y las decisiones técnicas, y programa cuando el proyecto lo pide.", chips: ["Arquitectura", "Decisiones técnicas", "Estándares", "Desarrollo"] },
      { papel: "Finanzas y seguridad", texto: "Cuida la caja, los controles financieros y las prácticas de seguridad de la empresa, y también participa en las entregas.", chips: ["Finanzas", "Controles", "Seguridad", "Entregas"] },
      { papel: "Comercial y relación con clientes", texto: "Lidera la prospección, las propuestas y la negociación, acompaña a cada cliente desde el primer contacto hasta la entrega y también participa en las entregas.", chips: ["Prospección", "Propuestas", "Negociación", "Relación"] },
    ],
  },
};

type Membro = (typeof PESSOAS)[number] & (typeof T.pt.perfis)[number] & { alt: string };

/** Cartão holográfico: inclina em 3D seguindo o cursor, com varredura de luz e moldura de scanner sobre a foto. */
function Cartao({ m, i }: { m: Membro; i: number }) {
  const [semFoto, setSemFoto] = useState(false);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rx = useSpring(useTransform(py, [-0.5, 0.5], [9, -9]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(px, [-0.5, 0.5], [-11, 11]), { stiffness: 160, damping: 18 });

  const mover = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const sair = () => { px.set(0); py.set(0); };

  return (
    <motion.article
      className="membro"
      initial={{ opacity: 0, y: 80, rotateY: -35 }}
      whileInView={{ opacity: 1, y: 0, rotateY: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 1.1, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }}
      onPointerMove={mover}
      onPointerLeave={sair}
    >
      <motion.div className="membro-inclina" style={{ rotateX: rx, rotateY: ry }}>
        <div className="holo">
          {semFoto ? (
            <div className="holo-inicial" aria-hidden="true">{m.i}</div>
          ) : (
            <img src={FOTO(m.foto)} alt={m.alt} loading="lazy" decoding="async" onError={() => setSemFoto(true)} />
          )}
          <span className="holo-linhas" aria-hidden="true" />
          <span className="holo-varre" aria-hidden="true" />
          <i className="holo-canto c1" aria-hidden="true" /><i className="holo-canto c2" aria-hidden="true" />
          <i className="holo-canto c3" aria-hidden="true" /><i className="holo-canto c4" aria-hidden="true" />
          <span className="holo-id" aria-hidden="true">ID·0{i + 1}</span>
        </div>
        <h3>{m.n}</h3>
        <p className="membro-papel">{m.papel}</p>
        <p className="membro-texto">{m.texto}</p>
        <ul className="chips membro-chips">{m.chips.map((c) => <li key={c}>{c}</li>)}</ul>
      </motion.div>
    </motion.article>
  );
}

export function Equipe() {
  const t = T[useIdioma()];
  const time: Membro[] = PESSOAS.map((p, i) => ({ ...p, ...t.perfis[i]!, alt: `${t.foto} ${p.n}` }));
  return (
    <section className="equipe" id="equipe">
      <div className="cabeca">
        <p className="eyebrow">{t.olho}</p>
        <h2>
          {t.a} <span className="destaque">{t.b}</span>
        </h2>
      </div>
      <div className="equipe-grade">
        {time.map((m, i) => <Cartao key={m.n} m={m} i={i} />)}
      </div>
    </section>
  );
}
