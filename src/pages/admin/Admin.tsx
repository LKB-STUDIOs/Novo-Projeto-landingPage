import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import "@fontsource-variable/saira/wdth.css";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/sora";
import "./admin.css";
import * as acesso from "./acesso";
import { COMPARTILHADO, documento } from "./nuvem";
import { sincronizar } from "./sincronia";
import Videos from "./VideosAba";
import { Revisor } from "./Revisor";
import Vendas from "./vendas/Vendas";
import { esquecer as esquecerPlanilha } from "./vendas/planilha";
import {
  EQUIPE, ETAPAS, NOME_ETAPA, NOME_STATUS, SERVICOS, STATUS,
  apagarDados, atrasado, carregar, exemplo, formatarData, formatarMoeda, hojeISO, novoId,
  projetoDoLead, resumir, salvar, validarEstado,
  type Estado, type Etapa, type Lancamento, type Lead, type Projeto,
} from "./dados";

const ABAS = [
  ["painel", "Painel"],
  ["leads", "Leads"],
  ["projetos", "Projetos"],
  ["financeiro", "Financeiro"],
  ["vendas", "Vendas"],
  ["videos", "Vídeos"],
  ["revisor", "Revisor"],
  ["config", "Configurações"],
] as const;
type Aba = (typeof ABAS)[number][0];

/* ============================================================
   Portão: primeiro acesso → login → plataforma
   ============================================================ */

export default function Admin() {
  const [fase, setFase] = useState<"entrar" | "dentro">(() => (acesso.sessaoAtiva() ? "dentro" : "entrar"));

  useEffect(() => {
    const anterior = document.title;
    document.title = "Plataforma Ápice · Admin";
    // a área administrativa não deve aparecer em buscadores
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { document.title = anterior; meta.remove(); };
  }, []);

  if (fase === "dentro") return <Plataforma aoSair={() => { acesso.sair(); setFase("entrar"); }} />;
  return <Entrada aoEntrar={() => setFase("dentro")} />;
}

function Entrada({ aoEntrar }: { aoEntrar: () => void }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const tentativas = useRef(0);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    try {
      if (await acesso.entrar(email, senha)) {
        aoEntrar();
      } else {
        tentativas.current++;
        // espera crescente a cada erro, para dificultar tentativa e erro
        await new Promise((r) => setTimeout(r, Math.min(8000, 400 * 2 ** tentativas.current)));
        setErro("E-mail ou senha incorretos.");
      }
    } catch (err) {
      setErro(COMPARTILHADO && err instanceof Error && !(err instanceof TypeError) ? err.message : "Não foi possível continuar.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <main className="adm adm-entrada">
      <form className="adm-cartao-entrada" onSubmit={enviar}>
        <p className="adm-marca">apice<span>plataforma</span></p>
        <h1>Entrar no Ápice</h1>
        <p className="adm-sub">Área restrita da equipe Ápice.</p>
        <label className="adm-campo">
          <span>E-mail</span>
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="adm-campo">
          <span>Senha</span>
          <input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="adm-erro" role="alert">{erro}</p>}
        <button className="adm-btn adm-btn-primario" disabled={ocupado}>{ocupado ? "Aguarde…" : "Entrar"}</button>
        <Link to="/" className="adm-voltar">← Voltar ao site</Link>
      </form>
    </main>
  );
}

/* ============================================================
   Plataforma
   ============================================================ */

