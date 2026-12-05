import type { Estado, Parcela, Produto, Venda } from "./tipos";
import { partesSku } from "./semente";
import { diasEntre, hoje, somaDias, r2 } from "./util";

export const TODAS = "todas";

export const produtoDe = (e: Estado, skuOuId: string) => {
  const id = skuOuId.includes("|") ? partesSku(skuOuId).produtoId : skuOuId;
  return e.produtos.find((p) => p.id === id);
};
export const descSku = (e: Estado, s: string) => {
  const { cor, tam } = partesSku(s);
  const p = produtoDe(e, s);
  return `${p?.nome ?? "Produto removido"} · ${cor} · ${tam}`;
};
export const skusDe = (p: Produto) => p.cores.flatMap((c) => p.tamanhos.map((t) => `${p.id}|${c}|${t}`));

export const lojasAlvo = (e: Estado, loja: string) => (loja === TODAS ? e.lojas.map((l) => l.id) : [loja]);

export const estoqueSku = (e: Estado, s: string, loja: string) =>
  lojasAlvo(e, loja).reduce((t, l) => t + (e.estoque[l]?.[s] ?? 0), 0);
export const estoqueProduto = (e: Estado, p: Produto, loja: string) => skusDe(p).reduce((t, s) => t + estoqueSku(e, s, loja), 0);

export function vendasPeriodo(e: Estado, de: string, ate: string, loja: string) {
  return e.vendas.filter((v) => !v.cancelada && v.data.slice(0, 10) >= de && v.data.slice(0, 10) <= ate && (loja === TODAS || v.lojaId === loja));
}
export const somaVendas = (vs: Venda[]) => r2(vs.reduce((s, v) => s + v.total, 0));
export const pecas = (vs: Venda[]) => vs.reduce((s, v) => s + v.itens.reduce((a, i) => a + i.qtd, 0), 0);
export const custoVendas = (e: Estado, vs: Venda[]) =>
  vs.reduce((s, v) => s + v.itens.reduce((a, i) => a + (produtoDe(e, i.sku)?.custo ?? 0) * i.qtd, 0), 0);

/** faturamento mensal (AAAA-MM) somando o histórico resumido com as vendas detalhadas */
export function faturamentoMensal(e: Estado, ym: string, loja: string) {
  const h = e.historicoMensal[ym];
  if (h) return loja === TODAS ? h.reduce((a, b) => a + b, 0) : h[e.lojas.findIndex((l) => l.id === loja)] ?? 0;
  return somaVendas(e.vendas.filter((v) => !v.cancelada && v.data.startsWith(ym) && (loja === TODAS || v.lojaId === loja)));
}

export function maisVendidos(e: Estado, vs: Venda[]) {
  const m = new Map<string, { qtd: number; valor: number }>();
  for (const v of vs) for (const i of v.itens) {
    const id = partesSku(i.sku).produtoId;
    const x = m.get(id) ?? { qtd: 0, valor: 0 };
    x.qtd += i.qtd;
    x.valor += (i.preco - i.desconto) * i.qtd;
    m.set(id, x);
  }
  return [...m.entries()]
    .map(([id, x]) => ({ produto: e.produtos.find((p) => p.id === id)!, ...x }))
    .filter((x) => x.produto)
    .sort((a, b) => b.valor - a.valor);
}

export function curvaABC(e: Estado, vs: Venda[]) {
  const lista = maisVendidos(e, vs);
  const total = lista.reduce((s, x) => s + x.valor, 0) || 1;
  let acum = 0;
  const classe = new Map<string, "A" | "B" | "C">();
  const linhas = lista.map((x) => {
    acum += x.valor;
    const c = acum / total <= 0.8 ? "A" : acum / total <= 0.95 ? "B" : "C";
    classe.set(x.produto.id, c);
    return { ...x, part: x.valor / total, acum: acum / total, classe: c as "A" | "B" | "C" };
  });
  for (const p of e.produtos) if (!classe.has(p.id)) linhas.push({ produto: p, qtd: 0, valor: 0, part: 0, acum: 1, classe: "C" });
  return linhas;
}

export function ultimaVenda(e: Estado) {
  const m = new Map<string, string>();
  for (const v of e.vendas) if (!v.cancelada) for (const i of v.itens) {
    const id = partesSku(i.sku).produtoId;
    const d = v.data.slice(0, 10);
    if ((m.get(id) ?? "") < d) m.set(id, d);
  }
  return m;
}

