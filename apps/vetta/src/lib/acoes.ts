/** Operações do sistema. Todas recebem um rascunho do estado e o alteram (o store clona antes). */
import type { Canal, Cliente, Estado, ItemVenda, Lancamento, Pagamento, PedidoDigital, Produto, Venda } from "./tipos";
import { agoraISO, hoje, r2, somaDias, somaMeses, uid } from "./util";
import { bloqueado, limiteUsado, produtoDe, skusDe, valorAtualizado } from "./consultas";
import { partesSku, sku } from "./semente";

export class ErroNegocio extends Error {}

const novaNota = (e: Estado, tipo: "NFC-e" | "NF-e") => {
  const numero = tipo === "NFC-e" ? e.seq.nfce++ : e.seq.nfe++;
  return { tipo, numero, status: e.fiscal.contingencia ? ("contingencia" as const) : ("autorizada" as const) };
};

const mexeEstoque = (e: Estado, loja: string, s: string, delta: number) => {
  e.estoque[loja] ??= {};
  e.estoque[loja][s] = (e.estoque[loja][s] ?? 0) + delta;
};

function lancar(e: Estado, l: Omit<Lancamento, "id">) {
  e.lancamentos.push({ ...l, id: uid("f"), valor: r2(l.valor) });
}

export type DadosVenda = {
  lojaId: string;
  vendedorId: string;
  clienteId?: string;
  itens: ItemVenda[];
  desconto: number;
  pagamentos: Pagamento[];
  canal?: Canal;
};

export function registrarVenda(e: Estado, d: DadosVenda): Venda {
  if (!d.itens.length) throw new ErroNegocio("Inclua pelo menos um item.");
  const bruto = r2(d.itens.reduce((s, i) => s + (i.preco - i.desconto) * i.qtd, 0));
  const total = r2(bruto - d.desconto);
  if (total <= 0) throw new ErroNegocio("O total da venda precisa ser maior que zero.");
  const pago = r2(d.pagamentos.reduce((s, p) => s + p.valor, 0));
  if (pago < total - 0.009) throw new ErroNegocio("Faltam pagamentos para fechar a venda.");
  const troco = r2(pago - total);
  const dinheiro = d.pagamentos.filter((p) => p.forma === "dinheiro").reduce((s, p) => s + p.valor, 0);
  if (troco > 0.009 && troco > dinheiro + 0.009) throw new ErroNegocio("Troco só pode sair de pagamento em dinheiro.");

  const cred = d.pagamentos.find((p) => p.forma === "crediario");
  if (cred) {
    if (!d.clienteId) throw new ErroNegocio("Crediário exige cliente identificado.");
    if (bloqueado(e, d.clienteId)) throw new ErroNegocio("Cliente com parcela atrasada há mais de 30 dias: crediário bloqueado.");
    const cli = e.clientes.find((c) => c.id === d.clienteId)!;
    const disp = cli.limite - limiteUsado(e, cli.id);
    if (cred.valor > disp + 0.009) throw new ErroNegocio(`Limite disponível de crédito: R$ ${disp.toFixed(2).replace(".", ",")}.`);
  }
  for (const p of d.pagamentos.filter((x) => x.forma === "vale")) {
    const v = e.vales.find((x) => x.codigo === p.vale);
    if (!v || v.saldo < p.valor - 0.009) throw new ErroNegocio(`Vale ${p.vale ?? ""} inválido ou sem saldo.`);
  }

  const data = agoraISO();
  const dia = data.slice(0, 10);
  const venda: Venda = {
    id: uid("v"), numero: e.seq.venda++, data, lojaId: d.lojaId, vendedorId: d.vendedorId, clienteId: d.clienteId,
    itens: d.itens.map((i) => ({ ...i })), desconto: r2(d.desconto), total, pagamentos: d.pagamentos.map((p) => ({ ...p })),
    troco: troco > 0 ? troco : undefined, canal: d.canal ?? "loja", nota: novaNota(e, d.canal && d.canal !== "loja" ? "NF-e" : "NFC-e"),
  };
  for (const i of venda.itens) mexeEstoque(e, d.lojaId, i.sku, -i.qtd);

  for (const p of venda.pagamentos) {
    const valor = p.forma === "dinheiro" ? p.valor - (venda.troco ?? 0) : p.valor;
    const base = { categoria: "Vendas", lojaId: d.lojaId, origem: `venda ${venda.numero}` };
    if (p.forma === "dinheiro") lancar(e, { ...base, tipo: "receber", descricao: `Venda ${venda.numero} – dinheiro`, valor, vencimento: dia, pagoEm: dia, contaId: "cx" });
    if (p.forma === "pix" || p.forma === "link") lancar(e, { ...base, tipo: "receber", descricao: `Venda ${venda.numero} – ${p.forma === "pix" ? "Pix" : "link de pagamento"}`, valor, vencimento: dia, pagoEm: dia, contaId: "b1" });
    if (p.forma === "debito") lancar(e, { ...base, tipo: "receber", descricao: `Venda ${venda.numero} – débito`, valor: valor * 0.985, vencimento: somaDias(dia, 1), contaId: "b1" });
    if (p.forma === "credito") {
      const n = p.parcelas ?? 1;
      for (let i = 1; i <= n; i++)
        lancar(e, { ...base, tipo: "receber", descricao: `Venda ${venda.numero} – crédito ${i}/${n}`, valor: (valor / n) * (n > 1 ? 0.962 : 0.969), vencimento: somaDias(dia, 30 * i), contaId: "b1" });
    }
    if (p.forma === "crediario") {
      const n = p.parcelas ?? 1;
      const val = r2(valor / n);
      for (let i = 1; i <= n; i++)
        e.parcelas.push({ id: uid("pa"), vendaId: venda.id, clienteId: d.clienteId!, lojaId: d.lojaId, n: i, de: n, valor: i === n ? r2(valor - val * (n - 1)) : val, vencimento: somaMeses(dia, i) });
    }
    if (p.forma === "vale") {
      const v = e.vales.find((x) => x.codigo === p.vale)!;
      v.saldo = r2(v.saldo - p.valor);
    }
  }
  e.vendas.push(venda);
  return venda;
}

