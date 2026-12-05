import { useMemo, useState } from "react";
import { ir, useRota, useSistema } from "../lib/store";
import { Abas, Campo, CampoValor, Icone, Kpi, Linhas, Modal, Painel, Selo, Tabela } from "../ui";
import type { Lancamento } from "../lib/tipos";
import { dre, fluxoProjetado, nomeLoja, pendentes, saldoConta, saldoTotal, TODAS } from "../lib/consultas";
import { baixarLancamento, estornarLancamento, novoLancamento } from "../lib/acoes";
import { baixarCsv, brl, contem, dataBR, hoje, MESES_LONGOS, pct, somaDias, somaMeses } from "../lib/util";

type Aba = "pagar" | "receber" | "fluxo" | "dre" | "contas";
const CATEGORIAS = ["Fornecedores", "Ocupação", "Pessoal", "Despesas gerais", "Marketing", "Impostos", "Vendas", "Crediário", "Outros"];

export default function Financeiro() {
  const rota = useRota();
  const aba = (["pagar", "receber", "fluxo", "dre", "contas"].includes(rota[1]) ? rota[1] : "pagar") as Aba;
  return (
    <>
      <Abas abas={[["pagar", "Contas a pagar"], ["receber", "Contas a receber"], ["fluxo", "Fluxo de caixa"], ["dre", "DRE"], ["contas", "Contas e extrato"]]} ativa={aba} onChange={(a) => ir(`financeiro/${a}`)} />
      {(aba === "pagar" || aba === "receber") && <Lancamentos tipo={aba} key={aba} />}
      {aba === "fluxo" && <Fluxo />}
      {aba === "dre" && <Dre />}
      {aba === "contas" && <Contas />}
    </>
  );
}

