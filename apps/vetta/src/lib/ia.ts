/**
 * Assistente em linguagem natural. Nesta demonstração ele roda no navegador, sem servidor:
 * reconhece a intenção da pergunta e o período, e responde com os dados do próprio sistema.
 * Em produção, o mesmo contrato (pergunta -> Resposta) pode ser atendido por um modelo de linguagem
 * no back-end, usando estas consultas como ferramentas.
 */
import type { Estado, Produto } from "./tipos";
import {
  abaixoMinimo, curvaABC, dre, estoqueProduto, faturamentoMensal, inadimplentes, lojasAlvo, maisVendidos, nomeLoja, nomeVendedor,
  pecas, pendentes, produtosParados, saldoConta, saldoTotal, somaVendas, TODAS, vendasPeriodo, custoVendas,
} from "./consultas";
import { ajustarPrecos } from "./acoes";
import { brl, dataBR, hoje, MESES_LONGOS, num, pct, semAcento, somaDias, somaMeses } from "./util";

export type Resposta = {
  texto: string;
  tabela?: { colunas: string[]; linhas: string[][]; alinharDir?: number[] };
  grafico?: { rotulos: string[]; valores: number[]; nome: string };
  acao?: { rotulo: string; aplicar: (e: Estado) => void; feito: string };
  links?: [string, string][];
};

export const SUGESTOES: { categoria: string; icone: string; perguntas: string[] }[] = [
  { categoria: "Vendas", icone: "relatorios", perguntas: ["Quanto vendemos hoje?", "Vendas do mês por loja", "Compare este mês com o mesmo mês do ano passado", "Qual o ticket médio da semana?"] },
  { categoria: "Estoque", icone: "estoque", perguntas: ["Quais produtos estão há mais de 90 dias sem venda e possuem estoque acima de 10 unidades?", "O que está abaixo do estoque mínimo?", "Quantas sandálias rasteira temos?"] },
  { categoria: "Clientes", icone: "clientes", perguntas: ["Quem está com o crediário atrasado?", "Aniversariantes do mês"] },
  { categoria: "Financeiro", icone: "financeiro", perguntas: ["Qual o saldo das contas?", "O que vence para pagar esta semana?", "Qual o resultado do mês?"] },
  { categoria: "Ações", icone: "ia", perguntas: ["Mais vendidos dos últimos 30 dias", "Ranking de vendedores do mês", "Reduzir em 20% o preço dos produtos parados há 90 dias"] },
];

type Periodo = { de: string; ate: string; rotulo: string };

function periodo(q: string, padrao: "hoje" | "mes" | "30" = "hoje"): Periodo {
  const h = hoje();
  const n = q.match(/ultim[oa]s?\s+(\d+)\s+(dia|semana|mes|meses)/);
  if (n) {
    const k = Number(n[1]) * (n[2].startsWith("semana") ? 7 : n[2].startsWith("mes") ? 30 : 1);
    return { de: somaDias(h, -(k - 1)), ate: h, rotulo: `nos últimos ${n[1]} ${n[2].startsWith("dia") ? "dias" : n[2].startsWith("semana") ? "semanas" : "meses"}` };
  }
  if (/\bontem\b/.test(q)) { const o = somaDias(h, -1); return { de: o, ate: o, rotulo: "ontem" }; }
  if (/\bhoje\b|\bagora\b|do dia\b/.test(q)) return { de: h, ate: h, rotulo: "hoje" };
  if (/semana passada/.test(q)) return { de: somaDias(h, -13), ate: somaDias(h, -7), rotulo: "na semana passada" };
  if (/semana/.test(q)) return { de: somaDias(h, -6), ate: h, rotulo: "nos últimos 7 dias" };
  if (/mes passado|mes anterior/.test(q)) {
    const ini = somaMeses(h.slice(0, 8) + "01", -1);
    return { de: ini, ate: somaDias(h.slice(0, 8) + "01", -1), rotulo: `em ${MESES_LONGOS[Number(ini.slice(5, 7)) - 1]}` };
  }
  if (/\bmes\b|mensal/.test(q)) return { de: h.slice(0, 8) + "01", ate: h, rotulo: "neste mês" };
  if (/\bano\b/.test(q)) return { de: h.slice(0, 5) + "01-01", ate: h, rotulo: "neste ano" };
  if (padrao === "mes") return { de: h.slice(0, 8) + "01", ate: h, rotulo: "neste mês" };
  if (padrao === "30") return { de: somaDias(h, -29), ate: h, rotulo: "nos últimos 30 dias" };
  return { de: h, ate: h, rotulo: "hoje" };
}