function Plataforma({ aoSair }: { aoSair: () => void }) {
  const { aba: abaUrl } = useParams();
  const aba: Aba = ABAS.some(([k]) => k === abaUrl) ? (abaUrl as Aba) : "painel";
  const [estado, setEstado] = useState<Estado>(() => (COMPARTILHADO ? validarEstado({}) : carregar()));
  const [menu, setMenu] = useState(false);
  const [pronto, setPronto] = useState(!COMPARTILHADO);
  const [avisoRede, setAvisoRede] = useState("");
  const sincronia = useRef<ReturnType<typeof sincronizar> | null>(null);
  const doServidor = useRef<Estado | null>(null);

  // com servidor: busca o que a equipe mudou
  useEffect(() => {
    if (!COMPARTILHADO) return;
    const s = sincronizar(documento("estado"), {
      aplicar: (d) => {
        const e = validarEstado(d.dados ?? {});
        doServidor.current = e;
        setEstado(e);
        setPronto(true);
      },
      avisar: setAvisoRede,
    });
    sincronia.current = s;
    s.atualizar();
    const t = setInterval(s.atualizar, 5000);
    const segurar = (ev: BeforeUnloadEvent) => { if (s.temPendencia()) ev.preventDefault(); };
    addEventListener("beforeunload", segurar);
    return () => { s.parar(); clearInterval(t); removeEventListener("beforeunload", segurar); };
  }, []);

  // grava a cada mudança
  const primeira = useRef(true);
  useEffect(() => {
    if (COMPARTILHADO) {
      // o que acabou de chegar do servidor não precisa voltar para ele
      if (doServidor.current && estado !== doServidor.current) sincronia.current?.enviar(estado);
      return;
    }
    if (primeira.current) { primeira.current = false; return; }
    salvar(estado);
  }, [estado]);

  // a sessão expira: confere de tempos em tempos
  useEffect(() => {
    const t = setInterval(() => { if (!acesso.sessaoAtiva()) aoSair(); }, COMPARTILHADO ? 5000 : 60_000);
    return () => clearInterval(t);
  }, [aoSair]);

  const atualizar = (f: (e: Estado) => Estado) => setEstado((e) => f(e));

  return (
    <div className={`adm adm-app ${menu ? "menu-aberto" : ""}`}>
      <aside className="adm-lateral">
        <p className="adm-marca">apice<span>plataforma</span></p>
        <nav aria-label="Seções da plataforma">
          {ABAS.map(([k, nome]) => (
            <Link key={k} to={k === "painel" ? "/admin" : `/admin/${k}`} className={aba === k ? "ativo" : ""} onClick={() => setMenu(false)}>
              {nome}
            </Link>
          ))}
        </nav>
        <div className="adm-lateral-pe">
          <span className="adm-usuario" title={acesso.emailAdmin()}>{acesso.emailAdmin()}</span>
          <Link to="/" className="adm-link">Ver site</Link>
          <button className="adm-link" onClick={aoSair}>Sair</button>
        </div>
      </aside>
      <button className="adm-menu-botao" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
        {menu ? "Fechar" : "Menu"}
      </button>
      <main className="adm-conteudo">
        {avisoRede && <p className="adm-aviso" role="alert">{avisoRede}</p>}
        {!pronto && !["vendas", "videos", "revisor"].includes(aba) && <p className="adm-vazio">Carregando os dados da equipe…</p>}
        {pronto && aba === "painel" && <Painel estado={estado} preencher={COMPARTILHADO ? undefined : () => setEstado(exemplo())} />}
        {pronto && aba === "leads" && <Leads estado={estado} atualizar={atualizar} />}
        {pronto && aba === "projetos" && <Projetos estado={estado} atualizar={atualizar} />}
        {pronto && aba === "financeiro" && <Financeiro estado={estado} atualizar={atualizar} />}
        {aba === "vendas" && <Vendas />}
        {aba === "revisor" && <Revisor />}
        {aba === "videos" && <Videos />}
        {pronto && aba === "config" && <Configuracoes estado={estado} setEstado={setEstado} />}
      </main>
    </div>
  );
}