function Lancamentos({ tipo }: { tipo: "pagar" | "receber" }) {
  const { e, loja, agir } = useSistema();
  const h = hoje();
  const [situacao, setSituacao] = useState<"abertos" | "vencidos" | "pagos" | "todos">("abertos");
  const [periodo, setPeriodo] = useState(30);
  const [b, setB] = useState("");
  const [novo, setNovo] = useState(false);
  const lista = useMemo(() => e.lancamentos.filter((l) => {
    if (l.tipo !== tipo || (loja !== TODAS && l.lojaId !== loja)) return false;
    if (b && !contem(l.descricao, b) && !contem(l.categoria, b)) return false;
    if (situacao === "abertos") return !l.pagoEm && l.vencimento <= somaDias(h, periodo);
    if (situacao === "vencidos") return !l.pagoEm && l.vencimento < h;
    if (situacao === "pagos") return !!l.pagoEm && l.pagoEm >= somaDias(h, -periodo);
    return l.vencimento >= somaDias(h, -periodo) && l.vencimento <= somaDias(h, periodo);
  }), [e.lancamentos, tipo, loja, situacao, periodo, b, h]);
  const total = lista.reduce((s, l) => s + l.valor, 0);
  const vencido = pendentes(e, tipo, "2000-01-01", somaDias(h, -1), loja);
  const nome = tipo === "pagar" ? "pagar" : "receber";
  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Vencido" valor={brl(vencido)} tom={vencido > 0 ? "vermelho" : "verde"} detalhe={tipo === "receber" ? "Inclui parcelas do crediário" : undefined} />
        <Kpi rotulo="Vence hoje" valor={brl(pendentes(e, tipo, h, h, loja))} tom="laranja" />
        <Kpi rotulo="Próximos 7 dias" valor={brl(pendentes(e, tipo, somaDias(h, 1), somaDias(h, 7), loja))} />
        <Kpi rotulo="Próximos 30 dias" valor={brl(pendentes(e, tipo, somaDias(h, 1), somaDias(h, 30), loja))} tom="roxo" />
      </div>
      <Painel titulo={`Contas a ${nome}`} acao={<>
        <button className="btn" onClick={() => baixarCsv(`contas-a-${nome}.csv`, [["Vencimento", "Descrição", "Categoria", "Conta", "Valor", "Pago em"], ...lista.map((l) => [dataBR(l.vencimento), l.descricao, l.categoria, e.contas.find((c) => c.id === l.contaId)?.nome ?? "", l.valor, l.pagoEm ? dataBR(l.pagoEm) : ""])])}><Icone n="baixar" t={16} /> CSV</button>
        <button className="btn btn-primario" onClick={() => setNovo(true)}><Icone n="mais" t={16} /> Novo lançamento</button>
      </>}>
        <div className="filtros">
          <input className="input" placeholder="Buscar descrição ou categoria" value={b} onChange={(ev) => setB(ev.target.value)} />
          <select className="input" value={situacao} onChange={(ev) => setSituacao(ev.target.value as typeof situacao)}>
            <option value="abertos">Em aberto (até o período)</option><option value="vencidos">Somente vencidos</option><option value="pagos">{tipo === "pagar" ? "Pagos" : "Recebidos"} no período</option><option value="todos">Todos no período</option>
          </select>
          <select className="input" value={periodo} onChange={(ev) => setPeriodo(Number(ev.target.value))}>
            <option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option><option value={365}>12 meses</option>
          </select>
        </div>
        <Tabela linhas={lista} chave={(l) => l.id} ordemInicial={["venc", "asc"]} porPagina={15}
          colunas={[
            { id: "venc", titulo: "Vencimento", valor: (l) => l.vencimento, render: (l) => <>{dataBR(l.vencimento)}{!l.pagoEm && l.vencimento < h && <Selo tom="vermelho">vencido</Selo>}{!l.pagoEm && l.vencimento === h && <Selo tom="laranja">hoje</Selo>}</> },
            { id: "desc", titulo: "Descrição", valor: (l) => l.descricao, render: (l) => <><b>{l.descricao}</b><small className="bloco suave">{l.categoria} · {nomeLoja(e, l.lojaId)}</small></> },
            { id: "conta", titulo: "Conta", valor: (l) => l.contaId, render: (l) => e.contas.find((c) => c.id === l.contaId)?.nome },
            { id: "valor", titulo: "Valor", valor: (l) => l.valor, render: (l) => <b className={tipo === "pagar" ? "neg" : "pos"}>{brl(l.valor)}</b>, alinhar: "dir" },
            { id: "sit", titulo: "", render: (l) => l.pagoEm
              ? <span className="acoes-linha"><Selo tom="verde">{tipo === "pagar" ? "pago" : "recebido"} {dataBR(l.pagoEm).slice(0, 5)}</Selo><button className="btn btn-mini btn-fantasma" onClick={() => agir((r) => estornarLancamento(r, l.id), "Baixa desfeita.")}>Desfazer</button></span>
              : <button className="btn btn-mini" onClick={() => agir((r) => baixarLancamento(r, l.id), tipo === "pagar" ? "Pagamento registrado." : "Recebimento registrado.")}>{tipo === "pagar" ? "Pagar" : "Receber"}</button> },
          ]} />
        <p className="dir suave">Total listado: <b>{brl(total)}</b></p>
      </Painel>
      {novo && <NovoLancamento tipo={tipo} onFechar={() => setNovo(false)} />}
    </>
  );
}