export function cancelarVenda(e: Estado, vendaId: string) {
  const v = e.vendas.find((x) => x.id === vendaId);
  if (!v || v.cancelada) throw new ErroNegocio("Venda não encontrada ou já cancelada.");
  if (e.parcelas.some((p) => p.vendaId === v.id && p.pagoEm)) throw new ErroNegocio("Venda tem parcela de crediário paga: faça uma troca ou devolução.");
  v.cancelada = true;
  v.nota.status = "cancelada";
  for (const i of v.itens) mexeEstoque(e, v.lojaId, i.sku, i.qtd);
  e.parcelas = e.parcelas.filter((p) => p.vendaId !== v.id);
  e.lancamentos = e.lancamentos.filter((l) => l.origem !== `venda ${v.numero}` || l.pagoEm);
  for (const l of e.lancamentos.filter((x) => x.origem === `venda ${v.numero}`))
    lancar(e, { ...l, tipo: "pagar", descricao: `Estorno ${l.descricao}`, categoria: "Estornos", vencimento: hoje(), pagoEm: hoje() });
  for (const p of v.pagamentos.filter((x) => x.forma === "vale")) {
    const vale = e.vales.find((x) => x.codigo === p.vale);
    if (vale) vale.saldo = r2(vale.saldo + p.valor);
  }
}

export function receberParcela(e: Estado, parcelaId: string, contaId = "cx") {
  const p = e.parcelas.find((x) => x.id === parcelaId);
  if (!p || p.pagoEm) throw new ErroNegocio("Parcela não encontrada ou já paga.");
  const { valor } = valorAtualizado(p);
  p.pagoEm = hoje();
  p.valorPago = valor;
  const cli = e.clientes.find((c) => c.id === p.clienteId);
  lancar(e, { tipo: "receber", descricao: `Crediário ${cli?.nome ?? ""} ${p.n}/${p.de}`, categoria: "Crediário", valor, vencimento: p.vencimento, pagoEm: hoje(), contaId, lojaId: p.lojaId, origem: "crediario" });
  return valor;
}