function lojaDaPergunta(e: Estado, q: string, atual: string) {
  if (/centro/.test(q)) return "l1";
  if (/shopping/.test(q)) return "l2";
  if (/maringa/.test(q)) return "l3";
  if (/todas|rede|geral/.test(q)) return TODAS;
  return lojasAlvo(e, atual).length === 1 ? atual : TODAS;
}

function acharProdutos(e: Estado, q: string): Produto[] {
  const palavras = q.split(/[^a-z0-9]+/).filter((p) => p.length > 3).map((p) => p.replace(/(oes|aes|s)$/, ""));
  const pont = e.produtos.map((p) => {
    const nome = semAcento(p.nome + " " + p.categoria + " " + p.marca);
    return { p, s: palavras.filter((w) => nome.includes(w)).length };
  });
  const max = Math.max(0, ...pont.map((x) => x.s));
  return max ? pont.filter((x) => x.s === max).map((x) => x.p) : [];
}

const numeroApos = (q: string, re: RegExp, padrao: number) => { const m = q.match(re); return m ? Number(m[1]) : padrao; };

export function responder(e: Estado, pergunta: string, lojaAtual: string): Resposta {
  const q = semAcento(pergunta).replace(/[?!.]/g, " ");
  const loja = lojaDaPergunta(e, q, lojaAtual);
  const ondeLoja = loja === TODAS ? "na rede" : `na ${nomeLoja(e, loja)}`;

  // ---------- ajuste de preço (ação com confirmação) ----------
  const preco = q.match(/(aument|reajust|sub|reduz|baix|diminu|desconto|abaix)\w*.*?(\d+(?:[.,]\d+)?)\s*(%|por ?cento)/);
  if (preco && /preco|produto|desconto|parad|categoria|tenis|sandalia|bota|roupa|sapato|chinelo/.test(q)) {
    const pctv = Number(preco[2].replace(",", ".")) * (/(aument|reajust|sub)/.test(preco[1]) ? 1 : -1);
    let alvo: Produto[];
    let desc: string;
    if (/parad|sem vend|encalh/.test(q)) {
      const dias = numeroApos(q, /(\d+)\s*dias/, 90);
      alvo = produtosParados(e, dias, 0, TODAS).map((x) => x.produto);
      desc = `produtos sem venda há mais de ${dias} dias`;
    } else {
      const cat = e.produtos.map((p) => p.categoria).find((c) => q.includes(semAcento(c).replace(/s$/, "")));
      alvo = cat ? e.produtos.filter((p) => p.categoria === cat) : acharProdutos(e, q.replace(/aument|reduz|preco|produto|desconto/g, ""));
      desc = cat ? `produtos da categoria ${cat}` : "produtos encontrados";
    }
    if (!alvo.length) return { texto: "Não encontrei produtos para ajustar. Tente citar a categoria (ex.: tênis, sandálias) ou “produtos parados há 90 dias”." };
    const novo = (p: Produto) => Math.max(0.9, Math.round(p.preco * (1 + pctv / 100)) - 0.1);
    return {
      texto: `Encontrei ${alvo.length} ${desc}. Veja como ficam os preços com ${pctv > 0 ? "aumento" : "redução"} de ${num(Math.abs(pctv), 0)}% (arredondados para terminar em ,90). Nada muda até você confirmar.`,
      tabela: { colunas: ["Produto", "Preço atual", "Novo preço", "Nova margem"], alinharDir: [1, 2, 3], linhas: alvo.map((p) => [p.nome, brl(p.preco), brl(novo(p)), pct(1 - p.custo / novo(p), 0)]) },
      acao: { rotulo: `Aplicar novos preços (${alvo.length})`, aplicar: (r) => ajustarPrecos(r, alvo.map((p) => p.id), pctv), feito: `Preços de ${alvo.length} produtos atualizados em todos os canais.` },
    };
  }

  // ---------- produtos parados ----------
  if (/sem vend|parad|encalh|nao vend|nao gir|sem giro/.test(q)) {
    let dias = numeroApos(q, /(\d+)\s*dias/, 0);
    if (!dias) dias = numeroApos(q, /(\d+)\s*mes/, 3) * 30;
    // o mínimo de estoque vem depois de "estoque" (o "mais de 90" antes se refere aos dias)
    const min = numeroApos(q, /estoque\D*?(\d+)/, numeroApos(q, /(\d+)\s*(?:unidades|pecas)/, 0));
    const lista = produtosParados(e, dias, min, loja);
    const parado = lista.reduce((s, x) => s + x.estoque * x.produto.custo, 0);
    return {
      texto: lista.length
        ? `${lista.length} produto(s) estão há mais de ${dias} dias sem venda${min ? ` e têm mais de ${min} unidades em estoque` : ""} ${ondeLoja}. Juntos, somam ${brl(parado)} parados em estoque (a custo). Uma saída é uma ação de preço: posso simular uma redução se você pedir, por exemplo, “reduzir em 20% o preço dos produtos parados há ${dias} dias”.`
        : `Nenhum produto está há mais de ${dias} dias sem venda${min ? ` com estoque acima de ${min}` : ""} ${ondeLoja}.`,
      tabela: lista.length ? { colunas: ["Produto", "Última venda", "Estoque", "Valor a custo"], alinharDir: [2, 3], linhas: lista.map((x) => [x.produto.nome, x.ultima ? dataBR(x.ultima) : "nunca", num(x.estoque), brl(x.estoque * x.produto.custo)]) } : undefined,
      links: [["Ver catálogo", "produtos"]],
    };
  }

  // ---------- estoque abaixo do mínimo ----------
  if (/abaixo do minimo|estoque baixo|ruptura|repor|reposicao|acaband|faltando|comprar/.test(q)) {
    const lista = abaixoMinimo(e, loja);
    return {
      texto: lista.length ? `${lista.length} produto(s) estão abaixo do estoque mínimo ${ondeLoja}. A sugestão de compra já considera curva ABC, giro e cobertura.` : `Nenhum produto abaixo do mínimo ${ondeLoja}.`,
      tabela: { colunas: ["Produto", "Loja", "Estoque", "Mínimo"], alinharDir: [2, 3], linhas: lista.slice(0, 15).map((x) => [x.produto.nome, nomeLoja(e, x.lojaId), num(x.estoque), num(x.produto.estoqueMin)]) },
      links: [["Abrir sugestão de compra", "compras/sugestao"]],
    };
  }

  // ---------- estoque de um produto ----------
  if (/estoque|quant[oa]s? .*(tem|temos|ha)|disponi/.test(q)) {
    const ps = acharProdutos(e, q.replace(/estoque|quantos|quantas|temos|tem/g, ""));
    if (ps.length) {
      return {
        texto: ps.length === 1 ? `${ps[0].nome}: ${num(estoqueProduto(e, ps[0], TODAS))} peças na rede.` : `Encontrei ${ps.length} produtos parecidos:`,
        tabela: { colunas: ["Produto", ...e.lojas.map((l) => l.nome), "Total"], alinharDir: [1, 2, 3, 4], linhas: ps.map((p) => [p.nome, ...e.lojas.map((l) => num(estoqueProduto(e, p, l.id))), num(estoqueProduto(e, p, TODAS))]) },
        links: [["Ver grade no catálogo", "produtos"]],
      };
    }
  }

  // ---------- crediário ----------
  if (/inadimpl|atrasad|atraso|devendo|devedor|crediario|cobrar|cobranca/.test(q)) {
    const lista = inadimplentes(e, loja);
    const tot = lista.reduce((s, x) => s + x.total, 0);
    return {
      texto: `${lista.length} cliente(s) com parcelas atrasadas ${ondeLoja}, somando ${brl(tot)} com multa e juros. ${lista.filter((x) => x.maiorAtraso > 30).length} estão com o crediário bloqueado (atraso acima de 30 dias).`,
      tabela: { colunas: ["Cliente", "Parcelas", "Maior atraso", "Total atualizado"], alinharDir: [1, 2, 3], linhas: lista.slice(0, 12).map((x) => [x.cliente.nome, String(x.parcelas), `${x.maiorAtraso} dias`, brl(x.total)]) },
      links: [["Abrir inadimplência", "clientes/inadimplencia"]],
    };
  }

  if (/aniversari/.test(q)) {
    const m = new Date().getMonth();
    const lista = e.clientes.filter((c) => Number(c.nascimento.slice(5, 7)) - 1 === m).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
    return { texto: `${lista.length} cliente(s) fazem aniversário em ${MESES_LONGOS[m]}.`, tabela: { colunas: ["Dia", "Cliente", "Telefone"], linhas: lista.map((c) => [c.nascimento.slice(8), c.nome, c.telefone]) }, links: [["Abrir aniversariantes", "clientes/aniversariantes"]] };
  }

  // ---------- financeiro ----------
  if (/saldo|quanto (tenho|temos) (no|em) (banco|caixa|conta)|dinheiro em conta/.test(q)) {
    return {
      texto: `O saldo consolidado das contas é ${brl(saldoTotal(e))}.`,
      tabela: { colunas: ["Conta", "Saldo"], alinharDir: [1], linhas: e.contas.map((c) => [c.nome, brl(saldoConta(e, c.id))]) },
      links: [["Ver fluxo de caixa", "financeiro/fluxo"]],
    };
  }
  if (/pagar|vence|vencend|boleto|despesa/.test(q)) {
    const de = hoje();
    const ate = /\bhoje\b/.test(q) ? de : /\bmes\b|30 dias/.test(q) ? somaDias(de, 30) : somaDias(de, 7);
    const lista = e.lancamentos.filter((l) => l.tipo === "pagar" && !l.pagoEm && l.vencimento <= ate && (loja === TODAS || l.lojaId === loja)).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const venc = lista.filter((l) => l.vencimento < de);
    return {
      texto: `Até ${dataBR(ate)} vencem ${brl(pendentes(e, "pagar", de, ate, loja))} em contas a pagar${venc.length ? `, além de ${venc.length} conta(s) já vencida(s) somando ${brl(venc.reduce((s, l) => s + l.valor, 0))}` : ""}.`,
      tabela: { colunas: ["Vencimento", "Descrição", "Valor"], alinharDir: [2], linhas: lista.slice(0, 15).map((l) => [dataBR(l.vencimento), l.descricao, brl(l.valor)]) },
      links: [["Abrir contas a pagar", "financeiro/pagar"]],
    };
  }
  if (/receber|recebiveis|entrar de dinheiro/.test(q)) {
    const ate = somaDias(hoje(), 30);
    return { texto: `Nos próximos 30 dias estão previstos ${brl(pendentes(e, "receber", hoje(), ate, loja))} a receber (cartões, crediário e outros), e ${brl(pendentes(e, "receber", "2000-01-01", somaDias(hoje(), -1), loja))} já vencidos.`, links: [["Abrir contas a receber", "financeiro/receber"]] };
  }
  if (/lucro|resultado|margem|dre|rentab/.test(q)) {
    const ym = /mes passado|anterior/.test(q) ? somaMeses(hoje(), -1).slice(0, 7) : hoje().slice(0, 7);
    const d = dre(e, ym, loja);
    return {
      texto: `Em ${MESES_LONGOS[Number(ym.slice(5)) - 1]}, ${ondeLoja}: receita líquida de ${brl(d.liquida)}, lucro bruto de ${brl(d.lucroBruto)} (margem ${pct(d.liquida ? d.lucroBruto / d.liquida : 0)}) e resultado operacional de ${brl(d.resultado)}.`,
      tabela: { colunas: ["Conta", "Valor"], alinharDir: [1], linhas: [["Receita bruta", brl(d.bruta)], ["Receita líquida", brl(d.liquida)], ["CMV", brl(d.cmv)], ["Lucro bruto", brl(d.lucroBruto)], ["Despesas", brl(d.despesas)], ["Resultado", brl(d.resultado)]] },
      links: [["Abrir DRE", "financeiro/dre"]],
    };
  }

  // ---------- vendas: rankings ----------
  if (/mais vendid|campe|top|melhores (produtos|itens)|o que (mais )?vende/.test(q)) {
    const p = periodo(q, "30");
    const n = numeroApos(q, /(?:top|os)\s*(\d+)/, 10);
    const lista = maisVendidos(e, vendasPeriodo(e, p.de, p.ate, loja)).slice(0, n);
    return {
      texto: `Os ${lista.length} produtos que mais faturaram ${p.rotulo} ${ondeLoja}:`,
      tabela: { colunas: ["Produto", "Peças", "Faturamento"], alinharDir: [1, 2], linhas: lista.map((x) => [x.produto.nome, num(x.qtd), brl(x.valor)]) },
      grafico: { rotulos: lista.map((x) => x.produto.nome), valores: lista.map((x) => x.valor), nome: "Faturamento" },
      links: [["Curva ABC completa", "relatorios/abc"]],
    };
  }
  if (/curva abc|classe a/.test(q)) {
    const lista = curvaABC(e, vendasPeriodo(e, somaDias(hoje(), -89), hoje(), loja)).filter((x) => x.classe === "A");
    return { texto: `${lista.length} produtos formam a classe A (80% do faturamento dos últimos 90 dias).`, tabela: { colunas: ["Produto", "Participação"], alinharDir: [1], linhas: lista.map((x) => [x.produto.nome, pct(x.part)]) }, links: [["Abrir curva ABC", "relatorios/abc"]] };
  }
  if (/vendedor|vendedora|equipe|comiss/.test(q)) {
    const p = periodo(q, "mes");
    const vs = vendasPeriodo(e, p.de, p.ate, loja).filter((v) => v.canal === "loja");
    const m = new Map<string, number[]>();
    for (const v of vs) { const x = m.get(v.vendedorId) ?? [0, 0]; x[0] += v.total; x[1]++; m.set(v.vendedorId, x); }
    const lista = [...m.entries()].sort((a, b) => b[1][0] - a[1][0]);
    return {
      texto: lista.length ? `Ranking de vendedores ${p.rotulo} ${ondeLoja}. ${nomeVendedor(e, lista[0][0])} lidera com ${brl(lista[0][1][0])}.` : `Sem vendas ${p.rotulo}.`,
      tabela: { colunas: ["Vendedor", "Vendas", "Atendimentos", "Ticket"], alinharDir: [1, 2, 3], linhas: lista.map(([id, [t, n]]) => [nomeVendedor(e, id), brl(t), num(n), brl(t / n)]) },
      links: [["Relatório de vendedores", "relatorios/vendedores"]],
    };
  }
  if (/compar|ano passado|ano anterior|crescimento|cresc/.test(q)) {
    const ym = hoje().slice(0, 7);
    const ymAnt = somaMeses(hoje(), -12).slice(0, 7);
    const dia = Number(hoje().slice(8, 10));
    const atual = faturamentoMensal(e, ym, loja);
    const ant = faturamentoMensal(e, ymAnt, loja);
    const antProporcional = (ant / new Date(Number(ymAnt.slice(0, 4)), Number(ymAnt.slice(5)), 0).getDate()) * dia;
    return {
      texto: `${MESES_LONGOS[Number(ym.slice(5)) - 1].replace(/^./, (c) => c.toUpperCase())} até hoje ${ondeLoja}: ${brl(atual)}. No mesmo mês do ano passado o total foi ${brl(ant)}; proporcional aos ${dia} primeiros dias, cerca de ${brl(antProporcional)} — variação de ${pct(antProporcional ? atual / antProporcional - 1 : 0)}.`,
      links: [["Comparativo ano x ano", "relatorios/comparativo"]],
    };
  }
  if (/ticket/.test(q)) {
    const p = periodo(q, "30");
    const vs = vendasPeriodo(e, p.de, p.ate, loja);
    return { texto: `Ticket médio ${p.rotulo} ${ondeLoja}: ${brl(somaVendas(vs) / Math.max(1, vs.length))}, com ${num(pecas(vs) / Math.max(1, vs.length), 2)} peças por venda (${num(vs.length)} vendas).` };
  }

  // ---------- vendas: total ----------
  if (/vend|fatur|quanto (vendemos|faturamos|entrou)|movimento/.test(q)) {
    const p = periodo(q, "hoje");
    const vs = vendasPeriodo(e, p.de, p.ate, loja);
    const tot = somaVendas(vs);
    const margem = tot ? 1 - custoVendas(e, vs) / tot : 0;
    const r: Resposta = { texto: `${p.rotulo[0].toUpperCase() + p.rotulo.slice(1)} ${ondeLoja}: ${brl(tot)} em ${num(vs.length)} vendas (${num(pecas(vs))} peças), ticket médio de ${brl(tot / Math.max(1, vs.length))} e margem bruta de ${pct(margem)}.` };
    if (/por loja|cada loja|lojas/.test(q) || loja === TODAS) {
      r.tabela = { colunas: ["Loja", "Vendas", "Faturamento", "Ticket"], alinharDir: [1, 2, 3], linhas: e.lojas.map((l) => { const x = vs.filter((v) => v.lojaId === l.id); return [l.nome, num(x.length), brl(somaVendas(x)), brl(somaVendas(x) / Math.max(1, x.length))]; }) };
    }
    if (/categoria/.test(q)) {
      const m = new Map<string, number>();
      for (const v of vs) for (const i of v.itens) { const c = e.produtos.find((p2) => i.sku.startsWith(p2.id + "|"))?.categoria ?? "?"; m.set(c, (m.get(c) ?? 0) + (i.preco - i.desconto) * i.qtd); }
      const l = [...m.entries()].sort((a, b) => b[1] - a[1]);
      r.tabela = { colunas: ["Categoria", "Faturamento"], alinharDir: [1], linhas: l.map(([c, v]) => [c, brl(v)]) };
      r.grafico = { rotulos: l.map((x) => x[0]), valores: l.map((x) => x[1]), nome: "Faturamento" };
    }
    r.links = [["Relatório de vendas", "relatorios/vendas"]];
    return r;
  }

  return {
    texto: "Ainda não sei responder essa. Nesta demonstração eu entendo perguntas sobre vendas (por período, loja, categoria e vendedor), produtos mais vendidos e parados, estoque, crediário, contas a pagar e a receber, saldo e resultado do mês. Experimente uma das sugestões abaixo.",
  };
}
