/**
 * Plataforma Ápice: dados internos do estúdio (leads, projetos de clientes e financeiro).
 * Os dados ficam no Postgres do back-end próprio (servidor/plataforma.ts). Este arquivo é
 * usado pelo site e pelo servidor: tipos, validação, conversão para as colunas do banco
 * e indicadores do painel.
 */

export const ETAPAS = ["novo", "contato", "proposta", "fechado", "perdido"] as const;
export type Etapa = (typeof ETAPAS)[number];
export const NOME_ETAPA: Record<Etapa, string> = {
  novo: "Novo",
  contato: "Em contato",
  proposta: "Proposta enviada",
  fechado: "Fechado",
  perdido: "Perdido",
};

export const STATUS = ["planejamento", "desenvolvimento", "revisao", "entregue", "pausado"] as const;
export type Status = (typeof STATUS)[number];
export const NOME_STATUS: Record<Status, string> = {
  planejamento: "Planejamento",
  desenvolvimento: "Desenvolvimento",
  revisao: "Revisão do cliente",
  entregue: "Entregue",
  pausado: "Pausado",
};

export const EQUIPE = ["Lahel", "Bruno", "Kenni"] as const;
export const SERVICOS = ["Site", "Landing page", "Sistema", "Loja virtual", "App", "Manutenção", "Outro"] as const;

export type Lead = {
  id: string;
  nome: string;
  empresa: string;
  contato: string;
  servico: string;
  valor: number;
  etapa: Etapa;
  notas: string;
  criadoEm: string; // AAAA-MM-DD
};

export type Projeto = {
  id: string;
  nome: string;
  cliente: string;
  servico: string;
  status: Status;
  progresso: number; // 0 a 100
  valor: number;
  prazo: string; // AAAA-MM-DD ou ""
  responsavel: string;
  notas: string;
};

export type Lancamento = {
  id: string;
  tipo: "receita" | "despesa";
  descricao: string;
  categoria: string;
  valor: number;
  data: string; // AAAA-MM-DD
};

export type Estado = { versao: 1; leads: Lead[]; projetos: Projeto[]; lancamentos: Lancamento[] };

export const VAZIO: Estado = { versao: 1, leads: [], projetos: [], lancamentos: [] };

/** Onde a versão antiga (só no navegador) guardava os dados. */
const CHAVE_LOCAL = "lbk-admin-dados";

