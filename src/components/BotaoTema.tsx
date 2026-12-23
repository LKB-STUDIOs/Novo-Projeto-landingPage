import { useIdioma } from "../lib/idioma";
import { useState } from "react";
import { salvarTema, temaSalvo, type Tema } from "../lib/tema";

const ROTULOS = {
  pt: { claro: "Usar tema claro", escuro: "Usar tema escuro" },
  en: { claro: "Use light theme", escuro: "Use dark theme" },
  es: { claro: "Usar tema claro", escuro: "Usar tema oscuro" },
};

/** Alterna entre a versão escura (principal) e a clara da identidade. */
export function BotaoTema({ className = "botao-tema", comTexto = false }: { className?: string; comTexto?: boolean }) {
  const [tema, setTema] = useState<Tema>(temaSalvo);
  const proximo: Tema = tema === "claro" ? "escuro" : "claro";
  const rotulo = ROTULOS[useIdioma()][proximo];
  return (
    <button
      type="button"
      className={className}
      aria-label={comTexto ? undefined : rotulo}
      title={rotulo}
      onClick={() => { salvarTema(proximo); setTema(proximo); }}
    >
      {tema === "claro" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      )}
      {comTexto && <span>{rotulo}</span>}
    </button>
  );
}
