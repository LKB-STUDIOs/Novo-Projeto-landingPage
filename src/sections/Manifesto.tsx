import { useIdioma } from "../lib/idioma";
const T = {
  pt: { aria: "Nosso jeito de trabalhar", texto: "Cada empresa tem um jeito de trabalhar. Por isso não vendemos modelos prontos: estudamos o seu nicho, desenhamos a experiência e entregamos tecnologia que o seu cliente sente e o seu time usa de verdade.", fortes: ["modelos", "prontos:", "sente", "verdade."] },
  en: { aria: "How we think", texto: "Every company works in its own way. That's why we don't sell ready-made templates: we study your niche, design the experience and deliver technology your customer feels and your team truly uses.", fortes: ["ready-made", "templates:", "feels", "uses."] },
  es: { aria: "Nuestra forma de trabajar", texto: "Cada empresa tiene su forma de trabajar. Por eso no vendemos plantillas prefabricadas: estudiamos tu nicho, diseñamos la experiencia y entregamos tecnología que tu cliente siente y tu equipo usa de verdad.", fortes: ["plantillas", "prefabricadas:", "siente", "verdad."] },
};

export function Manifesto() {
  const t = T[useIdioma()];
  return (
    <section className="manifesto" aria-label={t.aria}>
      <p className="manifesto-texto">
        {t.texto.split(" ").map((p, i) => (
          <span key={i} className={`w ${t.fortes.includes(p) ? "forte" : ""}`}>
            {p}{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
