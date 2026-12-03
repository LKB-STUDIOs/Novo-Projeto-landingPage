import { LogoSilhueta } from "./Logo";

/**
 * Esqueleto da página (menu + hero) mostrado enquanto o conteúdo carrega.
 * A mesma marcação está copiada em index.html, para aparecer antes mesmo do JavaScript.
 */
export function Esqueleto({ className = "" }: { className?: string }) {
  return (
    <div className={`esqueleto ${className}`} aria-hidden="true">
      <div className="esq-nav">
        <LogoSilhueta className="esq-logo-svg" />
        <span className="esq-links">
          <span className="esq" />
          <span className="esq" />
          <span className="esq" />
          <span className="esq" />
        </span>
        <span className="esq esq-cta" />
      </div>
      <div className="esq-hero">
        <span className="esq esq-eyebrow" />
        <span className="esq esq-titulo" />
        <span className="esq esq-titulo" />
        <span className="esq esq-titulo curto" />
        <span className="esq esq-texto" />
        <span className="esq esq-texto curto" />
        <span className="esq-botoes">
          <span className="esq" />
          <span className="esq" />
        </span>
      </div>
    </div>
  );
}
