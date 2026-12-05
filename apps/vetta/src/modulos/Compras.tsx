import { useMemo, useState } from "react";
import { ir, useRota, useSistema } from "../lib/store";
import { Abas, Icone, Kpi, Modal, Painel, Selo, Tabela } from "../ui";
import type { Estado, Produto } from "../lib/tipos";
import { descSku, nomeLoja, skusDe, sugestaoCompra, TODAS, vendasPeriodo } from "../lib/consultas";
import { cancelarCompra, criarPedidoCompra, receberCompra } from "../lib/acoes";
import { brl, dataBR, hoje, num, somaDias } from "../lib/util";

type Aba = "sugestao" | "pedidos" | "fornecedores";

const MARCA_FORN: Record<string, string> = { Avanti: "fo1", Raio: "fo1", "Bella Pé": "fo2", Índigo: "fo3", "Linho & Co": "fo3", Solare: "fo4", Pimpo: "fo4", Mestre: "fo5", Trilha: "fo5" };
export const fornecedorDe = (p: Produto) => MARCA_FORN[p.marca] ?? "fo1";

/** distribui a quantidade pela grade conforme o que mais vendeu nos últimos 90 dias */
function distribuir(e: Estado, p: Produto, qtd: number, loja: string) {
  const skus = skusDe(p);
  const peso = new Map(skus.map((s) => [s, 0.2]));
  for (const v of vendasPeriodo(e, somaDias(hoje(), -90), hoje(), loja)) for (const i of v.itens) if (peso.has(i.sku)) peso.set(i.sku, peso.get(i.sku)! + i.qtd);
  const soma = [...peso.values()].reduce((a, b) => a + b, 0);
  const brutos = skus.map((s) => ({ s, q: (peso.get(s)! / soma) * qtd }));
  const out = brutos.map((x) => ({ sku: x.s, qtd: Math.floor(x.q) }));
  let resto = qtd - out.reduce((a, b) => a + b.qtd, 0);
  for (const x of [...brutos].sort((a, b) => (b.q % 1) - (a.q % 1))) { if (resto <= 0) break; out.find((o) => o.sku === x.s)!.qtd++; resto--; }
  return out.filter((x) => x.qtd > 0);
}

export default function Compras() {
  const rota = useRota();
  const aba = (["sugestao", "pedidos", "fornecedores"].includes(rota[1]) ? rota[1] : "sugestao") as Aba;
  return (
    <>
      <Abas abas={[["sugestao", "Sugestão de compra"], ["pedidos", "Pedidos de compra"], ["fornecedores", "Fornecedores"]]} ativa={aba} onChange={(a) => ir(`compras/${a}`)} />
      {aba === "sugestao" && <Sugestao />}
      {aba === "pedidos" && <Pedidos />}
      {aba === "fornecedores" && <Fornecedores />}
    </>
  );
}

