import type { Cliente, Estado, Lancamento, Parcela, Produto, Venda, ItemVenda, Pagamento, PedidoDigital, Canal } from "./tipos";
import { rng, diaISO, somaDias, somaMeses, diasEntre, gerarCpf, r2 } from "./util";

/** Gera os dados de demonstração de uma rede fictícia de calçados e moda, relativos à data de hoje. */
export const VERSAO = 4;

const LOJAS = [
  { id: "l1", nome: "Loja Centro", cidade: "Londrina", cor: "#257de0" },
  { id: "l2", nome: "Loja Shopping", cidade: "Londrina", cor: "#f47230" },
  { id: "l3", nome: "Loja Maringá", cidade: "Maringá", cor: "#00b894" },
];

const VENDEDORES = [
  ["v1", "Ana Paula", "l1"], ["v2", "Rogério", "l1"], ["v3", "Camila", "l1"],
  ["v4", "Juliana", "l2"], ["v5", "Thiago", "l2"], ["v6", "Fernanda", "l2"],
  ["v7", "Marcos", "l3"], ["v8", "Patrícia", "l3"], ["v9", "Loja virtual", "l1"],
] as const;

const NUM_CALC = ["34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44"];
const NUM_FEM = ["33", "34", "35", "36", "37", "38", "39"];
const NUM_MASC = ["38", "39", "40", "41", "42", "43", "44"];
const ROUPA = ["P", "M", "G", "GG"];
const JEANS = ["36", "38", "40", "42", "44", "46"];

