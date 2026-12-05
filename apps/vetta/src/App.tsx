import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ir, useRota, useSistema } from "./lib/store";
import { Icone } from "./ui";
import { abaixoMinimo, atrasadas, TODAS } from "./lib/consultas";
import { hoje } from "./lib/util";

const MODULOS = {
  inicio: lazy(() => import("./modulos/Inicio")),
  ia: lazy(() => import("./modulos/Assistente")),
  pdv: lazy(() => import("./modulos/Pdv")),
  produtos: lazy(() => import("./modulos/Produtos")),
  compras: lazy(() => import("./modulos/Compras")),
  clientes: lazy(() => import("./modulos/Clientes")),
  financeiro: lazy(() => import("./modulos/Financeiro")),
  trocas: lazy(() => import("./modulos/Trocas")),
  fiscal: lazy(() => import("./modulos/Fiscal")),
  digitais: lazy(() => import("./modulos/Digitais")),
  relatorios: lazy(() => import("./modulos/Relatorios")),
  config: lazy(() => import("./modulos/Config")),
};
type Mod = keyof typeof MODULOS;

export const MENU: [Mod, string, string][] = [
  ["inicio", "Página inicial", "inicio"],
  ["pdv", "Caixa (PDV)", "pdv"],
  ["produtos", "Produtos e estoque", "estoque"],
  ["compras", "Compras", "compras"],
  ["clientes", "Clientes e crediário", "clientes"],
  ["financeiro", "Financeiro", "financeiro"],
  ["trocas", "Trocas e devoluções", "trocas"],
  ["fiscal", "Fiscal (NF-e e NFC-e)", "fiscal"],
  ["digitais", "Vendas digitais", "digitais"],
  ["relatorios", "Relatórios", "relatorios"],
  ["config", "Configurações", "config"],
];

export function App() {
  const rota = useRota();
  const mod = (rota[0] in MODULOS ? rota[0] : "inicio") as Mod;
  const Tela = MODULOS[mod];
  const { e, loja, setLoja, avisos, armazenamentoCheio } = useSistema();
  const [menuAberto, setMenuAberto] = useState(false);
  const [sinoAberto, setSinoAberto] = useState(false);
  const [busca, setBusca] = useState("");

  useEffect(() => { setMenuAberto(false); setSinoAberto(false); window.scrollTo(0, 0); }, [mod]);
  useEffect(() => {
    const t = MENU.find((m) => m[0] === mod)?.[1] ?? (mod === "ia" ? "Assistente IA" : "");
    document.title = `${t} · Vetta`;
  }, [mod]);

  const alertas = useMemo(() => {
    const h = hoje();
    const out: { texto: string; ir: string; tom: string }[] = [];
    const atr = atrasadas(e).filter((p) => loja === TODAS || p.lojaId === loja);
    if (atr.length) out.push({ texto: `${atr.length} parcelas de crediário em atraso`, ir: "clientes/inadimplencia", tom: "vermelho" });
    const pagarHoje = e.lancamentos.filter((l) => l.tipo === "pagar" && !l.pagoEm && l.vencimento <= h);
    if (pagarHoje.length) out.push({ texto: `${pagarHoje.length} contas a pagar vencendo hoje ou vencidas`, ir: "financeiro/pagar", tom: "laranja" });
    const min = abaixoMinimo(e, loja);
    if (min.length) out.push({ texto: `${min.length} produtos abaixo do estoque mínimo`, ir: "compras/sugestao", tom: "amarelo" });
    const novos = e.digitais.filter((d) => d.status === "novo").length;
    if (novos) out.push({ texto: `${novos} pedidos digitais aguardando faturamento`, ir: "digitais", tom: "azul" });
    const cont = e.vendas.filter((v) => v.nota.status === "contingencia").length + e.notas.filter((n) => n.status === "contingencia").length;
    if (cont) out.push({ texto: `${cont} notas emitidas em contingência`, ir: "fiscal", tom: "vermelho" });
    return out;
  }, [e, loja]);

  const pesquisar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!busca.trim()) return;
    sessionStorage.setItem("vetta-pergunta", busca);
    setBusca("");
    ir("ia");
  };

  return (
    <div className={`app ${menuAberto ? "menu-aberto" : ""}`}>
      <aside className="lateral">
        <a className="marca" href="#/inicio">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#5b2bd6" /><path d="M8 9l8 15 8-15" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /><circle cx="24" cy="9" r="2.6" fill="#ff8a3d" /></svg>
          <span>vetta<small>gestão para varejo</small></span>
        </a>
        <form className="lateral-busca" onSubmit={pesquisar}>
          <Icone n="busca" t={15} />
          <input placeholder="Pergunte ao sistema…" value={busca} onChange={(ev) => setBusca(ev.target.value)} aria-label="Perguntar ao assistente" />
        </form>
        <a className={`botao-ia ${mod === "ia" ? "ativo" : ""}`} href="#/ia"><Icone n="ia" t={16} /> Assistente IA</a>
        <nav>
          {MENU.map(([id, rot, ic]) => (
            <a key={id} href={`#/${id}`} className={mod === id ? "ativo" : ""} aria-current={mod === id ? "page" : undefined}>
              <Icone n={ic} t={17} /> {rot}
            </a>
          ))}
        </nav>
        <div className="lateral-rodape">
          <span>{e.empresa.nome}</span>
          <small>Demonstração · dados fictícios</small>
        </div>
      </aside>
      <div className="fundo-menu" onClick={() => setMenuAberto(false)} />

      <div className="principal">
        <header className="topo">
          <button className="btn-icone so-celular" onClick={() => setMenuAberto(true)} aria-label="Abrir menu"><Icone n="menu" /></button>
          <h1>{mod === "ia" ? "Assistente IA" : MENU.find((m) => m[0] === mod)?.[1]}</h1>
          <div className="topo-dir">
            <label className="seletor-loja">
              <Icone n="loja" t={16} />
              <select value={loja} onChange={(ev) => setLoja(ev.target.value)} aria-label="Loja">
                <option value={TODAS}>Todas as lojas</option>
                {e.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome} · {l.cidade}</option>)}
              </select>
            </label>
            <div className="sino">
              <button className="btn-icone" onClick={() => setSinoAberto(!sinoAberto)} aria-label={`Alertas (${alertas.length})`} aria-expanded={sinoAberto}>
                <Icone n="sino" />{alertas.length > 0 && <span className="bolinha">{alertas.length}</span>}
              </button>
              {sinoAberto && (
                <div className="sino-lista">
                  <strong>Alertas</strong>
                  {alertas.length ? alertas.map((a) => (
                    <a key={a.texto} href={`#/${a.ir}`} onClick={() => setSinoAberto(false)}><i className={`ponto-${a.tom}`} />{a.texto}<Icone n="seta" t={14} /></a>
                  )) : <p>Tudo em dia por aqui.</p>}
                </div>
              )}
            </div>
            <div className="usuario"><span className="avatar">GE</span><span className="so-largo">Gerente<small>Acesso total</small></span></div>
          </div>
        </header>
        {armazenamentoCheio && <div className="faixa-aviso">O navegador ficou sem espaço para guardar os dados. Use “Restaurar dados” em Configurações.</div>}
        <main className="conteudo">
          <Suspense fallback={<div className="carregando">Carregando…</div>}>
            <Tela />
          </Suspense>
        </main>
      </div>

      <div className="avisos" aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`aviso aviso-${a.tipo}`}><Icone n={a.tipo === "ok" ? "ok" : "alerta"} t={16} />{a.texto}</div>)}
      </div>
    </div>
  );
}