function Sugestao() {
  const { e, loja, agir } = useSistema();
  const lojaDest = loja === TODAS ? "l1" : loja;
  const base = useMemo(() => sugestaoCompra(e, loja), [e, loja]);
  const [ajuste, setAjuste] = useState<Record<string, number>>({});
  const [sel, setSel] = useState<Set<string>>(() => new Set(base.filter((x) => x.sugerido > 0).map((x) => x.produto.id)));
  const [soNecessarios, setSoNec] = useState(true);
  const linhas = base.filter((x) => !soNecessarios || x.sugerido > 0 || x.estoque < x.min);
  const qtdDe = (id: string, sug: number) => ajuste[id] ?? sug;
  const escolhidos = base.filter((x) => sel.has(x.produto.id) && qtdDe(x.produto.id, x.sugerido) > 0);
  const totalCusto = escolhidos.reduce((s, x) => s + qtdDe(x.produto.id, x.sugerido) * x.produto.custo, 0);

  const gerar = () => {
    const porForn = new Map<string, typeof escolhidos>();
    for (const x of escolhidos) { const f = fornecedorDe(x.produto); porForn.set(f, [...(porForn.get(f) ?? []), x]); }
    const n = agir((r) => {
      let c = 0;
      for (const [f, lista] of porForn) {
        const itens = lista.flatMap((x) => distribuir(r, x.produto, qtdDe(x.produto.id, x.sugerido), loja).map((i) => ({ ...i, custo: x.produto.custo })));
        criarPedidoCompra(r, f, lojaDest, itens);
        c++;
      }
      return c;
    }, (c) => `${c} pedido(s) de compra criados para ${nomeLoja(e, lojaDest)}.`);
    if (n) ir("compras/pedidos");
  };

  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Produtos para repor" valor={num(base.filter((x) => x.sugerido > 0).length)} tom="laranja" />
        <Kpi rotulo="Classe A com cobertura < 20 dias" valor={num(base.filter((x) => x.classe === "A" && x.cobertura < 20).length)} />
        <Kpi rotulo="Selecionado para comprar" valor={brl(totalCusto)} detalhe={`${num(escolhidos.reduce((s, x) => s + qtdDe(x.produto.id, x.sugerido), 0))} peças`} tom="roxo" />
        <Kpi rotulo="Destino" valor={nomeLoja(e, lojaDest)} detalhe={loja === TODAS ? "Rede toda: entrega no centro de distribuição" : "Loja selecionada"} />
      </div>
      <Painel titulo="Sugestão de compra" info="Curva ABC dos últimos 90 dias, giro dos últimos 30 dias, cobertura em dias e estoque mínimo e máximo. A quantidade é distribuída pela grade conforme o que mais vende."
        acao={<>
          <label className="check"><input type="checkbox" checked={soNecessarios} onChange={(ev) => setSoNec(ev.target.checked)} /> Só o que precisa repor</label>
          <button className="btn btn-primario" disabled={!escolhidos.length} onClick={gerar}><Icone n="compras" t={16} /> Gerar pedidos</button>
        </>}>
        <Tabela linhas={linhas} chave={(x) => x.produto.id} porPagina={15} ordemInicial={["sug", "desc"]}
          colunas={[
            { id: "sel", titulo: "", largura: 30, render: (x) => <input type="checkbox" aria-label="Selecionar" checked={sel.has(x.produto.id)} onChange={() => { const n = new Set(sel); if (n.has(x.produto.id)) n.delete(x.produto.id); else n.add(x.produto.id); setSel(n); }} /> },
            { id: "nome", titulo: "Produto", valor: (x) => x.produto.nome, render: (x) => <><b>{x.produto.nome}</b><small className="bloco suave">{x.produto.marca}</small></> },
            { id: "abc", titulo: "Curva", valor: (x) => x.classe, render: (x) => <Selo tom={x.classe === "A" ? "verde" : x.classe === "B" ? "azul" : "cinza"}>{x.classe}</Selo>, alinhar: "centro" },
            { id: "giro", titulo: "Venda/dia", valor: (x) => x.vendaDia, render: (x) => num(x.vendaDia, 2), alinhar: "dir" },
            { id: "est", titulo: "Estoque", valor: (x) => x.estoque, alinhar: "dir", render: (x) => <>{x.estoque}{x.estoque < x.min && <Selo tom="amarelo">abaixo</Selo>}</> },
            { id: "minmax", titulo: "Mín / máx", render: (x) => `${x.min} / ${x.max}`, alinhar: "dir" },
            { id: "cob", titulo: "Cobertura", valor: (x) => (x.cobertura === Infinity ? 9999 : x.cobertura), render: (x) => (x.cobertura === Infinity ? "sem giro" : `${num(x.cobertura)} dias`), alinhar: "dir" },
            { id: "sug", titulo: "Comprar", valor: (x) => qtdDe(x.produto.id, x.sugerido), alinhar: "dir", render: (x) => (
              <input className="input-grade" type="number" min={0} value={qtdDe(x.produto.id, x.sugerido)} onChange={(ev) => setAjuste({ ...ajuste, [x.produto.id]: Math.max(0, Number(ev.target.value)) })} aria-label="Quantidade a comprar" />
            ) },
            { id: "custo", titulo: "Custo", valor: (x) => qtdDe(x.produto.id, x.sugerido) * x.produto.custo, render: (x) => brl(qtdDe(x.produto.id, x.sugerido) * x.produto.custo), alinhar: "dir" },
          ]} />
      </Painel>
    </>
  );
}