function Cabecalho({ titulo, sub, children }: { titulo: string; sub?: string; children?: ReactNode }) {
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

function Indicador({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: string; detalhe?: string; tom?: "bom" | "ruim" }) {
  return (
    <div className={`adm-indicador ${tom ?? ""}`}>
      <span>{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

/* ---------- Painel ---------- */

function Painel({ estado, preencher }: { estado: Estado; preencher?: () => void }) {
  const hoje = hojeISO();
  const r = useMemo(() => resumir(estado, hoje), [estado, hoje]);
  const vazio = !estado.leads.length && !estado.projetos.length && !estado.lancamentos.length;
  const maior = Math.max(1, ...r.meses.flatMap((m) => [m.receita, m.despesa]));
  const prazos = estado.projetos
    .filter((p) => p.status !== "entregue" && p.prazo)
    .sort((a, b) => a.prazo.localeCompare(b.prazo))
    .slice(0, 5);

  return (
    <>
      <Cabecalho titulo="Painel" sub={`Visão geral do estúdio · ${formatarData(hoje)}`} />
      {vazio && (
        <div className="adm-aviso">
          <p>A plataforma ainda está vazia. Cadastre leads, projetos e lançamentos nas abas ao lado, ou carregue dados de exemplo para conhecer.</p>
          {preencher && <button className="adm-btn" onClick={preencher}>Carregar exemplo</button>}
        </div>
      )}
      <section className="adm-indicadores">
        <Indicador rotulo="Leads em aberto" valor={String(r.leadsAbertos)} detalhe={`${formatarMoeda(r.valorPipeline)} em negociação`} />
        <Indicador rotulo="Conversão" valor={r.conversao === null ? "—" : `${Math.round(r.conversao * 100)}%`} detalhe="fechados ÷ (fechados + perdidos)" />
        <Indicador rotulo="Projetos ativos" valor={String(r.projetosAtivos)} detalhe={r.projetosAtrasados ? `${r.projetosAtrasados} com prazo vencido` : "nenhum atrasado"} tom={r.projetosAtrasados ? "ruim" : undefined} />
        <Indicador rotulo="Resultado do mês" valor={formatarMoeda(r.receitaMes - r.despesaMes)} detalhe={`${formatarMoeda(r.receitaMes)} entrou · ${formatarMoeda(r.despesaMes)} saiu`} tom={r.receitaMes - r.despesaMes >= 0 ? "bom" : "ruim"} />
      </section>

      <div className="adm-grade-2">
        <section className="adm-bloco">
          <h2>Receitas e despesas · 6 meses</h2>
          <div className="adm-barras" role="img" aria-label="Gráfico de receitas e despesas dos últimos 6 meses">
            {r.meses.map((m) => (
              <div key={m.mes} className="adm-barra-mes" title={`${m.mes}: ${formatarMoeda(m.receita)} receita, ${formatarMoeda(m.despesa)} despesa`}>
                <div className="adm-barra-par">
                  <i className="receita" style={{ height: `${(m.receita / maior) * 100}%` }} />
                  <i className="despesa" style={{ height: `${(m.despesa / maior) * 100}%` }} />
                </div>
                <span>{m.mes}</span>
              </div>
            ))}
          </div>
          <p className="adm-legenda"><i className="receita" /> Receita <i className="despesa" /> Despesa · Saldo acumulado: <strong>{formatarMoeda(r.saldoTotal)}</strong></p>
        </section>

        <section className="adm-bloco">
          <h2>Funil de leads</h2>
          <ul className="adm-funil">
            {ETAPAS.map((et) => {
              const n = estado.leads.filter((l) => l.etapa === et).length;
              return (
                <li key={et}>
                  <span>{NOME_ETAPA[et]}</span>
                  <div><i className={`etapa-${et}`} style={{ width: `${estado.leads.length ? (n / estado.leads.length) * 100 : 0}%` }} /></div>
                  <b>{n}</b>
                </li>
              );
            })}
          </ul>
          <h2 className="adm-h2-espaco">Próximos prazos</h2>
          {prazos.length ? (
            <ul className="adm-lista-simples">
              {prazos.map((p) => (
                <li key={p.id} className={atrasado(p, hoje) ? "atrasado" : ""}>
                  <span>{p.nome} <small>{p.cliente}</small></span>
                  <b>{formatarData(p.prazo)}</b>
                </li>
              ))}
            </ul>
          ) : <p className="adm-vazio">Nenhum projeto com prazo.</p>}
        </section>
      </div>
    </>
  );
}

/* ---------- Formulários ---------- */

function Janela({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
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

function Campo({ rotulo, children, largo }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return (
    <label className={`adm-campo ${largo ? "largo" : ""}`}>
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

const valorDe = (v: string) => Math.max(0, Number(v.replace(/\./g, "").replace(",", ".")) || 0);

function FormLead({ inicial, aoSalvar, aoFechar }: { inicial?: Lead; aoSalvar: (l: Lead) => void; aoFechar: () => void }) {
  const [l, setL] = useState<Lead>(
    inicial ?? { id: novoId(), nome: "", empresa: "", contato: "", servico: "Site", valor: 0, etapa: "novo", notas: "", criadoEm: hojeISO() },
  );
  const m = <K extends keyof Lead>(k: K, v: Lead[K]) => setL((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar lead" : "Novo lead"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(l); }}>
        <Campo rotulo="Nome"><input required maxLength={120} value={l.nome} onChange={(e) => m("nome", e.target.value)} /></Campo>
        <Campo rotulo="Empresa"><input maxLength={120} value={l.empresa} onChange={(e) => m("empresa", e.target.value)} /></Campo>
        <Campo rotulo="WhatsApp ou e-mail"><input maxLength={120} value={l.contato} onChange={(e) => m("contato", e.target.value)} /></Campo>
        <Campo rotulo="Serviço">
          <select value={l.servico} onChange={(e) => m("servico", e.target.value)}>
            {SERVICOS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Valor estimado (R$)"><input inputMode="decimal" defaultValue={l.valor || ""} onChange={(e) => m("valor", valorDe(e.target.value))} /></Campo>
        <Campo rotulo="Etapa">
          <select value={l.etapa} onChange={(e) => m("etapa", e.target.value as Etapa)}>
            {ETAPAS.map((s) => <option key={s} value={s}>{NOME_ETAPA[s]}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Anotações" largo><textarea rows={3} maxLength={2000} value={l.notas} onChange={(e) => m("notas", e.target.value)} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormProjeto({ inicial, aoSalvar, aoFechar }: { inicial?: Projeto; aoSalvar: (p: Projeto) => void; aoFechar: () => void }) {
  const [p, setP] = useState<Projeto>(
    inicial ?? { id: novoId(), nome: "", cliente: "", servico: "Site", status: "planejamento", progresso: 0, valor: 0, prazo: "", responsavel: "", notas: "" },
  );
  const m = <K extends keyof Projeto>(k: K, v: Projeto[K]) => setP((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar projeto" : "Novo projeto"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(p); }}>
        <Campo rotulo="Nome do projeto"><input required maxLength={120} value={p.nome} onChange={(e) => m("nome", e.target.value)} /></Campo>
        <Campo rotulo="Cliente"><input required maxLength={120} value={p.cliente} onChange={(e) => m("cliente", e.target.value)} /></Campo>
        <Campo rotulo="Serviço">
          <select value={p.servico} onChange={(e) => m("servico", e.target.value)}>
            {SERVICOS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Status">
          <select value={p.status} onChange={(e) => { const s = e.target.value as Projeto["status"]; setP((x) => ({ ...x, status: s, progresso: s === "entregue" ? 100 : x.progresso })); }}>
            {STATUS.map((s) => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}
          </select>
        </Campo>
        <Campo rotulo={`Progresso: ${p.progresso}%`}><input type="range" min={0} max={100} step={5} value={p.progresso} onChange={(e) => m("progresso", Number(e.target.value))} /></Campo>
        <Campo rotulo="Valor (R$)"><input inputMode="decimal" defaultValue={p.valor || ""} onChange={(e) => m("valor", valorDe(e.target.value))} /></Campo>
        <Campo rotulo="Prazo"><input type="date" value={p.prazo} onChange={(e) => m("prazo", e.target.value)} /></Campo>
        <Campo rotulo="Responsável">
          <select value={p.responsavel} onChange={(e) => m("responsavel", e.target.value)}>
            <option value="">—</option>
            {EQUIPE.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Anotações" largo><textarea rows={3} maxLength={2000} value={p.notas} onChange={(e) => m("notas", e.target.value)} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormLancamento({ inicial, aoSalvar, aoFechar }: { inicial?: Lancamento; aoSalvar: (f: Lancamento) => void; aoFechar: () => void }) {
  const [f, setF] = useState<Lancamento>(
    inicial ?? { id: novoId(), tipo: "receita", descricao: "", categoria: "Projeto", valor: 0, data: hojeISO() },
  );
  const m = <K extends keyof Lancamento>(k: K, v: Lancamento[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Janela titulo={inicial ? "Editar lançamento" : "Novo lançamento"} aoFechar={aoFechar}>
      <form className="adm-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(f); }}>
        <Campo rotulo="Tipo">
          <select value={f.tipo} onChange={(e) => m("tipo", e.target.value as Lancamento["tipo"])}>
            <option value="receita">Receita</option>
            <option value="despesa">Despesa</option>
          </select>
        </Campo>
        <Campo rotulo="Data"><input type="date" required value={f.data} onChange={(e) => m("data", e.target.value)} /></Campo>
        <Campo rotulo="Descrição" largo><input required maxLength={160} value={f.descricao} onChange={(e) => m("descricao", e.target.value)} /></Campo>
        <Campo rotulo="Categoria"><input maxLength={60} list="adm-categorias" value={f.categoria} onChange={(e) => m("categoria", e.target.value)} /></Campo>
        <datalist id="adm-categorias">
          {["Projeto", "Recorrente", "Infraestrutura", "Ferramentas", "Marketing", "Impostos", "Pessoal"].map((c) => <option key={c} value={c} />)}
        </datalist>
        <Campo rotulo="Valor (R$)"><input required inputMode="decimal" defaultValue={f.valor || ""} onChange={(e) => m("valor", valorDe(e.target.value))} /></Campo>
        <div className="adm-form-acoes">
          <button type="button" className="adm-btn" onClick={aoFechar}>Cancelar</button>
          <button className="adm-btn adm-btn-primario">Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

const substituir = <T extends { id: string }>(lista: T[], item: T) =>
  lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? item : x)) : [item, ...lista];

type PropsAba = { estado: Estado; atualizar: (f: (e: Estado) => Estado) => void };

/* ---------- Leads (quadro por etapa) ---------- */

function Leads({ estado, atualizar }: PropsAba) {
  const [editando, setEditando] = useState<Lead | "novo" | null>(null);
  const [busca, setBusca] = useState("");
  const navegar = useNavigate();
  const q = busca.trim().toLowerCase();
  const filtrados = estado.leads.filter((l) => !q || `${l.nome} ${l.empresa} ${l.servico}`.toLowerCase().includes(q));

  const mover = (l: Lead, passo: number) => {
    const etapa = ETAPAS[ETAPAS.indexOf(l.etapa) + passo];
    if (!etapa) return;
    atualizar((e) => ({ ...e, leads: substituir(e.leads, { ...l, etapa }) }));
  };
  const remover = (l: Lead) => {
    if (confirm(`Excluir o lead "${l.nome}"?`)) atualizar((e) => ({ ...e, leads: e.leads.filter((x) => x.id !== l.id) }));
  };
  const virarProjeto = (l: Lead) => {
    atualizar((e) => ({ ...e, projetos: [projetoDoLead(l), ...e.projetos] }));
    navegar("/admin/projetos");
  };

  return (
    <>
      <Cabecalho titulo="Leads" sub="Quem pediu orçamento, do primeiro contato ao fechamento.">
        <input className="adm-busca" type="search" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar leads" />
        <button className="adm-btn adm-btn-primario" onClick={() => setEditando("novo")}>+ Novo lead</button>
      </Cabecalho>
      <div className="adm-quadro">
        {ETAPAS.map((et, i) => {
          const daEtapa = filtrados.filter((l) => l.etapa === et);
          return (
            <section key={et} className={`adm-coluna etapa-${et}`}>
              <h2>{NOME_ETAPA[et]} <span>{daEtapa.length}</span></h2>
              <small className="adm-coluna-total">{formatarMoeda(daEtapa.reduce((s, l) => s + l.valor, 0))}</small>
              {daEtapa.map((l) => (
                <article key={l.id} className="adm-card">
                  <button className="adm-card-corpo" onClick={() => setEditando(l)}>
                    <strong>{l.nome}</strong>
                    {l.empresa && <span>{l.empresa}</span>}
                    <span className="adm-chip">{l.servico}</span>
                    {l.valor > 0 && <b>{formatarMoeda(l.valor)}</b>}
                  </button>
                  <div className="adm-card-acoes">
                    <button disabled={i === 0} onClick={() => mover(l, -1)} aria-label="Voltar etapa">←</button>
                    <button disabled={i === ETAPAS.length - 1} onClick={() => mover(l, 1)} aria-label="Avançar etapa">→</button>
                    {et === "fechado" && <button onClick={() => virarProjeto(l)}>Criar projeto</button>}
                    <button className="perigo" onClick={() => remover(l)} aria-label={`Excluir ${l.nome}`}>Excluir</button>
                  </div>
                </article>
              ))}
              {!daEtapa.length && <p className="adm-vazio">Nada aqui.</p>}
            </section>
          );
        })}
      </div>
      {editando && (
        <FormLead
          inicial={editando === "novo" ? undefined : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={(l) => { atualizar((e) => ({ ...e, leads: substituir(e.leads, l) })); setEditando(null); }}
        />
      )}
    </>
  );
}

/* ---------- Projetos ---------- */

function Projetos({ estado, atualizar }: PropsAba) {
  const [editando, setEditando] = useState<Projeto | "novo" | null>(null);
  const [filtro, setFiltro] = useState<"ativos" | "todos" | Projeto["status"]>("ativos");
  const hoje = hojeISO();
  const lista = estado.projetos
    .filter((p) => filtro === "todos" || (filtro === "ativos" ? p.status !== "entregue" && p.status !== "pausado" : p.status === filtro))
    .sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"));

  const remover = (p: Projeto) => {
    if (confirm(`Excluir o projeto "${p.nome}"?`)) atualizar((e) => ({ ...e, projetos: e.projetos.filter((x) => x.id !== p.id) }));
  };

  return (
    <>
      <Cabecalho titulo="Projetos" sub="Entregas em andamento, prazos e responsáveis.">
        <select className="adm-busca" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} aria-label="Filtrar projetos">
          <option value="ativos">Ativos</option>
          <option value="todos">Todos</option>
          {STATUS.map((s) => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}
        </select>
        <button className="adm-btn adm-btn-primario" onClick={() => setEditando("novo")}>+ Novo projeto</button>
      </Cabecalho>
      {lista.length ? (
        <div className="adm-grade-projetos">
          {lista.map((p) => (
            <article key={p.id} className={`adm-projeto ${atrasado(p, hoje) ? "atrasado" : ""}`}>
              <header>
                <span className={`adm-status status-${p.status}`}>{NOME_STATUS[p.status]}</span>
                {atrasado(p, hoje) && <span className="adm-status atrasado">Atrasado</span>}
              </header>
              <h3>{p.nome}</h3>
              <p className="adm-sub">{p.cliente} · {p.servico}</p>
              <div className="adm-progresso" role="progressbar" aria-valuenow={p.progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
                <i style={{ width: `${p.progresso}%` }} />
              </div>
              <dl>
                <div><dt>Progresso</dt><dd>{p.progresso}%</dd></div>
                <div><dt>Prazo</dt><dd>{formatarData(p.prazo)}</dd></div>
                <div><dt>Valor</dt><dd>{formatarMoeda(p.valor)}</dd></div>
                <div><dt>Responsável</dt><dd>{p.responsavel || "—"}</dd></div>
              </dl>
              <div className="adm-card-acoes">
                <button onClick={() => setEditando(p)}>Editar</button>
                <button className="perigo" onClick={() => remover(p)}>Excluir</button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="adm-vazio adm-bloco">Nenhum projeto neste filtro.</p>}
      {editando && (
        <FormProjeto
          inicial={editando === "novo" ? undefined : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={(p) => { atualizar((e) => ({ ...e, projetos: substituir(e.projetos, p) })); setEditando(null); }}
        />
      )}
    </>
  );
}

/* ---------- Financeiro ---------- */

function Financeiro({ estado, atualizar }: PropsAba) {
  const [editando, setEditando] = useState<Lancamento | "novo" | null>(null);
  const [mes, setMes] = useState(hojeISO().slice(0, 7));
  const doMes = estado.lancamentos.filter((f) => f.data.startsWith(mes)).sort((a, b) => b.data.localeCompare(a.data));
  const receita = doMes.filter((f) => f.tipo === "receita").reduce((s, f) => s + f.valor, 0);
  const despesa = doMes.filter((f) => f.tipo === "despesa").reduce((s, f) => s + f.valor, 0);

  const remover = (f: Lancamento) => {
    if (confirm(`Excluir "${f.descricao}"?`)) atualizar((e) => ({ ...e, lancamentos: e.lancamentos.filter((x) => x.id !== f.id) }));
  };

  return (
    <>
      <Cabecalho titulo="Financeiro" sub="Entradas e saídas do estúdio.">
        <input className="adm-busca" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} aria-label="Mês" />
        <button className="adm-btn adm-btn-primario" onClick={() => setEditando("novo")}>+ Lançamento</button>
      </Cabecalho>
      <section className="adm-indicadores tres">
        <Indicador rotulo="Receitas" valor={formatarMoeda(receita)} tom="bom" />
        <Indicador rotulo="Despesas" valor={formatarMoeda(despesa)} tom="ruim" />
        <Indicador rotulo="Resultado" valor={formatarMoeda(receita - despesa)} tom={receita - despesa >= 0 ? "bom" : "ruim"} />
      </section>
      <section className="adm-bloco">
        {doMes.length ? (
          <div className="adm-tabela-rolagem">
            <table className="adm-tabela">
              <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th className="num">Valor</th><th /></tr></thead>
              <tbody>
                {doMes.map((f) => (
                  <tr key={f.id}>
                    <td>{formatarData(f.data)}</td>
                    <td>{f.descricao}</td>
                    <td>{f.categoria}</td>
                    <td className={`num ${f.tipo}`}>{f.tipo === "despesa" ? "−" : "+"} {formatarMoeda(f.valor)}</td>
                    <td className="adm-tabela-acoes">
                      <button onClick={() => setEditando(f)}>Editar</button>
                      <button className="perigo" onClick={() => remover(f)}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="adm-vazio">Nenhum lançamento neste mês.</p>}
      </section>
      {editando && (
        <FormLancamento
          inicial={editando === "novo" ? undefined : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={(f) => { atualizar((e) => ({ ...e, lancamentos: substituir(e.lancamentos, f) })); setEditando(null); }}
        />
      )}
    </>
  );
}

/* ---------- Configurações ---------- */

function Configuracoes({ estado, setEstado }: { estado: Estado; setEstado: (e: Estado) => void }) {
  const [aviso, setAviso] = useState("");
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  const exportar = () => {
    const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lbk-plataforma-${hojeISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAviso("Backup baixado.");
  };

  const importar = async (f: File) => {
    if (f.size > 5_000_000) return setAviso("Arquivo grande demais (limite de 5 MB).");
    try {
      const e = validarEstado(JSON.parse(await f.text()));
      if (!confirm(`Substituir os dados atuais por ${e.leads.length} leads, ${e.projetos.length} projetos e ${e.lancamentos.length} lançamentos?`)) return;
      setEstado(e);
      setAviso("Backup restaurado.");
    } catch {
      setAviso("Esse arquivo não é um backup válido.");
    }
  };

  const mudarSenha = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await acesso.trocarSenha(atual, nova);
      setAtual(""); setNova("");
      setAviso("Senha alterada neste navegador.");
    } catch (err) {
      setAviso(err instanceof Error ? err.message : "Não foi possível trocar a senha.");
    }
  };

  return (
    <>
      <Cabecalho titulo="Configurações" />
      {aviso && <p className="adm-aviso" role="status">{aviso}</p>}
      <div className="adm-grade-2">
        <section className="adm-bloco">
          <h2>Backup</h2>
          <p className="adm-sub">{COMPARTILHADO
            ? "Os dados ficam no servidor e são os mesmos para toda a equipe. Restaurar um backup substitui os dados de todos."
            : "Os dados ficam guardados só neste navegador. Baixe um backup com frequência e use-o para levar os dados a outro computador."}</p>
          <div className="adm-acoes">
            <button className="adm-btn adm-btn-primario" onClick={exportar}>Baixar backup</button>
            <button className="adm-btn" onClick={() => arquivo.current?.click()}>Restaurar backup</button>
            <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = ""; }} />
          </div>
        </section>
        {!COMPARTILHADO && <section className="adm-bloco">
          <h2>Trocar senha</h2>
          <p className="adm-sub">Vale para este navegador. Para mudar em todos os computadores, peça para atualizar as contas no deploy.</p>
          <form className="adm-form" onSubmit={mudarSenha}>
            <Campo rotulo="Senha atual"><input type="password" required autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} /></Campo>
            <Campo rotulo="Nova senha"><input type="password" required minLength={acesso.SENHA_MINIMA} autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} /></Campo>
            <div className="adm-form-acoes"><button className="adm-btn adm-btn-primario">Salvar senha</button></div>
          </form>
        </section>}
        <section className="adm-bloco perigo">
          <h2>Zona de perigo</h2>
          <div className="adm-acoes">
            <button className="adm-btn perigo" onClick={() => {
              if (confirm(COMPARTILHADO ? "Apagar os leads, projetos e lançamentos de TODA A EQUIPE?" : "Apagar todos os leads, projetos e lançamentos deste navegador? Isso não tem volta.")) {
                apagarDados(); esquecerPlanilha(); setEstado(validarEstado({})); setAviso("Dados apagados.");
              }
            }}>Apagar todos os dados</button>
          </div>
        </section>
      </div>
    </>
  );
}
