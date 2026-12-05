import { useState } from "react";
import { useSistema } from "../lib/store";
import { Abas, Campo, CampoValor, Icone, Kpi, Modal, Painel, Selo, Tabela } from "../ui";
import type { PedidoDigital, StatusPedidoDigital } from "../lib/tipos";
import { descSku, estoqueProduto, somaVendas, vendasPeriodo } from "../lib/consultas";
import { avancarDigital, cancelarDigital, criarLink, faturarDigital, marcarLinkPago, simularPedidoDigital } from "../lib/acoes";
import { brl, dataBR, hoje, horaBR, somaDias } from "../lib/util";

const COLUNAS: [StatusPedidoDigital, string][] = [["novo", "Novos"], ["faturado", "Faturados"], ["expedido", "Expedidos"], ["entregue", "Entregues"]];

export default function Digitais() {
  const [aba, setAba] = useState<"pedidos" | "catalogo" | "links">("pedidos");
  return (
    <>
      <Abas abas={[["pedidos", "Pedidos online"], ["catalogo", "Catálogo publicado"], ["links", "Link de pagamento e Pix"]]} ativa={aba} onChange={setAba} />
      {aba === "pedidos" && <Pedidos />}
      {aba === "catalogo" && <Catalogo />}
      {aba === "links" && <Links />}
    </>
  );
}

function Pedidos() {
  const { e, agir } = useSistema();
  const [aberto, setAberto] = useState<PedidoDigital | null>(null);
  const h = hoje();
  const v30 = vendasPeriodo(e, somaDias(h, -29), h, "l1").filter((v) => v.canal !== "loja");
  const porCanal = (c: string) => somaVendas(v30.filter((v) => v.canal === c));
  const recentes = e.digitais.filter((d) => d.status !== "entregue" || d.criadoEm >= somaDias(h, -6)).filter((d) => d.status !== "cancelado");
  const acao = (p: PedidoDigital) => {
    if (p.status === "novo") return <button className="btn btn-mini btn-primario" onClick={() => agir((r) => faturarDigital(r, p.id), `Pedido ${p.numero} faturado: NF-e emitida e estoque baixado.`)}>Faturar</button>;
    if (p.status === "faturado") return <button className="btn btn-mini" onClick={() => agir((r) => avancarDigital(r, p.id), `Pedido ${p.numero} expedido.`)}>Expedir</button>;
    if (p.status === "expedido") return <button className="btn btn-mini" onClick={() => agir((r) => avancarDigital(r, p.id), `Pedido ${p.numero} entregue.`)}>Confirmar entrega</button>;
    return null;
  };
  return (
    <>
      <div className="kpis">
        <Kpi rotulo="Loja virtual (30 dias)" valor={brl(porCanal("site"))} tom="roxo" />
        <Kpi rotulo="Marketplaces (30 dias)" valor={brl(porCanal("marketplace"))} />
        <Kpi rotulo="Catálogo WhatsApp/Instagram" valor={brl(porCanal("social"))} />
        <Kpi rotulo="Aguardando faturamento" valor={e.digitais.filter((d) => d.status === "novo").length} tom="laranja" />
      </div>
      <Painel titulo="Pedidos online" info="Todos os canais caem aqui. Faturar emite a NF-e e baixa o estoque da Loja Centro, que funciona como centro de distribuição."
        acao={<button className="btn" onClick={() => agir((r) => simularPedidoDigital(r), (p) => `Novo pedido ${p.numero} recebido de ${p.origem}.`)}><Icone n="mais" t={16} /> Simular pedido chegando</button>}>
        <div className="kanban">
          {COLUNAS.map(([st, rot]) => {
            const lista = recentes.filter((d) => d.status === st).reverse();
            return (
              <div className="kanban-col" key={st}>
                <h4>{rot} <span>{lista.length}</span></h4>
                {lista.slice(0, 12).map((p) => (
                  <div className="kcard" key={p.id}>
                    <button className="kcard-topo" onClick={() => setAberto(p)}>
                      <b>{p.numero}</b>
                      <Selo tom={p.canal === "site" ? "roxo" : p.canal === "social" ? "verde" : "azul"}>{p.origem.replace("Marketplace ", "")}</Selo>
                    </button>
                    <span>{p.cliente} · {p.cidade}</span>
                    <small>{p.itens.map((i) => descSku(e, i.sku)).join(", ")}</small>
                    <div className="kcard-rodape"><b>{brl(p.total)}</b>{acao(p)}</div>
                  </div>
                ))}
                {lista.length > 12 && <small className="suave">+{lista.length - 12} pedidos</small>}
              </div>
            );
          })}
        </div>
      </Painel>
      {aberto && (
        <Modal titulo={`Pedido ${aberto.numero}`} onFechar={() => setAberto(null)} largura={520}
          rodape={aberto.status === "novo" ? <button className="btn btn-fantasma" onClick={() => { agir((r) => cancelarDigital(r, aberto.id), "Pedido cancelado."); setAberto(null); }}>Cancelar pedido</button> : undefined}>
          <dl className="dl-grade">
            <div><dt>Canal</dt><dd>{aberto.origem}</dd></div>
            <div><dt>Recebido</dt><dd>{dataBR(aberto.criadoEm)} {horaBR(aberto.criadoEm)}</dd></div>
            <div><dt>Cliente</dt><dd>{aberto.cliente}</dd></div>
            <div><dt>Entrega</dt><dd>{aberto.cidade}</dd></div>
            <div><dt>Frete</dt><dd>{brl(aberto.frete)}</dd></div>
            <div><dt>Rastreio</dt><dd>{e.digitais.find((d) => d.id === aberto.id)?.rastreio ?? "—"}</dd></div>
          </dl>
          <ul className="lista-simples">{aberto.itens.map((i) => <li key={i.sku}><span>{i.qtd}× {descSku(e, i.sku)}</span><b>{brl(i.preco)}</b></li>)}</ul>
        </Modal>
      )}
    </>
  );
}

