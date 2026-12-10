import { useState } from "react";
import { Abas, Cabecalho, Campo, Erro, Janela, dataCurta } from "./ui";
import { hojeISO, novoId } from "./dados";
import { useSocios, useTabela, type Socio } from "./nuvem";

type Meta = { id: string; titulo: string; descricao: string; tipo: "meta" | "objetivo"; responsavel: string; prazo: string | null; progresso: number; status: "andamento" | "concluida" | "cancelada" };
type Tarefa = { id: string; titulo: string; responsavel: string; prazo: string | null; status: "a_fazer" | "andamento" | "feito"; meta_id: string | null; pauta_id: string | null };
type Pauta = { id: string; titulo: string };

const COLUNAS = [["a_fazer", "A fazer"], ["andamento", "Em andamento"], ["feito", "Feito"]] as const;

export default function Metas() {
  const [aba, setAba] = useState<"tarefas" | "metas">("tarefas");
  const { socios, eu } = useSocios();
  const metas = useTabela<Meta>("metas");
  const tarefas = useTabela<Tarefa>("tarefas");
  const pautas = useTabela<Pauta>("pautas");
  const [quem, setQuem] = useState("todos");
  const [metaEd, setMetaEd] = useState<Meta | "nova" | null>(null);
  const [tarEd, setTarEd] = useState<Tarefa | "nova" | null>(null);
  const hoje = hojeISO();
  const visiveis = tarefas.linhas.filter((t) => quem === "todos" || t.responsavel === (quem === "eu" ? eu?.nome : quem));

  return (
    <>
      <Cabecalho titulo="Metas e tarefas" sub="Objetivos da LBK e o que cada sócio precisa entregar.">
        <button className="adm-btn" onClick={() => setMetaEd("nova")}>+ Meta / objetivo</button>
        <button className="adm-btn adm-btn-primario" onClick={() => setTarEd("nova")}>+ Tarefa</button>
      </Cabecalho>
      <Erro texto={metas.erro || tarefas.erro} />
      <Abas valor={aba} aoMudar={setAba} opcoes={[["tarefas", "Tarefas"], ["metas", "Metas e objetivos"]]} />

      {aba === "tarefas" && (
        <>
          <div className="adm-acoes">
            <select className="adm-busca" value={quem} onChange={(e) => setQuem(e.target.value)} aria-label="Filtrar por responsável">
              <option value="todos">Todos</option>
              <option value="eu">Minhas</option>
              {socios.map((s) => <option key={s.email}>{s.nome}</option>)}
            </select>
          </div>
          <div className="adm-kanban">
            {COLUNAS.map(([k, nome], i) => {
              const col = visiveis.filter((t) => t.status === k);
              return (
                <section key={k} className="adm-coluna">
                  <h2>{nome} <b>{col.length}</b></h2>
                  {col.map((t) => {
                    const meta = metas.linhas.find((m) => m.id === t.meta_id);
                    return (
                      <article key={t.id} className={`adm-cartao ${t.status !== "feito" && t.prazo && t.prazo < hoje ? "atrasado" : ""}`}>
                        <strong>{t.titulo}</strong>
                        <small>{t.responsavel || "sem responsável"}{t.prazo ? ` · ${dataCurta(t.prazo)}` : ""}</small>
                        {meta && <small>Meta: {meta.titulo}</small>}
                        <div className="adm-cartao-acoes">
                          {i > 0 && <button onClick={() => tarefas.salvar({ ...t, status: COLUNAS[i - 1]![0] })} aria-label="Mover para trás">←</button>}
                          <button onClick={() => setTarEd(t)}>Editar</button>
                          {i < 2 && <button onClick={() => tarefas.salvar({ ...t, status: COLUNAS[i + 1]![0] })} aria-label="Avançar">→</button>}
                        </div>
                      </article>
                    );
                  })}
                  {!col.length && <p className="adm-vazio">Nada aqui.</p>}
                </section>
              );
            })}
          </div>
        </>
      )}

      {aba === "metas" && (
        <section className="adm-pautas">
          {metas.linhas.map((m) => {
            const ts = tarefas.linhas.filter((t) => t.meta_id === m.id);
            const feitas = ts.filter((t) => t.status === "feito").length;
            return (
              <article key={m.id} className="adm-pauta">
                <header>
                  <h3>{m.titulo}</h3>
                  <span className="adm-chip">{m.tipo === "meta" ? "Meta" : "Objetivo"}{m.status !== "andamento" ? ` · ${m.status === "concluida" ? "concluída" : "cancelada"}` : ""}</span>
                </header>
                {m.descricao && <p className="adm-texto">{m.descricao}</p>}
                <div className="adm-progresso"><i style={{ width: `${m.progresso}%` }} /></div>
                <p className="adm-sub">{m.progresso}% · {m.responsavel || "sem responsável"}{m.prazo ? ` · até ${dataCurta(m.prazo)}` : ""} · {feitas}/{ts.length} tarefas feitas</p>
                <div className="adm-acoes">
                  <button className="adm-btn" onClick={() => setMetaEd(m)}>Editar</button>
                  <button className="adm-btn perigo" onClick={() => confirm(`Excluir "${m.titulo}"?`) && metas.remover(m.id)}>Excluir</button>
                </div>
              </article>
            );
          })}
          {!metas.carregando && !metas.linhas.length && <p className="adm-vazio">Nenhuma meta ainda. Defina o primeiro objetivo da LBK.</p>}
        </section>
      )}

      {metaEd && <FormMeta inicial={metaEd === "nova" ? undefined : metaEd} socios={socios} aoFechar={() => setMetaEd(null)} aoSalvar={async (m) => { if (await metas.salvar(m)) setMetaEd(null); }} />}
      {tarEd && (
        <FormTarefa inicial={tarEd === "nova" ? undefined : tarEd} socios={socios} metas={metas.linhas} pautas={pautas.linhas} aoFechar={() => setTarEd(null)}
          aoSalvar={async (t) => { if (await tarefas.salvar(t)) setTarEd(null); }} aoExcluir={tarEd !== "nova" ? async () => { if (confirm("Excluir esta tarefa?") && (await tarefas.remover(tarEd.id))) setTarEd(null); } : undefined} />
      )}
    </>
  );
}

