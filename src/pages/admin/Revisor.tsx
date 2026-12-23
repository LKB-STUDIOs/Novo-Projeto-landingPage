import { useState, type FormEvent } from "react";
import { pedidoParaClaude, revisar, SEGUNDOS_DE_ABERTURA, type Nivel, type Revisao } from "./abertura";

const VEREDITO: Record<Nivel, string> = {
  cumpre: "Cumpre o título",
  parcial: "Cumpre em parte",
  nao: "Não cumpre o título",
};

export function Revisor() {
  const [titulo, setTitulo] = useState("");
  const [abertura, setAbertura] = useState("");
  const [revisao, setRevisao] = useState<Revisao | null>(null);
  const [aviso, setAviso] = useState("");
  const [pedido, setPedido] = useState("");

  // mudou o texto: o veredito antigo não vale mais
  const editar = (f: (v: string) => void) => (v: string) => { f(v); setRevisao(null); setPedido(""); setAviso(""); };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const r = revisar(titulo, abertura);
    setRevisao(r);
    setPedido("");
    setAviso(r ? "" : "Escreva um título com o assunto do vídeo e cole o começo do roteiro.");
  };

  const copiar = async () => {
    const texto = pedidoParaClaude(titulo, abertura);
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Pedido copiado. Cole no Claude.");
    } catch {
      setPedido(texto);
      setAviso("Não deu para copiar sozinho. Copie o texto abaixo.");
    }
  };

  return (
    <>
      <header className="adm-cabecalho">
        <div>
          <h1>Revisor de abertura</h1>
          <p className="adm-sub">O começo do vídeo cumpre o que o título promete?</p>
        </div>
      </header>

      <div className="adm-grade-2">
        <section className="adm-bloco">
          <form className="adm-form" onSubmit={enviar}>
            <label className="adm-campo largo">
              <span>Título do vídeo</span>
              <input required maxLength={200} value={titulo} onChange={(e) => editar(setTitulo)(e.target.value)} />
            </label>
            <label className="adm-campo largo">
              <span>Começo do roteiro ou da transcrição (só os primeiros {SEGUNDOS_DE_ABERTURA}s contam)</span>
              <textarea required rows={10} maxLength={5000} value={abertura} onChange={(e) => editar(setAbertura)(e.target.value)} />
            </label>
            <div className="adm-form-acoes">
              <button type="button" className="adm-btn" onClick={copiar} disabled={!titulo.trim() || !abertura.trim()}>Copiar pedido para o Claude</button>
              <button className="adm-btn adm-btn-primario">Revisar</button>
            </div>
          </form>
        </section>

        <section className="adm-bloco" aria-live="polite">
          <h2>Resultado</h2>
          {aviso && <p className="adm-aviso" role="status">{aviso}</p>}
          {revisao ? (
            <>
              <p className={`adm-veredito ${revisao.nivel}`}>{VEREDITO[revisao.nivel]}</p>
              <ul className="adm-checagens">
                {revisao.itens.map((i) => (
                  <li key={i.titulo} className={i.ok ? "ok" : "falha"}>
                    <strong>{i.ok ? "✓" : "✕"} {i.titulo}</strong>
                    <span>{i.detalhe}</span>
                  </li>
                ))}
              </ul>
              {revisao.ausentes.length > 0 && <p className="adm-sub">Do título, não apareceu: {revisao.ausentes.join(", ")}.</p>}
              <p className="adm-sub">Trecho analisado: “{revisao.trecho}”</p>
              <p className="adm-vazio">A conferência compara palavras e estima o tempo pela fala comum. Para julgar o sentido, copie o pedido para o Claude.</p>
            </>
          ) : !aviso && <p className="adm-vazio">Preencha o título e a abertura e clique em Revisar.</p>}
          {pedido && <textarea readOnly rows={10} value={pedido} aria-label="Pedido para o Claude" onFocus={(e) => e.target.select()} />}
        </section>
      </div>
    </>
  );
}