export function baixarLancamento(e: Estado, id: string, contaId?: string) {
  const l = e.lancamentos.find((x) => x.id === id);
  if (!l || l.pagoEm) throw new ErroNegocio("Lançamento não encontrado ou já baixado.");
  l.pagoEm = hoje();
  if (contaId) l.contaId = contaId;
}
export function estornarLancamento(e: Estado, id: string) {
  const l = e.lancamentos.find((x) => x.id === id);
  if (l) l.pagoEm = undefined;
}
export function novoLancamento(e: Estado, l: Omit<Lancamento, "id">, parcelas = 1) {
  for (let i = 0; i < parcelas; i++)
    lancar(e, { ...l, valor: l.valor / parcelas, descricao: parcelas > 1 ? `${l.descricao} ${i + 1}/${parcelas}` : l.descricao, vencimento: somaMeses(l.vencimento, i), pagoEm: i === 0 ? l.pagoEm : undefined });
}

// ---------- produtos e estoque ----------
export function salvarProduto(e: Estado, p: Produto) {
  if (!p.nome.trim()) throw new ErroNegocio("Dê um nome ao produto.");
  if (!p.cores.length || !p.tamanhos.length) throw new ErroNegocio("Informe ao menos uma cor e um tamanho.");
  if (p.preco <= 0) throw new ErroNegocio("Preço de venda inválido.");
  const i = e.produtos.findIndex((x) => x.id === p.id);
  if (i >= 0) e.produtos[i] = p;
  else e.produtos.push(p);
  for (const l of e.lojas) for (const s of skusDe(p)) e.estoque[l.id][s] ??= 0;
}

export function ajustarEstoque(e: Estado, loja: string, s: string, novo: number) {
  e.estoque[loja][s] = Math.max(0, Math.round(novo));
}

export function transferir(e: Estado, de: string, para: string, itens: { sku: string; qtd: number }[]) {
  if (de === para) throw new ErroNegocio("Escolha lojas diferentes.");
  const validos = itens.filter((i) => i.qtd > 0);
  if (!validos.length) throw new ErroNegocio("Informe as quantidades a transferir.");
  for (const i of validos) if ((e.estoque[de][i.sku] ?? 0) < i.qtd) throw new ErroNegocio("Quantidade maior que o estoque da loja de origem.");
  for (const i of validos) { mexeEstoque(e, de, i.sku, -i.qtd); mexeEstoque(e, para, i.sku, i.qtd); }
  const nota = novaNota(e, "NF-e");
  const valor = validos.reduce((s, i) => s + (produtoDe(e, i.sku)?.custo ?? 0) * i.qtd, 0);
  e.notas.push({ id: uid("n"), tipo: "NF-e", numero: nota.numero, natureza: "Transferência entre lojas", data: agoraISO(), valor: r2(valor), status: nota.status, destino: e.lojas.find((l) => l.id === para)!.nome, lojaId: de });
  e.transferencias.push({ id: uid("t"), data: agoraISO(), de, para, itens: validos, nota: nota.numero });
}

export function ajustarPrecos(e: Estado, ids: string[], percentual: number) {
  // arredonda para terminar em ,90 (padrão do varejo)
  for (const p of e.produtos) if (ids.includes(p.id)) p.preco = r2(Math.max(0.9, Math.round(p.preco * (1 + percentual / 100)) - 0.1));
}

// ---------- clientes ----------
export function salvarCliente(e: Estado, c: Cliente) {
  if (!c.nome.trim()) throw new ErroNegocio("Informe o nome.");
  if (e.clientes.some((x) => x.cpf === c.cpf && x.id !== c.id)) throw new ErroNegocio("Já existe cliente com esse CPF.");
  const i = e.clientes.findIndex((x) => x.id === c.id);
  if (i >= 0) e.clientes[i] = c;
  else e.clientes.push(c);
}

