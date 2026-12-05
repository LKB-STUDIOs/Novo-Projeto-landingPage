import { useMemo, useState } from "react";
import { ir, useRota, useSistema } from "../lib/store";
import { Abas, Barras, BarrasH, Icone, Kpi, Painel, Selo, Tabela } from "../ui";
import { curvaABC, custoVendas, faturamentoMensal, lojasAlvo, nomeLoja, nomeVendedor, pecas, somaVendas, vendasPeriodo } from "../lib/consultas";
import { baixarCsv, brl, compacto, hoje, MESES, num, pct, somaDias } from "../lib/util";

type Aba = "vendas" | "comparativo" | "vendedores" | "abc";
const FORMA_ROT: Record<string, string> = { dinheiro: "Dinheiro", pix: "Pix", debito: "Débito", credito: "Crédito", crediario: "Crediário", vale: "Vale-troca", link: "Link de pagamento" };

export default function Relatorios() {
  const rota = useRota();
  const aba = (["vendas", "comparativo", "vendedores", "abc"].includes(rota[1]) ? rota[1] : "vendas") as Aba;
  return (
    <>
      <Abas abas={[["vendas", "Vendas"], ["comparativo", "Ano x ano"], ["vendedores", "Vendedores"], ["abc", "Curva ABC"]]} ativa={aba} onChange={(a) => ir(`relatorios/${a}`)} />
      {aba === "vendas" && <Vendas />}
      {aba === "comparativo" && <Comparativo />}
      {aba === "vendedores" && <Vendedores />}
      {aba === "abc" && <Abc />}
    </>
  );
}

function usePeriodo() {
  const [dias, setDias] = useState(30);
  const seletor = (
    <select className="input" value={dias} onChange={(ev) => setDias(Number(ev.target.value))} aria-label="Período">
      <option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option>
    </select>
  );
  return { dias, seletor, de: somaDias(hoje(), -(dias - 1)), ate: hoje() };
}

function Vendas() {
  const { e, loja } = useSistema();
  const { dias, seletor, de, ate } = usePeriodo();
  const vs = useMemo(() => vendasPeriodo(e, de, ate, loja), [e, de, ate, loja]);
  const ant = useMemo(() => vendasPeriodo(e, somaDias(de, -dias), somaDias(de, -1), loja), [e, de, dias, loja]);
  const fat = somaVendas(vs), fatAnt = somaVendas(ant);
  const custo = custoVendas(e, vs);
  const diasLista = Array.from({ length: dias }, (_, i) => somaDias(de, i));
  const lojas = lojasAlvo(e, loja);
  const porCat = new Map<string, number>();
  const porForma = new Map<string, number>();
  for (const v of vs) {
    for (const i of v.itens) { const c = e.produtos.find((p) => i.sku.startsWith(p.id + "|"))?.categoria ?? "Outros"; porCat.set(c, (porCat.get(c) ?? 0) + (i.preco - i.desconto) * i.qtd); }
    for (const p of v.pagamentos) porForma.set(p.forma, (porForma.get(p.forma) ?? 0) + p.valor);
  }
  const variacao = fatAnt ? fat / fatAnt - 1 : 0;
  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Faturamento" valor={compacto(fat)} detalhe={<>{variacao >= 0 ? "▲" : "▼"} {pct(Math.abs(variacao))} vs período anterior</>} tom={variacao >= 0 ? "verde" : "vermelho"} />
        <Kpi rotulo="Vendas" valor={num(vs.length)} detalhe={`${num(pecas(vs))} peças`} />
        <Kpi rotulo="Ticket médio" valor={brl(fat / Math.max(1, vs.length))} />
        <Kpi rotulo="Margem bruta" valor={pct(fat ? 1 - custo / fat : 0)} detalhe={`Lucro bruto ${compacto(fat - custo)}`} tom="roxo" />
      </div>
      <Painel titulo={`Vendas por dia · ${nomeLoja(e, loja)}`} acao={<>
        {seletor}
        <button className="btn" onClick={() => baixarCsv("vendas.csv", [["Número", "Data", "Loja", "Vendedor", "Canal", "Total", "Pagamento"], ...vs.map((v) => [v.numero, v.data.replace("T", " "), nomeLoja(e, v.lojaId), nomeVendedor(e, v.vendedorId), v.canal, v.total, v.pagamentos.map((p) => FORMA_ROT[p.forma]).join(" + ")])])}><Icone n="baixar" t={16} /> CSV</button>
      </>}>
        <Barras rotulos={diasLista.map((d) => d.slice(8) + "/" + d.slice(5, 7))} formato={brl}
          series={lojas.map((l) => ({ nome: nomeLoja(e, l), cor: e.lojas.find((x) => x.id === l)!.cor, valores: diasLista.map((d) => somaVendas(vs.filter((v) => v.lojaId === l && v.data.startsWith(d)))) }))} />
      </Painel>
      <div className="duas-colunas">
        <Painel titulo="Por categoria"><BarrasH itens={[...porCat.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ rotulo: c, valor: v, extra: pct(v / Math.max(1, fat), 0) }))} formato={compacto} /></Painel>
        <Painel titulo="Por forma de pagamento"><BarrasH itens={[...porForma.entries()].sort((a, b) => b[1] - a[1]).map(([f, v]) => ({ rotulo: FORMA_ROT[f] ?? f, valor: v, extra: pct(v / Math.max(1, fat), 0) }))} formato={compacto} cor="var(--serie-7)" /></Painel>
      </div>
    </>
  );
}