export function novoId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function hojeISO(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatarMoeda = (v: number) => moeda.format(Number.isFinite(v) ? v : 0);
export function formatarData(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

// ---------- validação (usada ao carregar e ao importar backup) ----------

const texto = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const numero = (v: unknown, min = 0, max = 1e10) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
const data = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const umDe = <T extends string>(v: unknown, lista: readonly T[], padrao: T): T =>
  lista.includes(v as T) ? (v as T) : padrao;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ehUUID = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const id = (v: unknown) => (ehUUID(v) ? v.toLowerCase() : novoId());
const lista = (v: unknown) => (Array.isArray(v) ? v.slice(0, 5000) : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Confere e limpa qualquer coisa que venha de fora (banco, API, navegador ou arquivo de backup). */
export function validarEstado(bruto: unknown): Estado {
  const b = obj(bruto);
  return {
    versao: 1,
    leads: lista(b.leads).map((x) => {
      const l = obj(x);
      return {
        id: id(l.id),
        nome: texto(l.nome, 120),
        empresa: texto(l.empresa, 120),
        contato: texto(l.contato, 120),
        servico: texto(l.servico, 60),
        valor: numero(l.valor),
        etapa: umDe(l.etapa, ETAPAS, "novo"),
        notas: texto(l.notas, 2000),
        criadoEm: data(l.criadoEm) || hojeISO(),
      };
    }),
    projetos: lista(b.projetos).map((x) => {
      const p = obj(x);
      return {
        id: id(p.id),
        nome: texto(p.nome, 120),
        cliente: texto(p.cliente, 120),
        servico: texto(p.servico, 60),
        status: umDe(p.status, STATUS, "planejamento"),
        progresso: Math.round(numero(p.progresso, 0, 100)),
        valor: numero(p.valor),
        prazo: data(p.prazo),
        responsavel: texto(p.responsavel, 60),
        notas: texto(p.notas, 2000),
      };
    }),
    lancamentos: lista(b.lancamentos).map((x) => {
      const f = obj(x);
      return {
        id: id(f.id),
        tipo: f.tipo === "despesa" ? "despesa" : "receita",
        descricao: texto(f.descricao, 160),
        categoria: texto(f.categoria, 60),
        valor: numero(f.valor),
        data: data(f.data) || hojeISO(),
      } satisfies Lancamento;
    }),
  };
}

/** Dados da versão antiga, guardados só neste navegador (para enviar ao banco). */
export function lerDadosLocais(): Estado | null {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL);
    if (!bruto) return null;
    const e = validarEstado(JSON.parse(bruto));
    return e.leads.length || e.projetos.length || e.lancamentos.length ? e : null;
  } catch {
    return null;
  }
}

export function esquecerDadosLocais(): void {
  try { localStorage.removeItem(CHAVE_LOCAL); } catch { /* ok */ }
}

// ---------- conversão para as colunas do banco ----------

export const TABELAS = ["leads", "projetos", "lancamentos"] as const;
export type Tabela = (typeof TABELAS)[number];
export type ItemDe<T extends Tabela> = Estado[T][number];

/** Colunas gravadas pela aplicação em cada tabela, na ordem do INSERT. */
export const COLUNAS: Record<Tabela, readonly string[]> = {
  leads: ["id", "nome", "empresa", "contato", "servico", "valor", "etapa", "notas", "criado_em"],
  projetos: ["id", "nome", "cliente", "servico", "status", "progresso", "valor", "prazo", "responsavel", "notas"],
  lancamentos: ["id", "tipo", "descricao", "categoria", "valor", "data"],
};

/** Item da tela → linha do Postgres (snake_case; prazo vazio vira null). */
export function paraLinha<T extends Tabela>(tabela: T, item: ItemDe<T>): Record<string, unknown> {
  if (tabela === "leads") {
    const { criadoEm, ...resto } = item as Lead;
    return { ...resto, criado_em: criadoEm };
  }
  if (tabela === "projetos") {
    const p = item as Projeto;
    return { ...p, prazo: p.prazo || null };
  }
  return { ...(item as Lancamento) };
}

/** Linhas do Postgres → estado validado da tela. */
export function deLinhas(l: { leads?: unknown; projetos?: unknown; lancamentos?: unknown }): Estado {
  const lista = (v: unknown) => (Array.isArray(v) ? v : []);
  return validarEstado({
    leads: lista(l.leads).map((x) => ({ ...obj(x), criadoEm: obj(x).criado_em })),
    projetos: lista(l.projetos),
    lancamentos: lista(l.lancamentos),
  });
}

/** Valida um único item vindo de fora, já com o id da URL. */
export function validarItem<T extends Tabela>(tabela: T, item: unknown, id: string): ItemDe<T> | null {
  const e = validarEstado({ [tabela]: [{ ...obj(item), id }] });
  return (e[tabela][0] as ItemDe<T> | undefined) ?? null;
}

// ---------- indicadores ----------

export type Resumo = {
  leadsAbertos: number;
  valorPipeline: number;
  conversao: number | null; // fechados / (fechados + perdidos)
  projetosAtivos: number;
  projetosAtrasados: number;
  receitaMes: number;
  despesaMes: number;
  saldoTotal: number;
  meses: { mes: string; receita: number; despesa: number }[]; // últimos 6, do mais antigo ao atual
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function atrasado(p: Projeto, hoje: string): boolean {
  return p.status !== "entregue" && p.status !== "pausado" && p.prazo !== "" && p.prazo < hoje;
}

export function resumir(e: Estado, hoje = hojeISO()): Resumo {
  const abertos = e.leads.filter((l) => l.etapa !== "fechado" && l.etapa !== "perdido");
  const fechados = e.leads.filter((l) => l.etapa === "fechado").length;
  const perdidos = e.leads.filter((l) => l.etapa === "perdido").length;
  const mesAtual = hoje.slice(0, 7);

  const [a = 2000, m = 1] = hoje.split("-").map(Number);
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(a, m - 1 - (5 - i), 1);
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { chave, mes: MESES[d.getMonth()] ?? "", receita: 0, despesa: 0 };
  });

  let receitaMes = 0, despesaMes = 0, saldoTotal = 0;
  for (const f of e.lancamentos) {
    const sinal = f.tipo === "receita" ? 1 : -1;
    saldoTotal += sinal * f.valor;
    if (f.data.startsWith(mesAtual)) f.tipo === "receita" ? (receitaMes += f.valor) : (despesaMes += f.valor);
    const alvo = meses.find((x) => f.data.startsWith(x.chave));
    if (alvo) alvo[f.tipo] += f.valor;
  }

  return {
    leadsAbertos: abertos.length,
    valorPipeline: abertos.reduce((s, l) => s + l.valor, 0),
    conversao: fechados + perdidos > 0 ? fechados / (fechados + perdidos) : null,
    projetosAtivos: e.projetos.filter((p) => p.status !== "entregue" && p.status !== "pausado").length,
    projetosAtrasados: e.projetos.filter((p) => atrasado(p, hoje)).length,
    receitaMes,
    despesaMes,
    saldoTotal,
    meses: meses.map(({ mes, receita, despesa }) => ({ mes, receita, despesa })),
  };
}