function FormMeta({ inicial, socios, aoSalvar, aoFechar }: { inicial?: Meta; socios: Socio[]; aoSalvar: (m: Meta) => void; aoFechar: () => void }) {
  const [m, setM] = useState<Meta>(inicial ?? { id: novoId(), titulo: "", descricao: "", tipo: "meta", responsavel: "", prazo: null, progresso: 0, status: "andamento" });
  const s = <K extends keyof Meta>(k: K, v: Meta[K]) => setM((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar" : "Nova meta ou objetivo"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(m); }}>
        <Campo rotulo="Título" largo><input required maxLength={160} value={m.titulo} onChange={(e) => s("titulo", e.target.value)} /></Campo>
        <Campo rotulo="Tipo"><select value={m.tipo} onChange={(e) => s("tipo", e.target.value as Meta["tipo"])}><option value="meta">Meta (número a atingir)</option><option value="objetivo">Objetivo (direção)</option></select></Campo>
        <Campo rotulo="Responsável"><select value={m.responsavel} onChange={(e) => s("responsavel", e.target.value)}><option value="">Todos</option>{socios.map((x) => <option key={x.email}>{x.nome}</option>)}</select></Campo>
        <Campo rotulo="Prazo"><input type="date" value={m.prazo ?? ""} onChange={(e) => s("prazo", e.target.value || null)} /></Campo>
        <Campo rotulo="Situação"><select value={m.status} onChange={(e) => s("status", e.target.value as Meta["status"])}><option value="andamento">Em andamento</option><option value="concluida">Concluída</option><option value="cancelada">Cancelada</option></select></Campo>
        <Campo rotulo={`Progresso: ${m.progresso}%`} largo><input type="range" min={0} max={100} step={5} value={m.progresso} onChange={(e) => s("progresso", Number(e.target.value))} /></Campo>
        <Campo rotulo="Detalhes (como medimos?)" largo><textarea rows={3} maxLength={2000} value={m.descricao} onChange={(e) => s("descricao", e.target.value)} /></Campo>
        <div className="adm-form-acoes"><button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button><button className="adm-btn adm-btn-primario">Salvar</button></div>
      </form>
    </Janela>
  );
}

function FormTarefa({ inicial, socios, metas, pautas, aoSalvar, aoFechar, aoExcluir }: { inicial?: Tarefa; socios: Socio[]; metas: Meta[]; pautas: Pauta[]; aoSalvar: (t: Tarefa) => void; aoFechar: () => void; aoExcluir?: () => void }) {
  const [t, setT] = useState<Tarefa>(inicial ?? { id: novoId(), titulo: "", responsavel: "", prazo: null, status: "a_fazer", meta_id: null, pauta_id: null });
  const s = <K extends keyof Tarefa>(k: K, v: Tarefa[K]) => setT((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar tarefa" : "Nova tarefa"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(t); }}>
        <Campo rotulo="O que fazer" largo><input required maxLength={200} value={t.titulo} onChange={(e) => s("titulo", e.target.value)} /></Campo>
        <Campo rotulo="Responsável"><select value={t.responsavel} onChange={(e) => s("responsavel", e.target.value)}><option value="">Sem responsável</option>{socios.map((x) => <option key={x.email}>{x.nome}</option>)}</select></Campo>
        <Campo rotulo="Prazo"><input type="date" value={t.prazo ?? ""} onChange={(e) => s("prazo", e.target.value || null)} /></Campo>
        <Campo rotulo="Meta / objetivo"><select value={t.meta_id ?? ""} onChange={(e) => s("meta_id", e.target.value || null)}><option value="">Nenhum</option>{metas.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
        <Campo rotulo="Veio da pauta"><select value={t.pauta_id ?? ""} onChange={(e) => s("pauta_id", e.target.value || null)}><option value="">Nenhuma</option>{pautas.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
        <div className="adm-form-acoes">
          {aoExcluir && <button type="button" className="adm-btn perigo" onClick={aoExcluir}>Excluir</button>}
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}