// nome, categoria, marca, preço, cores, tamanhos, popularidade
const CATALOGO: [string, string, string, number, string[], string[], number][] = [
  ["Tênis Corrida Vento", "Tênis", "Avanti", 299.9, ["Preto", "Branco", "Azul"], NUM_CALC, 10],
  ["Tênis Casual Urbano", "Tênis", "Avanti", 249.9, ["Branco", "Preto", "Bege"], NUM_CALC, 9],
  ["Tênis Infantil Luz", "Tênis", "Pimpo", 159.9, ["Rosa", "Azul", "Branco"], ["24", "26", "28", "30", "32"], 6],
  ["Tênis Skate Rua", "Tênis", "Raio", 219.9, ["Preto", "Vinho"], NUM_CALC, 5],
  ["Tênis Treino Flex", "Tênis", "Raio", 279.9, ["Cinza", "Preto"], NUM_CALC, 7],
  ["Sapatênis Couro", "Sapatênis", "Mestre", 229.9, ["Marrom", "Preto"], NUM_MASC, 6],
  ["Sapato Social Oxford", "Sapato", "Mestre", 329.9, ["Preto", "Café"], NUM_MASC, 4],
  ["Mocassim Drive", "Sapato", "Mestre", 269.9, ["Caramelo", "Azul"], NUM_MASC, 3],
  ["Scarpin Salto Fino", "Sapato", "Bella Pé", 199.9, ["Nude", "Preto", "Vermelho"], NUM_FEM, 5],
  ["Sapatilha Bico Fino", "Sapato", "Bella Pé", 129.9, ["Preto", "Caramelo", "Off white"], NUM_FEM, 8],
  ["Sandália Rasteira Trança", "Sandália", "Bella Pé", 119.9, ["Dourado", "Caramelo", "Preto"], NUM_FEM, 9],
  ["Sandália Salto Bloco", "Sandália", "Bella Pé", 189.9, ["Nude", "Preto"], NUM_FEM, 6],
  ["Sandália Plataforma", "Sandália", "Solare", 169.9, ["Branco", "Preto"], NUM_FEM, 5],
  ["Papete Conforto", "Sandália", "Solare", 139.9, ["Preto", "Verde"], NUM_CALC, 4],
  ["Chinelo Slide", "Chinelo", "Solare", 59.9, ["Preto", "Branco", "Azul"], ["35/36", "37/38", "39/40", "41/42", "43/44"], 10],
  ["Chinelo Tira Larga", "Chinelo", "Solare", 49.9, ["Preto", "Rosa"], ["35/36", "37/38", "39/40", "41/42"], 7],
  ["Bota Cano Curto", "Bota", "Trilha", 349.9, ["Preto", "Caramelo"], NUM_FEM, 4],
  ["Bota Coturno", "Bota", "Trilha", 389.9, ["Preto"], NUM_CALC, 3],
  ["Bota Montaria", "Bota", "Trilha", 459.9, ["Café"], NUM_FEM, 0],
  ["Galocha Chuva", "Bota", "Pimpo", 99.9, ["Amarelo", "Azul"], ["24", "26", "28", "30"], 0],
  ["Camiseta Básica", "Roupa", "Linho & Co", 59.9, ["Branco", "Preto", "Mescla"], ROUPA, 9],
  ["Camiseta Estampada", "Roupa", "Linho & Co", 79.9, ["Off white", "Preto"], ROUPA, 6],
  ["Camisa Polo", "Roupa", "Linho & Co", 119.9, ["Azul", "Branco", "Verde"], ROUPA, 5],
  ["Calça Jeans Reta", "Roupa", "Índigo", 179.9, ["Azul claro", "Azul escuro"], JEANS, 7],
  ["Calça Jeans Skinny", "Roupa", "Índigo", 169.9, ["Azul escuro", "Preto"], JEANS, 6],
  ["Bermuda Sarja", "Roupa", "Índigo", 119.9, ["Bege", "Azul"], JEANS, 5],
  ["Vestido Midi Floral", "Roupa", "Linho & Co", 199.9, ["Floral azul", "Floral rosa"], ROUPA, 5],
  ["Jaqueta Jeans", "Roupa", "Índigo", 259.9, ["Azul"], ROUPA, 2],
  ["Moletom Capuz", "Roupa", "Linho & Co", 189.9, ["Cinza", "Preto"], ROUPA, 0],
  ["Bolsa Tiracolo", "Acessório", "Bella Pé", 149.9, ["Preto", "Caramelo"], ["U"], 6],
  ["Mochila Urbana", "Acessório", "Raio", 179.9, ["Preto", "Cinza"], ["U"], 4],
  ["Cinto Couro", "Acessório", "Mestre", 89.9, ["Preto", "Marrom"], ["90", "100", "110"], 4],
  ["Meia Cano Médio (3 pares)", "Acessório", "Avanti", 39.9, ["Branco", "Preto"], ["34-38", "39-43"], 9],
  ["Carteira Couro", "Acessório", "Mestre", 99.9, ["Preto", "Café"], ["U"], 3],
  ["Palmilha Gel", "Acessório", "Avanti", 49.9, ["Azul"], ["P", "M", "G"], 0],
  ["Óculos de Sol Aviador", "Acessório", "Solare", 129.9, ["Dourado", "Preto"], ["U"], 2],
];

const NOMES = ["Maria", "José", "Ana", "João", "Francisca", "Antônio", "Adriana", "Carlos", "Juliana", "Paulo", "Márcia", "Pedro", "Aline", "Lucas", "Sandra", "Luiz", "Camila", "Marcos", "Patrícia", "Rafael", "Fernanda", "Daniel", "Letícia", "Bruno", "Vanessa", "Eduardo", "Simone", "Felipe", "Cristina", "Gustavo", "Renata", "Rodrigo", "Tatiane", "Diego", "Larissa", "Vinícius", "Bianca", "Leandro", "Priscila", "Mateus"];
const SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes", "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes", "Soares", "Fernandes", "Vieira", "Barbosa", "Rocha", "Dias", "Nascimento", "Andrade", "Moreira", "Nunes", "Marques", "Machado", "Mendes", "Freitas"];
const CIDADES = ["Londrina", "Londrina", "Londrina", "Maringá", "Maringá", "Cambé", "Ibiporã", "Rolândia", "Sarandi", "Arapongas"];

export const sku = (p: string, cor: string, tam: string) => `${p}|${cor}|${tam}`;
export const partesSku = (s: string) => {
  const [produtoId, cor, tam] = s.split("|");
  return { produtoId, cor, tam };
};