function Pedidos() {
  const { e, agir } = useSistema();
  const [aberto, setAberto] = useState<string | null>(null);
  const ped = e.compras.find((x) => x.id === aberto);
  const forn = (id: string) => e.fornecedores.find((f) => f.id === id)?.nome ?? "—";
  const total = (p: (typeof e.compras)[number]) => p.itens.reduce((s, i) => s + i.qtd * i.custo, 0);
  return (
    <Painel titulo="Pedidos de compra">
      <Tabela linhas={[...e.compras].reverse()} chave={(p) => p.id} onLinha={(p) => setAberto(p.id)}
        colunas={[
          { id: "n", titulo: "Nº", valor: (p) => p.numero },
          { id: "f", titulo: "Fornecedor", valor: (p) => forn(p.fornecedorId) },
          { id: "l", titulo: "Entrega em", render: (p) => nomeLoja(e, p.lojaId) },
          { id: "d", titulo: "Emitido", valor: (p) => p.criadoEm, render: (p) => dataBR(p.criadoEm) },
          { id: "pr", titulo: "Previsão", valor: (p) => p.previsao, render: (p) => <>{dataBR(p.previsao)}{p.status === "aberto" && p.previsao < hoje() && <Selo tom="vermelho">atrasado</Selo>}</> },
          { id: "pc", titulo: "Peças", render: (p) => p.itens.reduce((s, i) => s + i.qtd, 0), alinhar: "dir" },
          { id: "t", titulo: "Total", valor: total, render: (p) => brl(total(p)), alinhar: "dir" },
          { id: "s", titulo: "Situação", render: (p) => <Selo tom={p.status === "aberto" ? "amarelo" : p.status === "recebido" ? "verde" : "cinza"}>{p.status}</Selo> },
        ]} />
      {ped && (
        <Modal titulo={`Pedido de compra nº ${ped.numero}`} onFechar={() => setAberto(null)} largura={720}
          rodape={ped.status === "aberto" ? <>
            <button className="btn" onClick={() => { agir((r) => cancelarCompra(r, ped.id), "Pedido cancelado."); setAberto(null); }}>Cancelar pedido</button>
            <button className="btn btn-primario" onClick={() => { agir((r) => receberCompra(r, ped.id), "Mercadoria recebida: estoque e contas a pagar atualizados."); setAberto(null); }}>Receber mercadoria</button>
          </> : undefined}>
          <p>{forn(ped.fornecedorId)} · entrega em {nomeLoja(e, ped.lojaId)} · pagamento em {ped.parcelas}× (30/60/90)</p>
          <Tabela linhas={ped.itens} chave={(i) => i.sku} porPagina={10} compacta
            colunas={[
              { id: "i", titulo: "Item", render: (i) => descSku(e, i.sku) },
              { id: "q", titulo: "Qtd", render: (i) => i.qtd, alinhar: "dir" },
              { id: "c", titulo: "Custo", render: (i) => brl(i.custo), alinhar: "dir" },
              { id: "t", titulo: "Total", render: (i) => brl(i.custo * i.qtd), alinhar: "dir" },
            ]} />
          <p className="dir"><b>Total do pedido: {brl(total(ped))}</b></p>
        </Modal>
      )}
    </Painel>
  );
}

function Fornecedores() {
  const { e } = useSistema();
  return (
    <Painel titulo="Fornecedores">
      <Tabela linhas={e.fornecedores} chave={(f) => f.id}
        colunas={[
          { id: "n", titulo: "Razão social", valor: (f) => f.nome },
          { id: "c", titulo: "CNPJ", valor: (f) => f.cnpj },
          { id: "ci", titulo: "Cidade", valor: (f) => f.cidade },
          { id: "p", titulo: "Prazo de entrega", valor: (f) => f.prazo, render: (f) => `${f.prazo} dias`, alinhar: "dir" },
          { id: "m", titulo: "Marcas", render: (f) => Object.entries(MARCA_FORN).filter(([, id]) => id === f.id).map(([m]) => m).join(", ") },
          { id: "a", titulo: "Pedidos abertos", render: (f) => e.compras.filter((c) => c.fornecedorId === f.id && c.status === "aberto").length, alinhar: "dir" },
        ]} />
    </Painel>
  );
}
