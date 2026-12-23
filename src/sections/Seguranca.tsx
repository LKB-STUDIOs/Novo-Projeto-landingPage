import { useIdioma } from "../lib/idioma";
import { motion } from "motion/react";
import { Escudo } from "../components/Icones";
import { SeloPQC } from "../components/SeloPQC";

const T = {
  pt: {
    olho: "Segurança desde a primeira linha", a: "Bonito por fora,", b: "blindado", c: "por dentro.",
    itens: [
      ["HTTPS e cabeçalhos de segurança", "Conexão criptografada, proteção contra clickjacking e política de conteúdo restrita (CSP)."],
      ["Sem dados à toa", "Coletamos só o necessário e seguimos a LGPD. Neste site, por exemplo, nenhum dado é guardado."],
      ["Dependências auditadas", "Bibliotecas com versões fixas e verificadas contra vulnerabilidades conhecidas."],
      ["Rápido em qualquer lugar", "Carregamento sob demanda, imagens leves e fontes hospedadas no próprio site."],
    ],
  },
  en: {
    olho: "Security from the first line", a: "Beautiful outside,", b: "armored", c: "inside.",
    itens: [
      ["HTTPS and security headers", "Encrypted connection, clickjacking protection and a strict content security policy (CSP)."],
      ["No needless data", "We collect only what's needed and follow Brazil's data protection law (LGPD). This site, for example, stores no personal data."],
      ["Audited dependencies", "Libraries with pinned versions, checked against known vulnerabilities."],
      ["Fast anywhere", "On-demand loading, light images and fonts hosted on the site itself."],
    ],
  },
  es: {
    olho: "Seguridad desde la primera línea", a: "Bonito por fuera,", b: "blindado", c: "por dentro.",
    itens: [
      ["HTTPS y cabeceras de seguridad", "Conexión cifrada, protección contra clickjacking y política de contenido restringida (CSP)."],
      ["Sin datos de más", "Recogemos solo lo necesario y cumplimos la ley brasileña de protección de datos (LGPD). Este sitio, por ejemplo, no guarda datos personales."],
      ["Dependencias auditadas", "Bibliotecas con versiones fijas y verificadas contra vulnerabilidades conocidas."],
      ["Rápido en cualquier lugar", "Carga bajo demanda, imágenes ligeras y fuentes alojadas en el propio sitio."],
    ],
  },
};

export function Seguranca() {
  const x = T[useIdioma()];
  return (
    <section className="seguranca" aria-labelledby="titulo-seguranca">
      <div className="cabeca">
        <p className="eyebrow">{x.olho}</p>
        <h2 id="titulo-seguranca">
          {x.a} <span className="destaque">{x.b}</span> {x.c}
        </h2>
        <SeloPQC />
      </div>
      <div className="seguranca-grade">
        {x.itens.map(([t, d], i) => (
          <motion.div
            className="seg-item"
            key={t}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 0.8, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="seg-icone"><Escudo size={22} /></span>
            <h3>{t}</h3>
            <p>{d}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
