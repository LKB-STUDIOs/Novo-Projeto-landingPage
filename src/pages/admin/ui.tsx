import { useEffect, useRef, type ReactNode } from "react";

export function Cabecalho({ titulo, sub, children }: { titulo: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="adm-cabecalho">
      <div>
        <h1>{titulo}</h1>
        {sub && <p className="adm-sub">{sub}</p>}
      </div>
      {children && <div className="adm-acoes">{children}</div>}
    </header>
  );
}

export function Indicador({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: string; detalhe?: string; tom?: "bom" | "ruim" }) {
  return (
    <div className={`adm-indicador ${tom ?? ""}`}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

export function Janela({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="adm-janela" onClose={aoFechar} onCancel={aoFechar} aria-label={titulo}>
      <h2>{titulo}</h2>
      {children}
    </dialog>
  );
}

export function Campo({ rotulo, children, largo }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return (
    <label className={`adm-campo ${largo ? "largo" : ""}`}>
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

export const valorDe = (v: string) => Math.max(0, Number(v.replace(/\./g, "").replace(",", ".")) || 0);

export const substituir = <T extends { id: string }>(lista: T[], item: T) =>
  lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? item : x)) : [item, ...lista];


export function SemNuvem() {
  return (
    <div className="adm-aviso">
      <p>
        O banco online ainda não está conectado. Crie o projeto no Supabase, rode <code>supabase/schema.sql</code> e
        informe <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> no deploy. O passo a passo está em
        <code> docs/supabase.md</code>.
      </p>
    </div>
  );
}

export function Erro({ texto }: { texto: string }) {
  return texto ? <p className="adm-erro" role="alert">{texto}</p> : null;
}

export function Abas<T extends string>({ valor, opcoes, aoMudar }: { valor: T; opcoes: readonly (readonly [T, string])[]; aoMudar: (v: T) => void }) {
  return (
    <div className="adm-subabas" role="tablist">
      {opcoes.map(([k, nome]) => (
        <button key={k} role="tab" aria-selected={valor === k} className={valor === k ? "ativo" : ""} onClick={() => aoMudar(k)}>{nome}</button>
      ))}
    </div>
  );
}

export const dataCurta = (iso: string | null | undefined) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