function Catalogo() {
  const { e, agir } = useSistema();
  return (
    <Painel titulo="Produtos publicados nos canais online" info="Preço e estoque são os do sistema: mudou aqui, muda na loja virtual, nos marketplaces e no catálogo.">
      <Tabela linhas={e.produtos.filter((p) => p.ativo)} chave={(p) => p.id} porPagina={15}
        colunas={[
          { id: "n", titulo: "Produto", valor: (p) => p.nome, render: (p) => <><b>{p.nome}</b><small className="bloco suave">{p.ref}</small></> },
          { id: "p", titulo: "Preço", valor: (p) => p.preco, render: (p) => brl(p.preco), alinhar: "dir" },
          { id: "e", titulo: "Estoque (CD)", valor: (p) => estoqueProduto(e, p, "l1"), alinhar: "dir" },
          { id: "s", titulo: "Online", render: (p) => (
            <label className="interruptor"><input type="checkbox" checked={p.publicado} onChange={() => agir((r) => { const x = r.produtos.find((y) => y.id === p.id)!; x.publicado = !x.publicado; }, p.publicado ? "Produto retirado dos canais online." : "Produto publicado.")} /><span />{p.publicado ? "Publicado" : "Fora do ar"}</label>
          ) },
        ]} />
    </Painel>
  );
}

function Links() {
  const { e, agir, avisar } = useSistema();
  const [desc, setDesc] = useState("");
  const [valor, setValor] = useState(0);
  const [tipo, setTipo] = useState<"link" | "pix">("pix");
  const criar = () => {
    const l = agir((r) => criarLink(r, desc || "Venda avulsa", valor, tipo), "Cobrança criada.");
    if (l) { setDesc(""); setValor(0); }
  };
  return (
    <div className="duas-colunas col-estreita">
      <Painel titulo="Nova cobrança">
        <div className="form-grade uma">
          <div className="formas">
            <button className={tipo === "pix" ? "ativa" : ""} onClick={() => setTipo("pix")}>Pix (QR Code)</button>
            <button className={tipo === "link" ? "ativa" : ""} onClick={() => setTipo("link")}>Link de cartão</button>
          </div>
          <Campo rotulo="Descrição"><input className="input" value={desc} onChange={(ev) => setDesc(ev.target.value)} placeholder="Ex.: Sandália para Joana" /></Campo>
          <Campo rotulo="Valor (R$)"><CampoValor className="input" valor={valor} onChange={setValor} /></Campo>
          <button className="btn btn-primario" disabled={valor <= 0} onClick={criar}>Gerar cobrança</button>
          <p className="suave">Na demonstração o pagamento é simulado: use “Marcar como pago” para ver o valor cair no financeiro.</p>
        </div>
      </Painel>
      <Painel titulo="Cobranças">
        <Tabela linhas={[...e.links].reverse()} chave={(l) => l.id} vazio="Nenhuma cobrança criada."
          colunas={[
            { id: "t", titulo: "Tipo", render: (l) => <Selo tom={l.tipo === "pix" ? "verde" : "roxo"}>{l.tipo === "pix" ? "Pix" : "Link"}</Selo> },
            { id: "d", titulo: "Descrição", render: (l) => <>{l.descricao}<small className="bloco suave">{dataBR(l.criadoEm)} {horaBR(l.criadoEm)}</small></> },
            { id: "c", titulo: "Código", render: (l) => <button className="link" onClick={() => navigator.clipboard?.writeText(`pague.vetta.app/${l.codigo}`).then(() => avisar("Link copiado (ilustrativo)."))}><code>pague.vetta.app/{l.codigo}</code></button> },
            { id: "v", titulo: "Valor", render: (l) => brl(l.valor), alinhar: "dir" },
            { id: "s", titulo: "", render: (l) => (l.pagoEm ? <Selo tom="verde">pago</Selo> : <button className="btn btn-mini" onClick={() => agir((r) => marcarLinkPago(r, l.id), "Pagamento confirmado e lançado no financeiro.")}>Marcar como pago</button>) },
          ]} />
      </Painel>
    </div>
  );
}