function Comparativo() {
  const { e, loja } = useSistema();
  const ano = Number(hoje().slice(0, 4));
  const meses = Array.from({ length: 12 }, (_, i) => i);
  const ym = (a: number, m: number) => `${a}-${String(m + 1).padStart(2, "0")}`;
  const mesAtual = Number(hoje().slice(5, 7)) - 1;
  const atual = meses.map((m) => (m <= mesAtual ? faturamentoMensal(e, ym(ano, m), loja) : 0));
  const anterior = meses.map((m) => faturamentoMensal(e, ym(ano - 1, m), loja));
  const acumA = atual.slice(0, mesAtual).reduce((a, b) => a + b, 0);
  const acumB = anterior.slice(0, mesAtual).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="kpis">
        <Kpi rotulo={`${ano} até o mês passado`} valor={compacto(acumA)} tom="roxo" />
        <Kpi rotulo={`${ano - 1} no mesmo período`} valor={compacto(acumB)} />
        <Kpi rotulo="Crescimento" valor={pct(acumB ? acumA / acumB - 1 : 0)} tom={acumA >= acumB ? "verde" : "vermelho"} />
        <Kpi rotulo={`${MESES[mesAtual]} parcial`} valor={compacto(atual[mesAtual])} detalhe={`${MESES[mesAtual]}/${ano - 1}: ${compacto(anterior[mesAtual])}`} />
      </div>
      <Painel titulo={`Comparativo de vendas ${ano - 1} x ${ano} · ${nomeLoja(e, loja)}`}>
        <Barras rotulos={MESES} formato={brl} altura={260}
          series={[{ nome: String(ano - 1), cor: "var(--serie-neutra)", valores: anterior }, { nome: String(ano), cor: "var(--serie-1)", valores: atual }]} />
      </Painel>
      <Painel titulo="Tabela">
        <Tabela linhas={meses} chave={(m) => String(m)} porPagina={12} compacta
          colunas={[
            { id: "m", titulo: "Mês", render: (m) => MESES[m] },
            { id: "a", titulo: String(ano - 1), render: (m) => brl(anterior[m]), alinhar: "dir" },
            { id: "b", titulo: String(ano), render: (m) => (atual[m] ? brl(atual[m]) : "—"), alinhar: "dir" },
            { id: "v", titulo: "Variação", render: (m) => (m === mesAtual ? <span className="suave">mês em andamento</span> : atual[m] && anterior[m] ? <span className={atual[m] >= anterior[m] ? "pos" : "neg"}>{pct(atual[m] / anterior[m] - 1)}</span> : "—"), alinhar: "dir" },
          ]} />
      </Painel>
    </>
  );
}