/** Lead fechado vira projeto, já com cliente, serviço e valor preenchidos. */
export function projetoDoLead(l: Lead): Projeto {
  return {
    id: novoId(),
    nome: l.servico ? `${l.servico} · ${l.empresa || l.nome}` : l.empresa || l.nome,
    cliente: l.empresa || l.nome,
    servico: l.servico,
    status: "planejamento",
    progresso: 0,
    valor: l.valor,
    prazo: "",
    responsavel: "",
    notas: l.notas,
  };
}

/** Dados de exemplo para conhecer a plataforma (podem ser apagados em Configurações). */
export function exemplo(hoje = hojeISO()): Estado {
  const [a = 2000, m = 1] = hoje.split("-").map(Number);
  const dia = (mesesAtras: number, d: number) => hojeISO(new Date(a, m - 1 - mesesAtras, d));
  const emDias = (n: number) => { const d = new Date(hoje + "T12:00:00"); d.setDate(d.getDate() + n); return hojeISO(d); };
  const lead = (nome: string, empresa: string, servico: string, valor: number, etapa: Etapa): Lead =>
    ({ id: novoId(), nome, empresa, contato: "", servico, valor, etapa, notas: "", criadoEm: hoje });
  const proj = (nome: string, cliente: string, servico: string, status: Status, progresso: number, valor: number, prazo: string, responsavel: string): Projeto =>
    ({ id: novoId(), nome, cliente, servico, status, progresso, valor, prazo, responsavel, notas: "" });
  const lanc = (tipo: Lancamento["tipo"], descricao: string, categoria: string, valor: number, d: string): Lancamento =>
    ({ id: novoId(), tipo, descricao, categoria, valor, data: d });
  return {
    versao: 1,
    leads: [
      lead("Marina", "Clínica Sorriso", "Site", 3500, "novo"),
      lead("Rafael", "Auto Peças Rota", "Loja virtual", 9000, "contato"),
      lead("Paula", "Studio Pilates Ar", "Landing page", 1800, "proposta"),
      lead("Jonas", "Transportes JN", "Sistema", 24000, "proposta"),
      lead("Clara", "Café Moinho", "Site", 2800, "fechado"),
      lead("Tiago", "Ótica Visão", "Landing page", 1500, "perdido"),
    ],
    projetos: [
      proj("Site institucional", "Café Moinho", "Site", "desenvolvimento", 60, 2800, emDias(12), "Lahel"),
      proj("Painel de frota", "Transportes JN", "Sistema", "planejamento", 10, 24000, emDias(60), "Kenni"),
      proj("Loja de bolos", "Doceira Jefranciele", "Loja virtual", "revisao", 90, 4200, emDias(-3), "Bruno"),
      proj("Vitrine de imóveis", "Brisa Temporadas", "Site", "entregue", 100, 3900, dia(1, 20), "Lahel"),
    ],
    lancamentos: [
      lanc("receita", "Brisa Temporadas: entrega", "Projeto", 3900, dia(1, 22)),
      lanc("receita", "Doceira: entrada 50%", "Projeto", 2100, dia(0, 3)),
      lanc("receita", "Café Moinho: entrada", "Projeto", 1400, dia(0, 5)),
      lanc("receita", "Manutenção mensal", "Recorrente", 450, dia(2, 10)),
      lanc("receita", "Manutenção mensal", "Recorrente", 450, dia(3, 10)),
      lanc("despesa", "Hospedagem e domínios", "Infraestrutura", 180, dia(0, 1)),
      lanc("despesa", "Licenças de software", "Ferramentas", 320, dia(1, 1)),
      lanc("despesa", "Anúncios", "Marketing", 600, dia(2, 15)),
    ],
  };
}