// ---------- trocas ----------
export function registrarTroca(e: Estado, vendaId: string, itens: { sku: string; qtd: number }[], motivo: string, defeito: boolean) {
  const v = e.vendas.find((x) => x.id === vendaId);
  if (!v) throw new ErroNegocio("Venda não encontrada.");
  const ja = new Map<string, number>();
  for (const t of e.trocas.filter((x) => x.vendaId === vendaId)) for (const i of t.itens) ja.set(i.sku, (ja.get(i.sku) ?? 0) + i.qtd);
  const sel = itens.filter((i) => i.qtd > 0);
  if (!sel.length) throw new ErroNegocio("Escolha os itens que voltam.");
  const out: { sku: string; qtd: number; valor: number }[] = [];
  for (const i of sel) {
    const iv = v.itens.find((x) => x.sku === i.sku);
    if (!iv || i.qtd > iv.qtd - (ja.get(i.sku) ?? 0)) throw new ErroNegocio("Quantidade maior que a vendida.");
    // valor efetivamente pago pelo item, considerando o desconto no total
    const fator = v.total / (v.total + v.desconto);
    out.push({ sku: i.sku, qtd: i.qtd, valor: r2((iv.preco - iv.desconto) * i.qtd * fator) });
    if (defeito) { e.defeitos[v.lojaId] ??= {}; e.defeitos[v.lojaId][i.sku] = (e.defeitos[v.lojaId][i.sku] ?? 0) + i.qtd; }
    else mexeEstoque(e, v.lojaId, i.sku, i.qtd);
  }
  const valor = r2(out.reduce((s, i) => s + i.valor, 0));
  const codigo = `VT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  e.vales.push({ id: uid("vl"), codigo, clienteId: v.clienteId, valor, saldo: valor, criadoEm: agoraISO(), origem: `Troca da venda ${v.numero}` });
  e.trocas.push({ id: uid("tr"), data: agoraISO(), vendaId, lojaId: v.lojaId, itens: out, motivo, defeito, valeCodigo: codigo });
  return { codigo, valor };
}
export function devolverAoFornecedor(e: Estado, loja: string, s: string) {
  delete e.defeitos[loja][s];
}

// ---------- compras ----------
export function criarPedidoCompra(e: Estado, fornecedorId: string, lojaId: string, itens: { sku: string; qtd: number; custo: number }[], parcelas = 3) {
  const f = e.fornecedores.find((x) => x.id === fornecedorId)!;
  const ped = { id: uid("oc"), numero: e.seq.compra++, fornecedorId, lojaId, itens: itens.filter((i) => i.qtd > 0), status: "aberto" as const, criadoEm: hoje(), previsao: somaDias(hoje(), f.prazo), parcelas };
  if (!ped.itens.length) throw new ErroNegocio("Pedido sem itens.");
  e.compras.push(ped);
  return ped;
}
export function receberCompra(e: Estado, id: string) {
  const p = e.compras.find((x) => x.id === id);
  if (!p || p.status !== "aberto") throw new ErroNegocio("Pedido não está aberto.");
  p.status = "recebido";
  p.recebidoEm = hoje();
  for (const i of p.itens) mexeEstoque(e, p.lojaId, i.sku, i.qtd);
  const total = p.itens.reduce((s, i) => s + i.qtd * i.custo, 0);
  const f = e.fornecedores.find((x) => x.id === p.fornecedorId)!;
  for (let n = 1; n <= p.parcelas; n++)
    lancar(e, { tipo: "pagar", descricao: `${f.nome.split(" ")[0]} – pedido ${p.numero} ${n}/${p.parcelas}`, categoria: "Fornecedores", valor: total / p.parcelas, vencimento: somaDias(hoje(), 30 * n), contaId: "b2", lojaId: p.lojaId, origem: "compra" });
  e.notas.push({ id: uid("n"), tipo: "NF-e", numero: 40000 + p.numero, natureza: `Entrada de compra (nota do fornecedor)`, data: agoraISO(), valor: r2(total), status: "autorizada", destino: f.nome, lojaId: p.lojaId });
}
export function cancelarCompra(e: Estado, id: string) {
  const p = e.compras.find((x) => x.id === id);
  if (p && p.status === "aberto") p.status = "cancelado";
}

// ---------- vendas digitais ----------
export function faturarDigital(e: Estado, id: string) {
  const p = e.digitais.find((x) => x.id === id);
  if (!p || p.status !== "novo") throw new ErroNegocio("Pedido não está aguardando faturamento.");
  for (const i of p.itens) if ((e.estoque.l1[i.sku] ?? 0) < i.qtd) throw new ErroNegocio("Sem estoque no centro de distribuição (Loja Centro) para este pedido.");
  const v = registrarVenda(e, {
    lojaId: "l1", vendedorId: "v9", itens: p.itens.map((i) => ({ ...i, desconto: 0 })), desconto: 0,
    pagamentos: [{ forma: p.canal === "social" ? "pix" : "link", valor: r2(p.itens.reduce((s, i) => s + i.preco * i.qtd, 0)) }], canal: p.canal,
  });
  p.status = "faturado";
  p.vendaId = v.id;
}
export function avancarDigital(e: Estado, id: string) {
  const p = e.digitais.find((x) => x.id === id);
  if (!p) return;
  if (p.status === "faturado") { p.status = "expedido"; p.rastreio = `BR${Math.floor(1e8 + Math.random() * 9e8)}`; }
  else if (p.status === "expedido") p.status = "entregue";
}
export function cancelarDigital(e: Estado, id: string) {
  const p = e.digitais.find((x) => x.id === id);
  if (p && p.status === "novo") p.status = "cancelado";
}
const NOMES_DIG = ["Helena Prado", "Otávio Reis", "Sofia Campos", "Igor Batista", "Lara Teixeira", "Caio Monteiro", "Beatriz Lacerda", "Enzo Paiva"];
export function simularPedidoDigital(e: Estado) {
  const canais = [["site", "Loja virtual"], ["marketplace", "Marketplace Shopping Online"], ["marketplace", "Marketplace Mercado Central"], ["social", "Catálogo WhatsApp/Instagram"]] as const;
  const [canal, origem] = canais[Math.floor(Math.random() * canais.length)];
  const pubs = e.produtos.filter((p) => p.publicado && p.ativo);
  const p = pubs[Math.floor(Math.random() * pubs.length)];
  const disp = skusDe(p).filter((s) => (e.estoque.l1[s] ?? 0) > 0);
  const s = disp.length ? disp[Math.floor(Math.random() * disp.length)] : sku(p.id, p.cores[0], p.tamanhos[0]);
  const frete = canal === "social" ? 0 : 19.9;
  const ped: PedidoDigital = {
    id: uid("d"), numero: `${canal === "site" ? "LV" : canal === "social" ? "SC" : "MK"}-${e.seq.digital++}`, canal, origem,
    cliente: NOMES_DIG[Math.floor(Math.random() * NOMES_DIG.length)], cidade: ["Curitiba", "Londrina", "São Paulo", "Joinville"][Math.floor(Math.random() * 4)],
    itens: [{ sku: s, qtd: 1, preco: p.preco }], frete, total: r2(p.preco + frete), status: "novo", criadoEm: agoraISO(),
  };
  e.digitais.push(ped);
  return ped;
}
export function criarLink(e: Estado, descricao: string, valor: number, tipo: "link" | "pix") {
  if (valor <= 0) throw new ErroNegocio("Informe o valor.");
  const l = { id: uid("lk"), codigo: Math.random().toString(36).slice(2, 10), descricao, valor: r2(valor), criadoEm: agoraISO(), tipo };
  e.links.push(l);
  return l;
}
export function marcarLinkPago(e: Estado, id: string) {
  const l = e.links.find((x) => x.id === id);
  if (!l || l.pagoEm) return;
  l.pagoEm = agoraISO();
  lancar(e, { tipo: "receber", descricao: `${l.tipo === "pix" ? "Pix" : "Link"} – ${l.descricao}`, categoria: "Vendas", valor: l.valor, vencimento: hoje(), pagoEm: hoje(), contaId: "b1", lojaId: "l1", origem: "link" });
}

// ---------- fiscal ----------
export function definirContingencia(e: Estado, ligada: boolean) {
  e.fiscal.contingencia = ligada;
}
export function transmitirPendentes(e: Estado) {
  let n = 0;
  for (const v of e.vendas) if (v.nota.status === "contingencia") { v.nota.status = "autorizada"; n++; }
  for (const x of e.notas) if (x.status === "contingencia") { x.status = "autorizada"; n++; }
  return n;
}

export { partesSku };
