import { IDIOMAS, trocarIdioma, useIdioma } from "../lib/idioma";

const ROTULO = { pt: "Idioma do site", en: "Site language", es: "Idioma del sitio" };

export function SeletorIdioma({ className = "" }: { className?: string }) {
  const idioma = useIdioma();
  return (
    <div className={`idiomas ${className}`} role="group" aria-label={ROTULO[idioma]}>
      {IDIOMAS.map((i) => (
        <button
          key={i.id}
          type="button"
          lang={i.lang}
          title={i.nome}
          aria-label={`${i.sigla}, ${i.nome}`}
          aria-pressed={idioma === i.id}
          onClick={() => trocarIdioma(i.id)}
        >
          {i.sigla}
        </button>
      ))}
    </div>
  );
}