export function gerarSemente(): Estado {
  const R = rng(20261205);
  const hojeDia = diaISO(new Date());
  const agora = new Date();
  const inicioHist = somaMeses(hojeDia.slice(0, 8) + "01", -4); // dia 1 de 4 meses atrás

  // ---------- produtos ----------
  const produtos: Produto[] = CATALOGO.map(([nome, categoria, marca, preco, cores, tamanhos], i) => {
    const custo = r2(preco * (0.42 + R.f() * 0.12));
    const grade = cores.length * tamanhos.length;
    const colecao = categoria === "Bota" || nome.includes("Moletom") || nome.includes("Jaqueta") ? "Inverno 2026" : R.chance(0.5) ? "Verão 2026" : "Permanente";
    return {
      id: `p${i + 1}`,
      ref: `${categoria.slice(0, 3).toUpperCase()}-${String(1000 + i * 7)}`,
      nome, categoria, marca, colecao, custo, preco,
      cores, tamanhos,
      estoqueMin: Math.max(3, Math.round(grade * 0.6)),
      estoqueMax: Math.max(8, Math.round(grade * 2.2)),
      ncm: categoria === "Roupa" ? "6109.10.00" : categoria === "Acessório" ? "4202.22.10" : "6403.99.90",
      publicado: R.chance(0.75),
      ativo: true,
      criadoEm: somaDias(inicioHist, -R.int(60, 400)),
    };
  });
  const pop = CATALOGO.map((c) => c[6]);
  const pesoTotal = pop.reduce((a, b) => a + b, 0);
  const escolheProduto = () => {
    let x = R.f() * pesoTotal;
    for (let i = 0; i < produtos.length; i++) { x -= pop[i]; if (x <= 0) return produtos[i]; }
    return produtos[0];
  };
  // tamanhos do meio vendem mais
  const escolheTam = (t: string[]) => {
    if (t.length < 3) return R.pick(t);
    const m = (t.length - 1) / 2;
    const i = Math.round(m + (R.f() + R.f() + R.f() - 1.5) * m * 0.9);
    return t[Math.min(t.length - 1, Math.max(0, i))];
  };

  // ---------- clientes ----------
  const clientes: Cliente[] = Array.from({ length: 96 }, (_, i) => {
    const nome = `${R.pick(NOMES)} ${R.pick(SOBRENOMES)}${R.chance(0.4) ? " " + R.pick(SOBRENOMES) : ""}`;
    const ano = R.int(1962, 2004);
    return {
      id: `c${i + 1}`,
      nome,
      cpf: gerarCpf(R.f),
      telefone: `(43) 9${R.int(8000, 9999)}-${R.int(1000, 9999)}`,
      cidade: R.pick(CIDADES),
      nascimento: `${ano}-${String(R.int(1, 12)).padStart(2, "0")}-${String(R.int(1, 28)).padStart(2, "0")}`,
      limite: R.pick([300, 500, 800, 1000, 1500, 2000]),
      criadoEm: somaDias(inicioHist, -R.int(10, 900)),
    };
  });
  const maus = new Set(clientes.filter(() => R.chance(0.07)).map((c) => c.id));

  // ---------- vendas ----------
  const vendas: Venda[] = [];
  const parcelas: Parcela[] = [];
  const digitais: PedidoDigital[] = [];
  const totalDias = diasEntre(inicioHist, hojeDia);
  let numVenda = 1000, nfce = 5000;
  const vendDaLoja = (l: string) => VENDEDORES.filter((v) => v[2] === l && v[0] !== "v9").map((v) => v[0]);
  // recebíveis agregados por dia: [dia, conta, tipo] -> valor
  const receb = new Map<string, number>();
  const somaReceb = (dia: string, conta: string, desc: string, v: number) => {
    const k = `${dia}#${conta}#${desc}`;
    receb.set(k, (receb.get(k) ?? 0) + v);
  };
  const parados = new Set(produtos.filter((_, i) => pop[i] === 0).map((p) => p.id));

  for (let d = 0; d <= totalDias; d++) {
    const dia = somaDias(inicioHist, d);
    const dt = new Date(dia + "T12:00:00");
    const dow = dt.getDay();
    const ehHoje = dia === hojeDia;
    const fatorMes = [1.15, 0.85, 0.9, 0.95, 1.2, 1.05, 0.95, 1.0, 0.95, 1.0, 1.15, 1.45][dt.getMonth()];
    for (const loja of LOJAS) {
      if (dow === 0 && loja.id !== "l2") continue;
      const base = loja.id === "l2" ? 11 : loja.id === "l1" ? 9 : 7;
      const fdow = [0.7, 0.8, 0.85, 0.9, 1, 1.15, 1.45][dow];
      let n = Math.round(base * fdow * fatorMes * (0.75 + R.f() * 0.5));
      const horaFim = ehHoje ? agora.getHours() + agora.getMinutes() / 60 : 20;
      if (ehHoje) n = Math.round(n * Math.max(0, Math.min(1, (horaFim - 9) / 11)));
      const horas = Array.from({ length: n }, () => 9 + R.f() * (Math.min(20, horaFim) - 9)).sort((a, b) => a - b);
      for (const h of horas) {
        const itens: ItemVenda[] = [];
        const qItens = R.chance(0.62) ? 1 : R.chance(0.7) ? 2 : 3;
        for (let k = 0; k < qItens; k++) {
          let p = escolheProduto();
          // produtos encalhados só venderam no começo do histórico
          if (parados.has(p.id) && d > 12) p = produtos[0];
          const desconto = R.chance(0.15) ? r2(p.preco * R.pick([0.05, 0.1])) : 0;
          itens.push({ sku: sku(p.id, R.pick(p.cores), escolheTam(p.tamanhos)), qtd: 1, preco: p.preco, desconto });
        }
        if (d <= 12 && R.chance(0.05)) {
          const p = produtos.find((x) => parados.has(x.id) && R.chance(0.3)) ?? produtos[18];
          itens.push({ sku: sku(p.id, p.cores[0], p.tamanhos[0]), qtd: 1, preco: p.preco, desconto: 0 });
        }
        const total = r2(itens.reduce((s, i) => s + (i.preco - i.desconto) * i.qtd, 0));
        const x = R.f();
        let pag: Pagamento;
        let clienteId: string | undefined = R.chance(0.45) ? R.pick(clientes).id : undefined;
        if (x < 0.12) pag = { forma: "dinheiro", valor: total };
        else if (x < 0.3) pag = { forma: "debito", valor: total };
        else if (x < 0.63) pag = { forma: "credito", valor: total, parcelas: total > 150 ? R.int(1, 5) : 1 };
        else if (x < 0.88) pag = { forma: "pix", valor: total };
        else { clienteId = clienteId ?? R.pick(clientes).id; pag = { forma: "crediario", valor: total, parcelas: R.int(2, 5) }; }
        const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
        const data = `${dia}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
        const v: Venda = {
          id: `v${numVenda}`, numero: numVenda++, data, lojaId: loja.id,
          vendedorId: R.pick(vendDaLoja(loja.id)), clienteId, itens, desconto: 0, total,
          pagamentos: [pag], canal: "loja", nota: { tipo: "NFC-e", numero: nfce++, status: "autorizada" },
        };
        vendas.push(v);
        financeiroDaVenda(v, dia);
      }
    }
    // vendas digitais do dia
    const nDig = R.int(0, 3);
    for (let k = 0; k < nDig; k++) {
      const canal: Exclude<Canal, "loja"> = R.pick(["site", "marketplace", "marketplace", "social"] as const);
      const p = escolheProduto();
      const it = { sku: sku(p.id, R.pick(p.cores), escolheTam(p.tamanhos)), qtd: 1, preco: p.preco };
      const frete = canal === "social" ? 0 : R.pick([0, 19.9, 24.9]);
      const total = r2(it.preco + frete);
      const recente = totalDias - d;
      const status = recente === 0 ? "novo" : recente === 1 ? R.pick(["novo", "faturado"] as const) : recente <= 4 ? R.pick(["faturado", "expedido", "expedido"] as const) : "entregue";
      const pd: PedidoDigital = {
        id: `d${digitais.length + 1}`, numero: `${canal === "site" ? "LV" : canal === "social" ? "SC" : "MK"}-${20000 + digitais.length}`,
        canal, origem: canal === "site" ? "Loja virtual" : canal === "social" ? "Catálogo WhatsApp/Instagram" : R.pick(["Marketplace Shopping Online", "Marketplace Mercado Central"]),
        cliente: `${R.pick(NOMES)} ${R.pick(SOBRENOMES)}`, cidade: R.pick(["Curitiba", "São Paulo", "Londrina", "Campinas", "Florianópolis", "Goiânia", "Porto Alegre"]),
        itens: [it], frete, total, status, criadoEm: `${dia}T${String(R.int(0, 23)).padStart(2, "0")}:${String(R.int(10, 59))}:00`,
        rastreio: status === "expedido" || status === "entregue" ? `BR${R.int(100000000, 999999999)}` : undefined,
      };
      if (status !== "novo") {
        const v: Venda = {
          id: `v${numVenda}`, numero: numVenda++, data: pd.criadoEm, lojaId: "l1", vendedorId: "v9",
          itens: [{ ...it, desconto: 0 }], desconto: 0, total: it.preco, pagamentos: [{ forma: canal === "social" ? "pix" : "link", valor: it.preco }],
          canal, nota: { tipo: "NF-e", numero: 0, status: "autorizada" },
        };
        vendas.push(v);
        pd.vendaId = v.id;
        somaReceb(somaDias(dia, canal === "marketplace" ? 14 : 1), "b2", canal === "marketplace" ? "Repasse marketplaces" : "Recebimentos online", it.preco * (canal === "marketplace" ? 0.84 : 0.97));
      }
      digitais.push(pd);
    }
  }
  vendas.sort((a, b) => a.data.localeCompare(b.data));

  function financeiroDaVenda(v: Venda, dia: string) {
    for (const p of v.pagamentos) {
      if (p.forma === "dinheiro") somaReceb(dia, "cx", "Vendas em dinheiro", p.valor);
      else if (p.forma === "pix") somaReceb(dia, "b1", "Vendas no Pix", p.valor);
      else if (p.forma === "debito") somaReceb(somaDias(dia, 1), "b1", "Recebíveis de débito", p.valor * 0.985);
      else if (p.forma === "credito") {
        const n = p.parcelas ?? 1;
        for (let i = 1; i <= n; i++) somaReceb(somaDias(dia, 30 * i), "b1", "Recebíveis de crédito", (p.valor / n) * (n > 1 ? 0.962 : 0.969));
      } else if (p.forma === "crediario" && v.clienteId) {
        const n = p.parcelas ?? 1;
        const val = r2(p.valor / n);
        for (let i = 1; i <= n; i++) {
          const venc = somaMeses(dia, i);
          const parc: Parcela = { id: `pa${parcelas.length + 1}`, vendaId: v.id, clienteId: v.clienteId, lojaId: v.lojaId, n: i, de: n, valor: i === n ? r2(p.valor - val * (n - 1)) : val, vencimento: venc };
          const atraso = diasEntre(venc, hojeDia);
          const probPaga = maus.has(v.clienteId) ? 0.35 : 0.975;
          if (atraso > 0 && R.chance(probPaga)) {
            const pagoEm = somaDias(venc, R.int(-5, 6));
            if (pagoEm <= hojeDia) { parc.pagoEm = pagoEm; parc.valorPago = parc.valor; somaReceb(pagoEm, "cx", "Recebimento de crediário", parc.valor); }
          }
          parcelas.push(parc);
        }
      }
    }
  }

  // numeração das NF-e de vendas digitais
  let nfe = 800;
  for (const v of vendas) if (v.nota.tipo === "NF-e") v.nota.numero = nfe++;

  // ---------- financeiro ----------
  const lancamentos: Lancamento[] = [];
  let lid = 1;
  for (const [k, valor] of receb) {
    const [dia, conta, desc] = k.split("#");
    lancamentos.push({
      id: `f${lid++}`, tipo: "receber", descricao: desc, categoria: desc.includes("crediário") ? "Crediário" : "Vendas",
      valor: r2(valor), vencimento: dia, pagoEm: dia <= hojeDia && !(dia === hojeDia && desc.startsWith("Recebíveis")) ? dia : undefined,
      contaId: conta, lojaId: "l1", origem: "vendas",
    });
  }
  const fixas: [string, string, number, number, string][] = [
    // descrição, categoria, valor, dia do mês, loja
    ["Aluguel Loja Centro", "Ocupação", 7800, 5, "l1"], ["Aluguel Loja Shopping", "Ocupação", 14500, 5, "l2"], ["Condomínio e fundo de promoção", "Ocupação", 3900, 10, "l2"],
    ["Aluguel Loja Maringá", "Ocupação", 6200, 5, "l3"], ["Folha de pagamento", "Pessoal", 38500, 5, "l1"], ["Encargos (FGTS/INSS)", "Pessoal", 9800, 20, "l1"],
    ["Energia elétrica", "Despesas gerais", 2650, 15, "l1"], ["Internet e telefonia", "Despesas gerais", 690, 12, "l1"], ["Sistema de gestão", "Despesas gerais", 890, 10, "l1"],
    ["Marketing e anúncios", "Marketing", 3500, 25, "l1"], ["Contabilidade", "Despesas gerais", 1450, 10, "l1"], ["Simples Nacional (DAS)", "Impostos", 0, 20, "l1"],
  ];
  const fatMes = (ym: string) => vendas.filter((v) => v.data.startsWith(ym)).reduce((s, v) => s + v.total, 0);
  for (let m = -4; m <= 2; m++) {
    const ref = somaMeses(hojeDia.slice(0, 8) + "01", m);
    for (const [desc, cat, val, diaMes, loja] of fixas) {
      const venc = ref.slice(0, 8) + String(diaMes).padStart(2, "0");
      if (venc < inicioHist) continue;
      let valor = val * (0.97 + R.f() * 0.06);
      if (desc.startsWith("Simples")) {
        const ant = somaMeses(ref, -1).slice(0, 7);
        valor = (fatMes(ant) || 300000) * 0.068;
      }
      const vencido = venc < hojeDia;
      lancamentos.push({
        id: `f${lid++}`, tipo: "pagar", descricao: desc, categoria: cat, valor: r2(valor), vencimento: venc,
        pagoEm: vencido && !(desc.startsWith("Energia") && m === 0) ? venc : undefined,
        contaId: R.pick(["b1", "b2"]), lojaId: loja,
      });
    }
  }

  // ---------- fornecedores e compras ----------
  const fornecedores = [
    { id: "fo1", nome: "Avanti Calçados Esportivos Ltda", cnpj: "12.345.678/0001-90", prazo: 12, cidade: "Novo Hamburgo/RS" },
    { id: "fo2", nome: "Bella Pé Indústria de Calçados", cnpj: "23.456.789/0001-01", prazo: 10, cidade: "Franca/SP" },
    { id: "fo3", nome: "Índigo Confecções", cnpj: "34.567.890/0001-12", prazo: 7, cidade: "Maringá/PR" },
    { id: "fo4", nome: "Solare Distribuidora", cnpj: "45.678.901/0001-23", prazo: 5, cidade: "São Paulo/SP" },
    { id: "fo5", nome: "Mestre Couros", cnpj: "56.789.012/0001-34", prazo: 15, cidade: "Birigui/SP" },
  ];
  // compras de mercadoria: cerca de 45% do faturamento, em duplicatas 30/60/90
  const fatMedioMes = vendas.reduce((s, v) => s + v.total, 0) / Math.max(1, totalDias / 30);
  for (let m = -5; m <= 0; m++) {
    const nCompras = 3;
    for (let i = 0; i < nCompras; i++) {
      const base = somaDias(somaMeses(hojeDia, m), -R.int(0, 27));
      if (base > hojeDia) continue;
      const total = r2((fatMedioMes * 0.45) / nCompras * (0.8 + R.f() * 0.4));
      const f = R.pick(fornecedores);
      for (let p = 1; p <= 3; p++) {
        const venc = somaDias(base, 30 * p);
        lancamentos.push({
          id: `f${lid++}`, tipo: "pagar", descricao: `${f.nome.split(" ")[0]} – duplicata ${p}/3`, categoria: "Fornecedores",
          valor: r2(total / 3), vencimento: venc, pagoEm: venc < hojeDia && R.chance(0.96) ? venc : undefined, contaId: "b2", lojaId: "l1", origem: "compra",
        });
      }
    }
  }

  // ---------- estoque ----------
  const estoque: Estado["estoque"] = {};
  for (const l of LOJAS) {
    estoque[l.id] = {};
    for (const [i, p] of produtos.entries()) {
      const forte = pop[i] / 10;
      const ruptura = R.chance(0.08); // produto abaixo do mínimo nessa loja
      for (const c of p.cores) for (const t of p.tamanhos) {
        let q = Math.round(R.f() * (1 + forte * 4));
        if (ruptura) q = R.chance(0.7) ? 0 : 1;
        if (pop[i] === 0) q = R.int(2, 6); // encalhado: tem estoque e não gira
        estoque[l.id][sku(p.id, c, t)] = q;
      }
    }
  }

  // ---------- histórico mensal (antes do detalhado) ----------
  const historicoMensal: Estado["historicoMensal"] = {};
  const fatMed = { l1: 9 * 26 * 260, l2: 11 * 30 * 260, l3: 7 * 26 * 250 } as Record<string, number>;
  for (let m = 1; m <= 24; m++) {
    const ym = somaMeses(inicioHist, -m).slice(0, 7);
    const mes = Number(ym.slice(5, 7)) - 1;
    const f = [1.15, 0.85, 0.9, 0.95, 1.2, 1.05, 0.95, 1.0, 0.95, 1.0, 1.15, 1.45][mes] * (m > 12 ? 0.88 : 0.95);
    historicoMensal[ym] = LOJAS.map((l) => r2(fatMed[l.id] * f * (0.9 + R.f() * 0.2)));
  }

  // saldos iniciais para que o saldo atual fique positivo e plausível
  const contas = [
    { id: "cx", nome: "Caixa das lojas", tipo: "caixa" as const, saldoInicial: 6500 },
    { id: "b1", nome: "Banco Horizonte", tipo: "banco" as const, saldoInicial: 0 },
    { id: "b2", nome: "Banco Cooperativo", tipo: "banco" as const, saldoInicial: 0 },
    { id: "b3", nome: "Conta digital", tipo: "digital" as const, saldoInicial: 18000 },
  ];
  const mov = (c: string) => lancamentos.filter((l) => l.contaId === c && l.pagoEm).reduce((s, l) => s + (l.tipo === "receber" ? l.valor : -l.valor), 0);
  const alvo: Record<string, number> = { cx: 8400, b1: 96000, b2: 41000, b3: 18000 };
  for (const c of contas) c.saldoInicial = r2(alvo[c.id] - mov(c.id));

  const ultimaNfce = nfce;
  return {
    versao: VERSAO,
    geradoEm: hojeDia,
    empresa: { nome: "Passo Leve Calçados e Moda", cnpj: "11.222.333/0001-81" },
    lojas: LOJAS,
    vendedores: VENDEDORES.map(([id, nome, lojaId]) => ({ id, nome, lojaId, comissao: id === "v9" ? 0 : 0.03, ativo: true })),
    produtos, estoque, defeitos: { l1: {}, l2: {}, l3: {} },
    clientes, vendas, parcelas, contas, lancamentos,
    notas: [], vales: [], trocas: [], fornecedores,
    compras: [
      { id: "oc1", numero: 301, fornecedorId: "fo1", lojaId: "l1", status: "aberto", criadoEm: somaDias(hojeDia, -6), previsao: somaDias(hojeDia, 4), parcelas: 3,
        itens: produtos[0].tamanhos.slice(2, 8).map((t) => ({ sku: sku("p1", "Preto", t), qtd: 3, custo: produtos[0].custo })) },
    ],
    transferencias: [], digitais, links: [],
    historicoMensal,
    seq: { venda: numVenda, nfce: ultimaNfce, nfe, compra: 302, digital: 20000 + digitais.length },
    fiscal: { contingencia: false, serie: 1 },
  };
}