/** produtos sem venda há N dias e com estoque acima de M */
export function produtosParados(e: Estado, dias: number, estoqueMin: number, loja: string) {
  const ult = ultimaVenda(e);
  const corte = somaDias(hoje(), -dias);
  return e.produtos
    .filter((p) => p.ativo)
    .map((p) => ({ produto: p, ultima: ult.get(p.id), estoque: estoqueProduto(e, p, loja) }))
    .filter((x) => (!x.ultima || x.ultima < corte) && x.estoque > estoqueMin)
    .sort((a, b) => b.estoque * b.produto.custo - a.estoque * a.produto.custo);
}

export function abaixoMinimo(e: Estado, loja: string) {
  const lojas = lojasAlvo(e, loja);
  const out: { produto: Produto; lojaId: string; estoque: number }[] = [];
  for (const p of e.produtos) if (p.ativo) for (const l of lojas) {
    const q = estoqueProduto(e, p, l);
    if (q < p.estoqueMin) out.push({ produto: p, lojaId: l, estoque: q });
  }
  return out.sort((a, b) => a.estoque / a.produto.estoqueMin - b.estoque / b.produto.estoqueMin);
}

/** sugestão de compra por loja: curva ABC, giro dos últimos 30 dias e cobertura */
export function sugestaoCompra(e: Estado, loja: string) {
  const h = hoje();
  const v30 = vendasPeriodo(e, somaDias(h, -30), h, loja);
  const abc = new Map(curvaABC(e, vendasPeriodo(e, somaDias(h, -90), h, loja)).map((x) => [x.produto.id, x.classe]));
  const giro = new Map(maisVendidos(e, v30).map((x) => [x.produto.id, x.qtd]));
  const nLojas = lojasAlvo(e, loja).length;
  return e.produtos.filter((p) => p.ativo).map((p) => {
    const est = estoqueProduto(e, p, loja);
    const vendaDia = (giro.get(p.id) ?? 0) / 30;
    const cobertura = vendaDia > 0 ? est / vendaDia : Infinity;
    const min = p.estoqueMin * nLojas, max = p.estoqueMax * nLojas;
    const classe = abc.get(p.id) ?? "C";
    const precisa = est < min || (cobertura < 20 && classe !== "C");
    const sugerido = precisa && vendaDia > 0 ? Math.max(0, Math.round(Math.min(max, Math.max(min, vendaDia * 45)) - est)) : 0;
    return { produto: p, estoque: est, vendaDia, cobertura, min, max, classe, sugerido };
  });
}

// ---------- crediário ----------
export const MULTA = 0.02;
export const JUROS_MES = 0.01;
export function valorAtualizado(p: Parcela, dia = hoje()) {
  const atraso = diasEntre(p.vencimento, dia);
  if (atraso <= 0) return { valor: p.valor, multa: 0, juros: 0, atraso: 0 };
  const multa = r2(p.valor * MULTA);
  const juros = r2(p.valor * JUROS_MES * (atraso / 30));
  return { valor: r2(p.valor + multa + juros), multa, juros, atraso };
}
export const emAberto = (e: Estado, clienteId?: string) => e.parcelas.filter((p) => !p.pagoEm && (!clienteId || p.clienteId === clienteId));
export const atrasadas = (e: Estado, clienteId?: string) => emAberto(e, clienteId).filter((p) => p.vencimento < hoje());
export const limiteUsado = (e: Estado, clienteId: string) => r2(emAberto(e, clienteId).reduce((s, p) => s + p.valor, 0));
/** bloqueia novas compras no crediário com parcela atrasada há mais de 30 dias */
export const bloqueado = (e: Estado, clienteId: string) => atrasadas(e, clienteId).some((p) => diasEntre(p.vencimento, hoje()) > 30);

export function inadimplentes(e: Estado, loja: string) {
  const m = new Map<string, { total: number; parcelas: number; maiorAtraso: number }>();
  for (const p of atrasadas(e)) {
    if (loja !== TODAS && p.lojaId !== loja) continue;
    const x = m.get(p.clienteId) ?? { total: 0, parcelas: 0, maiorAtraso: 0 };
    x.total += valorAtualizado(p).valor;
    x.parcelas++;
    x.maiorAtraso = Math.max(x.maiorAtraso, diasEntre(p.vencimento, hoje()));
    m.set(p.clienteId, x);
  }
  return [...m.entries()].map(([id, x]) => ({ cliente: e.clientes.find((c) => c.id === id)!, ...x })).filter((x) => x.cliente).sort((a, b) => b.total - a.total);
}

