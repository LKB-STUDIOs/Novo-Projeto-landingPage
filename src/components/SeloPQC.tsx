import { PQC } from "../lib/pqc";

/** Selo exibido apenas quando a criptografia pós-quântica foi verificada (ver src/lib/pqc.ts). */
export function SeloPQC({ compacto = false }: { compacto?: boolean }) {
  if (!PQC.ativo) return null;
  const data = PQC.verificadoEm.split("-").reverse().join("/");
  return (
    <span
      className={`selo-pqc ${compacto ? "compacto" : ""}`}
      title={`Troca de chaves ${PQC.grupo} verificada em ${data}`}
    >
      <svg viewBox="0 0 24 24" width={compacto ? 14 : 18} height={compacto ? 14 : 18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z" />
        <path d="M9 12h6M12 9v6" />
      </svg>
      <span>
        <b>Pós-quântico</b>
        {!compacto && <small>Conexão com criptografia híbrida {PQC.grupo} · verificada em {data}</small>}
      </span>
    </span>
  );
}