function NovoLancamento({ tipo, onFechar }: { tipo: "pagar" | "receber"; onFechar: () => void }) {
  const { e, loja, agir } = useSistema();
  const [l, setL] = useState<Omit<Lancamento, "id">>({ tipo, descricao: "", categoria: tipo === "pagar" ? "Despesas gerais" : "Outros", valor: 0, vencimento: hoje(), contaId: "b1", lojaId: loja === TODAS ? "l1" : loja });
  const [parcelas, setParcelas] = useState(1);
  const [jaPago, setJaPago] = useState(false);
  const salvar = () => {
    if (!l.descricao.trim() || l.valor <= 0) return;
    agir((r) => novoLancamento(r, { ...l, pagoEm: jaPago ? hoje() : undefined }, parcelas), "Lançamento criado.");
    onFechar();
  };
  return (
    <Modal titulo={`Nova conta a ${tipo}`} onFechar={onFechar} largura={600}
      rodape={<><button className="btn" onClick={onFechar}>Cancelar</button><button className="btn btn-primario" disabled={!l.descricao.trim() || l.valor <= 0} onClick={salvar}>Salvar</button></>}>
      <div className="form-grade">
        <Campo rotulo="Descrição" largo><input className="input" value={l.descricao} onChange={(ev) => setL({ ...l, descricao: ev.target.value })} /></Campo>
        <Campo rotulo="Valor total (R$)"><CampoValor className="input" valor={l.valor} onChange={(v) => setL({ ...l, valor: v })} /></Campo>
        <Campo rotulo="Parcelas (mensais)"><input className="input" type="number" min={1} max={24} value={parcelas} onChange={(ev) => setParcelas(Math.max(1, Number(ev.target.value)))} /></Campo>
        <Campo rotulo="Primeiro vencimento"><input className="input" type="date" value={l.vencimento} onChange={(ev) => setL({ ...l, vencimento: ev.target.value })} /></Campo>
        <Campo rotulo="Categoria"><select className="input" value={l.categoria} onChange={(ev) => setL({ ...l, categoria: ev.target.value })}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></Campo>
        <Campo rotulo="Conta"><select className="input" value={l.contaId} onChange={(ev) => setL({ ...l, contaId: ev.target.value })}>{e.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo>
        <Campo rotulo="Loja"><select className="input" value={l.lojaId} onChange={(ev) => setL({ ...l, lojaId: ev.target.value })}>{e.lojas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
        <label className="check"><input type="checkbox" checked={jaPago} onChange={(ev) => setJaPago(ev.target.checked)} /> Primeira parcela já {tipo === "pagar" ? "paga" : "recebida"} hoje</label>
      </div>
    </Modal>
  );
}

function Fluxo() {
  const { e } = useSistema();
  const [dias, setDias] = useState(60);
  const f = useMemo(() => fluxoProjetado(e, dias), [e, dias]);
  const menor = f.reduce((m, x) => (x.saldo < m.saldo ? x : m), f[0]);
  const ent = f.reduce((s, x) => s + x.entradas, 0), sai = f.reduce((s, x) => s + x.saidas, 0);
  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Saldo hoje" valor={brl(saldoTotal(e))} tom="roxo" />
        <Kpi rotulo={`Entradas previstas (${dias} dias)`} valor={brl(ent)} tom="verde" />
        <Kpi rotulo={`Saídas previstas (${dias} dias)`} valor={brl(sai)} tom="laranja" />
        <Kpi rotulo="Menor saldo no período" valor={brl(menor.saldo)} detalhe={`em ${dataBR(menor.dia)}`} tom={menor.saldo < 0 ? "vermelho" : undefined} />
      </div>
      <Painel titulo="Saldo projetado" info="Considera contas a pagar e a receber em aberto, recebíveis de cartão e 85% das parcelas do crediário a vencer (histórico de recebimento). O que está vencido entra no primeiro dia."
        acao={<select className="input" value={dias} onChange={(ev) => setDias(Number(ev.target.value))}><option value={30}>30 dias</option><option value={60}>60 dias</option><option value={90}>90 dias</option></select>}>
        <Linhas rotulos={f.map((x) => dataBR(x.dia).slice(0, 5))} series={[{ nome: "Saldo projetado", cor: "var(--serie-1)", valores: f.map((x) => x.saldo) }]} formato={brl} altura={260} zero={false} />
      </Painel>
      <Painel titulo="Movimento previsto por dia">
        <Tabela linhas={f.filter((x) => x.entradas || x.saidas)} chave={(x) => x.dia} porPagina={10} compacta
          colunas={[
            { id: "d", titulo: "Dia", render: (x) => dataBR(x.dia) },
            { id: "e", titulo: "Entradas", render: (x) => <span className="pos">{brl(x.entradas)}</span>, alinhar: "dir" },
            { id: "s", titulo: "Saídas", render: (x) => <span className="neg">{brl(x.saidas)}</span>, alinhar: "dir" },
            { id: "sd", titulo: "Saldo", render: (x) => <b className={x.saldo < 0 ? "neg" : ""}>{brl(x.saldo)}</b>, alinhar: "dir" },
          ]} />
      </Painel>
    </>
  );
}

function Dre() {
  const { e, loja } = useSistema();
  const [ref, setRef] = useState(hoje().slice(0, 7));
  const d = dre(e, ref, loja);
  const ant = dre(e, somaMeses(ref + "-01", -1).slice(0, 7), loja);
  const meses = Array.from({ length: 5 }, (_, i) => somaMeses(hoje().slice(0, 8) + "01", -i).slice(0, 7));
  const linha = (rot: string, v: number, va: number, cls = "", neg = false) => (
    <tr className={cls}><td>{rot}</td><td className="dir">{neg && v ? "−" : ""}{brl(v)}</td><td className="dir suave">{d.liquida ? pct(v / d.liquida, 1) : "—"}</td><td className="dir suave">{neg && va ? "−" : ""}{brl(va)}</td></tr>
  );
  return (
    <Painel titulo={`DRE gerencial · ${nomeLoja(e, loja)}`} info="Regime de competência simplificado: vendas pela data, custo pelo custo de cadastro, impostos estimados em 6,8% (Simples Nacional) e despesas pelo vencimento."
      acao={<select className="input" value={ref} onChange={(ev) => setRef(ev.target.value)}>{meses.map((m) => <option key={m} value={m}>{MESES_LONGOS[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</option>)}</select>}>
      <table className="tabela dre">
        <thead><tr><th>Conta</th><th className="dir">{MESES_LONGOS[Number(ref.slice(5)) - 1]}</th><th className="dir">% receita líq.</th><th className="dir">Mês anterior</th></tr></thead>
        <tbody>
          {linha("Receita bruta de vendas", d.bruta, ant.bruta, "forte")}
          {linha("(−) Descontos concedidos", d.descontos, ant.descontos, "", true)}
          {linha("(−) Devoluções e trocas", d.devol, ant.devol, "", true)}
          {linha("(−) Impostos sobre vendas", d.impostos, ant.impostos, "", true)}
          {linha("Receita líquida", d.liquida, ant.liquida, "forte")}
          {linha("(−) Custo das mercadorias vendidas", d.cmv, ant.cmv, "", true)}
          {linha("Lucro bruto", d.lucroBruto, ant.lucroBruto, "forte")}
          {d.porCat.map(([c, v]) => linha(`(−) ${c}`, v, ant.porCat.find((x) => x[0] === c)?.[1] ?? 0, "recuo", true))}
          {linha("Resultado operacional", d.resultado, ant.resultado, "total")}
        </tbody>
      </table>
    </Painel>
  );
}

function Contas() {
  const { e } = useSistema();
  const [conta, setConta] = useState(e.contas[1].id);
  const mov = e.lancamentos.filter((l) => l.contaId === conta && l.pagoEm && l.pagoEm >= somaDias(hoje(), -30)).sort((a, b) => b.pagoEm!.localeCompare(a.pagoEm!));
  return (
    <div className="duas-colunas col-estreita">
      <Painel titulo="Contas">
        <ul className="lista-contas grande">
          {e.contas.map((c) => (
            <li key={c.id}><button className={`linha-botao ${conta === c.id ? "sel" : ""}`} onClick={() => setConta(c.id)}><span>{c.nome}<small className="bloco suave">{c.tipo}</small></span><b>{brl(saldoConta(e, c.id))}</b></button></li>
          ))}
          <li className="total"><span>Saldo consolidado</span><b>{brl(saldoTotal(e))}</b></li>
        </ul>
      </Painel>
      <Painel titulo={`Extrato dos últimos 30 dias · ${e.contas.find((c) => c.id === conta)?.nome}`}>
        <Tabela linhas={mov} chave={(l) => l.id} porPagina={14} compacta
          colunas={[
            { id: "d", titulo: "Data", render: (l) => dataBR(l.pagoEm!) },
            { id: "h", titulo: "Histórico", render: (l) => l.descricao },
            { id: "v", titulo: "Valor", render: (l) => <b className={l.tipo === "pagar" ? "neg" : "pos"}>{l.tipo === "pagar" ? "−" : "+"}{brl(l.valor)}</b>, alinhar: "dir" },
          ]} />
      </Painel>
    </div>
  );
}