function Vendedores() {
  const { e, loja } = useSistema();
  const { seletor, de, ate } = usePeriodo();
  const vs = vendasPeriodo(e, de, ate, loja).filter((v) => v.canal === "loja");
  const linhas = e.vendedores.filter((v) => v.id !== "v9" && (loja === "todas" || v.lojaId === loja)).map((vd) => {
    const minhas = vs.filter((v) => v.vendedorId === vd.id);
    const total = somaVendas(minhas);
    return { vd, total, n: minhas.length, pecas: pecas(minhas), ticket: total / Math.max(1, minhas.length), comissao: total * vd.comissao };
  }).sort((a, b) => b.total - a.total);
  return (
    <div className="duas-colunas">
      <Painel titulo="Ranking de vendedores" acao={seletor}>
        <BarrasH itens={linhas.map((l) => ({ rotulo: l.vd.nome, valor: l.total, extra: nomeLoja(e, l.vd.lojaId).replace("Loja ", ""), cor: e.lojas.find((x) => x.id === l.vd.lojaId)?.cor }))} formato={compacto} />
      </Painel>
      <Painel titulo="Desempenho e comissão">
        <Tabela linhas={linhas} chave={(l) => l.vd.id} compacta ordemInicial={["t", "desc"]}
          colunas={[
            { id: "n", titulo: "Vendedor", valor: (l) => l.vd.nome },
            { id: "t", titulo: "Vendido", valor: (l) => l.total, render: (l) => brl(l.total), alinhar: "dir" },
            { id: "a", titulo: "Atend.", valor: (l) => l.n, alinhar: "dir" },
            { id: "pa", titulo: "Peças/at.", valor: (l) => l.pecas / Math.max(1, l.n), render: (l) => num(l.pecas / Math.max(1, l.n), 2), alinhar: "dir" },
            { id: "tk", titulo: "Ticket", valor: (l) => l.ticket, render: (l) => brl(l.ticket), alinhar: "dir" },
            { id: "c", titulo: "Comissão (3%)", valor: (l) => l.comissao, render: (l) => brl(l.comissao), alinhar: "dir" },
          ]} />
      </Painel>
    </div>
  );
}

function Abc() {
  const { e, loja } = useSistema();
  const { seletor, de, ate } = usePeriodo();
  const linhas = useMemo(() => curvaABC(e, vendasPeriodo(e, de, ate, loja)), [e, de, ate, loja]);
  const cont = (c: string) => linhas.filter((l) => l.classe === c);
  return (
    <>
      <div className="kpis">
        {(["A", "B", "C"] as const).map((c) => (
          <Kpi key={c} rotulo={`Classe ${c}`} valor={`${cont(c).length} produtos`} detalhe={`${pct(cont(c).reduce((s, l) => s + l.part, 0), 0)} do faturamento`} tom={c === "A" ? "verde" : undefined} />
        ))}
        <Kpi rotulo="Sem venda no período" valor={linhas.filter((l) => !l.qtd).length} tom="laranja" />
      </div>
      <Painel titulo="Curva ABC de produtos" info="A: produtos que somam 80% do faturamento. B: os próximos 15%. C: o restante." acao={seletor}>
        <Tabela linhas={linhas} chave={(l) => l.produto.id} porPagina={15}
          colunas={[
            { id: "c", titulo: "Classe", valor: (l) => l.classe, render: (l) => <Selo tom={l.classe === "A" ? "verde" : l.classe === "B" ? "azul" : "cinza"}>{l.classe}</Selo> },
            { id: "n", titulo: "Produto", valor: (l) => l.produto.nome },
            { id: "q", titulo: "Peças", valor: (l) => l.qtd, alinhar: "dir" },
            { id: "v", titulo: "Faturamento", valor: (l) => l.valor, render: (l) => brl(l.valor), alinhar: "dir" },
            { id: "p", titulo: "Participação", valor: (l) => l.part, render: (l) => pct(l.part), alinhar: "dir" },
            { id: "a", titulo: "Acumulado", valor: (l) => l.acum, render: (l) => pct(l.acum), alinhar: "dir" },
          ]} />
      </Painel>
    </>
  );
}