// ---------- financeiro ----------
export function saldoConta(e: Estado, contaId: string) {
  const c = e.contas.find((x) => x.id === contaId);
  return r2((c?.saldoInicial ?? 0) + e.lancamentos.filter((l) => l.contaId === contaId && l.pagoEm).reduce((s, l) => s + (l.tipo === "receber" ? l.valor : -l.valor), 0));
}
export const saldoTotal = (e: Estado) => r2(e.contas.reduce((s, c) => s + saldoConta(e, c.id), 0));

export function pendentes(e: Estado, tipo: "pagar" | "receber", de: string, ate: string, loja = TODAS) {
  const lanc = e.lancamentos.filter((l) => l.tipo === tipo && !l.pagoEm && l.vencimento >= de && l.vencimento <= ate && (loja === TODAS || l.lojaId === loja));
  let total = lanc.reduce((s, l) => s + l.valor, 0);
  if (tipo === "receber") total += e.parcelas.filter((p) => !p.pagoEm && p.vencimento >= de && p.vencimento <= ate && (loja === TODAS || p.lojaId === loja)).reduce((s, p) => s + p.valor, 0);
  return r2(total);
}

/** saldo projetado dia a dia */
export function fluxoProjetado(e: Estado, dias: number) {
  const h = hoje();
  let saldo = saldoTotal(e);
  // o que venceu e não foi pago entra no primeiro dia da projeção
  const out: { dia: string; entradas: number; saidas: number; saldo: number }[] = [];
  for (let i = 0; i <= dias; i++) {
    const d = somaDias(h, i);
    const filtro = (v: string) => (i === 0 ? v <= d : v === d);
    const ent = pendentesFiltro(e, "receber", filtro);
    const sai = pendentesFiltro(e, "pagar", filtro);
    saldo += ent - sai;
    out.push({ dia: d, entradas: r2(ent), saidas: r2(sai), saldo: r2(saldo) });
  }
  return out;
}
function pendentesFiltro(e: Estado, tipo: "pagar" | "receber", f: (venc: string) => boolean) {
  let t = e.lancamentos.filter((l) => l.tipo === tipo && !l.pagoEm && f(l.vencimento)).reduce((s, l) => s + l.valor, 0);
  // crediário: considera 85% do que está a vencer (histórico de recebimento)
  if (tipo === "receber") t += e.parcelas.filter((p) => !p.pagoEm && p.vencimento >= hoje() && f(p.vencimento)).reduce((s, p) => s + p.valor * 0.85, 0);
  return t;
}

/** DRE gerencial de um mês */
export function dre(e: Estado, ym: string, loja: string) {
  const vs = e.vendas.filter((v) => !v.cancelada && v.data.startsWith(ym) && (loja === TODAS || v.lojaId === loja));
  const bruta = somaVendas(vs) + vs.reduce((s, v) => s + v.itens.reduce((a, i) => a + i.desconto * i.qtd, 0), 0);
  const descontos = bruta - somaVendas(vs);
  const devol = e.trocas.filter((t) => t.data.startsWith(ym) && (loja === TODAS || t.lojaId === loja)).reduce((s, t) => s + t.itens.reduce((a, i) => a + i.valor, 0), 0);
  const impostos = (bruta - descontos - devol) * 0.068;
  const liquida = bruta - descontos - devol - impostos;
  const cmv = custoVendas(e, vs);
  const lucroBruto = liquida - cmv;
  const desp = e.lancamentos.filter((l) => l.tipo === "pagar" && l.vencimento.startsWith(ym) && !["Fornecedores", "Impostos"].includes(l.categoria) && (loja === TODAS || l.lojaId === loja));
  const porCat = new Map<string, number>();
  for (const l of desp) porCat.set(l.categoria, (porCat.get(l.categoria) ?? 0) + l.valor);
  const despesas = [...porCat.values()].reduce((a, b) => a + b, 0);
  return { bruta, descontos, devol, impostos, liquida, cmv, lucroBruto, porCat: [...porCat.entries()].sort((a, b) => b[1] - a[1]), despesas, resultado: lucroBruto - despesas };
}

export const nomeLoja = (e: Estado, id: string) => (id === TODAS ? "Todas as lojas" : e.lojas.find((l) => l.id === id)?.nome ?? id);
export const nomeVendedor = (e: Estado, id: string) => e.vendedores.find((v) => v.id === id)?.nome ?? "—";
export const nomeCliente = (e: Estado, id?: string) => (id ? e.clientes.find((c) => c.id === id)?.nome ?? "—" : "Consumidor");
