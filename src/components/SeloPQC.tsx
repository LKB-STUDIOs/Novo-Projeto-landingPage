import { useIdioma } from "../lib/idioma";
import { PQC } from "../lib/pqc";

const T = {
  pt: { selo: "Pós-quântico", troca: "Troca de chaves", verificada: "verificada em", conexao: "Conexão com criptografia híbrida" },
  en: { selo: "Post-quantum", troca: "Key exchange", verificada: "verified on", conexao: "Connection with hybrid encryption" },
  es: { selo: "Poscuántico", troca: "Intercambio de claves", verificada: "verificado el", conexao: "Conexión con cifrado híbrido" },
};

/** Selo exibido apenas quando a criptografia pós-quântica foi verificada (ver src/lib/pqc.ts). */
export function SeloPQC({ compacto = false }: { compacto?: boolean }) {
  const t = T[useIdioma()];
  if (!PQC.ativo) return null;
  const data = PQC.verificadoEm.split("-").reverse().join("/");
  return (
    <span
      className={`selo-pqc ${compacto ? "compacto" : ""}`}
      title={`${t.troca} ${PQC.grupo} ${t.verificada} ${data}`}
    >
      <svg viewBox="0 0 24 24" width={compacto ? 15 : 24} height={compacto ? 15 : 24} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z" />
        <rect x="8.75" y="11" width="6.5" height="5" rx="1" />
        <path d="M10.25 11V9.5a1.75 1.75 0 0 1 3.5 0V11" />
      </svg>
      <span>
        <b>{t.selo}</b>
        {!compacto && <small>{t.conexao} {PQC.grupo} · {t.verificada} {data}</small>}
      </span>
    </span>
  );
}
