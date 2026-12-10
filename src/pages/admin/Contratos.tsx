import { useState } from "react";
import { Cabecalho, Campo, Erro, Indicador, Janela, dataCurta, valorDe } from "./ui";
import { formatarMoeda, hojeISO, novoId } from "./dados";
import { useTabela } from "./nuvem";

export type Contrato = {
  id: string; cliente: string; projeto: string; descricao: string; escopo: string;
  valor_total: number; valor_mensal: number; inicio: string | null; fim: string | null;
  status: "negociacao" | "ativo" | "concluido" | "cancelado"; link: string; notas: string;
};
const NOME = { negociacao: "Em negociação", ativo: "Ativo", concluido: "Concluído", cancelado: "Cancelado" } as const;

export default function Contratos() {
  const { linhas, carregando, erro, salvar, remover } = useTabela<Contrato>("contratos");
  const [ed, setEd] = useState<Contrato | "novo" | null>(null);
  const [filtro, setFiltro] = useState<"todos" | Contrato["status"]>("todos");
  const hoje = hojeISO();
  const ativos = linhas.filter((c) => c.status === "ativo");
  const mrr = ativos.reduce((s, c) => s + Number(c.valor_mensal), 0);
  const total = ativos.reduce((s, c) => s + Number(c.valor_total), 0);
  const vencendo = ativos.filter((c) => c.fim && c.fim >= hoje && c.fim <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)).length;
  const lista = linhas.filter((c) => filtro === "todos" || c.status === filtro);

  return (
    <>
      <Cabecalho titulo="Contratos e projetos" sub="Clientes, escopo e valores. Serve de base para planejar os próximos projetos.">
        <select className="adm-busca" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} aria-label="Filtrar por situação">
          <option value="todos">Todos</option>
          {Object.entries(NOME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="adm-btn adm-btn-primario" onClick={() => setEd("novo")}>+ Contrato</button>
      </Cabecalho>
      <Erro texto={erro} />
      <section className="adm-indicadores tres">
        <Indicador rotulo="Contratos ativos" valor={String(ativos.length)} detalhe={`${formatarMoeda(total)} em contratos`} />
        <Indicador rotulo="Recorrência mensal" valor={formatarMoeda(mrr)} detalhe="mensalidades dos contratos ativos" tom="bom" />
        <Indicador rotulo="Vencem em 60 dias" valor={String(vencendo)} tom={vencendo ? "ruim" : undefined} />
      </section>
      <section className="adm-pautas">
        {lista.map((c) => (
          <article key={c.id} className="adm-pauta">
            <header>
              <h3>{c.cliente}{c.projeto ? ` · ${c.projeto}` : ""}</h3>
              <span className={`adm-chip ct-${c.status}`}>{NOME[c.status]}</span>
            </header>
            {c.descricao && <p className="adm-texto">{c.descricao}</p>}
            <p className="adm-sub">
              {formatarMoeda(Number(c.valor_total))}{Number(c.valor_mensal) ? ` + ${formatarMoeda(Number(c.valor_mensal))}/mês` : ""} · {dataCurta(c.inicio)} a {dataCurta(c.fim)}
            </p>
            {c.escopo && <details><summary>Escopo</summary><p className="adm-texto">{c.escopo}</p></details>}
            {c.notas && <details><summary>Notas</summary><p className="adm-texto">{c.notas}</p></details>}
            <div className="adm-acoes">
              {/^https?:\/\//.test(c.link) && <a className="adm-btn" href={c.link} target="_blank" rel="noopener noreferrer">Abrir contrato</a>}
              <button className="adm-btn" onClick={() => setEd(c)}>Editar</button>
              <button className="adm-btn perigo" onClick={() => confirm(`Excluir o contrato de ${c.cliente}?`) && remover(c.id)}>Excluir</button>
            </div>
          </article>
        ))}
        {!carregando && !lista.length && <p className="adm-vazio">Nenhum contrato nesta visão.</p>}
      </section>
      {ed && <FormContrato inicial={ed === "novo" ? undefined : ed} aoFechar={() => setEd(null)} aoSalvar={async (c) => { if (await salvar(c)) setEd(null); }} />}
    </>
  );
}

function FormContrato({ inicial, aoSalvar, aoFechar }: { inicial?: Contrato; aoSalvar: (c: Contrato) => void; aoFechar: () => void }) {
  const [c, setC] = useState<Contrato>(inicial ?? { id: novoId(), cliente: "", projeto: "", descricao: "", escopo: "", valor_total: 0, valor_mensal: 0, inicio: null, fim: null, status: "negociacao", link: "", notas: "" });
  const m = <K extends keyof Contrato>(k: K, v: Contrato[K]) => setC((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar contrato" : "Novo contrato"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); const { criado_em: _x, ...r } = c as Contrato & { criado_em?: string }; aoSalvar(r as Contrato); }}>
        <Campo rotulo="Cliente"><input required maxLength={120} value={c.cliente} onChange={(e) => m("cliente", e.target.value)} /></Campo>
        <Campo rotulo="Projeto"><input maxLength={120} value={c.projeto} onChange={(e) => m("projeto", e.target.value)} /></Campo>
        <Campo rotulo="Situação"><select value={c.status} onChange={(e) => m("status", e.target.value as Contrato["status"])}>{Object.entries(NOME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo rotulo="Link do contrato (Drive, PDF)"><input type="url" placeholder="https://" value={c.link} onChange={(e) => m("link", e.target.value)} /></Campo>
        <Campo rotulo="Valor total (R$)"><input inputMode="decimal" defaultValue={c.valor_total || ""} onChange={(e) => m("valor_total", valorDe(e.target.value))} /></Campo>
        <Campo rotulo="Mensalidade (R$)"><input inputMode="decimal" defaultValue={c.valor_mensal || ""} onChange={(e) => m("valor_mensal", valorDe(e.target.value))} /></Campo>
        <Campo rotulo="Início"><input type="date" value={c.inicio ?? ""} onChange={(e) => m("inicio", e.target.value || null)} /></Campo>
        <Campo rotulo="Fim"><input type="date" value={c.fim ?? ""} onChange={(e) => m("fim", e.target.value || null)} /></Campo>
        <Campo rotulo="Resumo" largo><input maxLength={300} value={c.descricao} onChange={(e) => m("descricao", e.target.value)} /></Campo>
        <Campo rotulo="Escopo / entregas" largo><textarea rows={4} maxLength={6000} value={c.escopo} onChange={(e) => m("escopo", e.target.value)} /></Campo>
        <Campo rotulo="Notas internas" largo><textarea rows={3} maxLength={4000} value={c.notas} onChange={(e) => m("notas", e.target.value)} /></Campo>
        <div className="adm-form-acoes"><button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button><button className="adm-btn adm-btn-primario">Salvar</button></div>
      </form>
    </Janela>
  );
}
