import { calcularAnexo, simular, type Anexo } from "./impostos";

export type Lanc = { id: string; tipo: "receita" | "despesa"; descricao: string; categoria: string; valor: number; data: string; status: "realizado" | "previsto"; recorrente: boolean };
export type Contr = { id: string; cliente: string; projeto: string; valor_total: number; valor_mensal: number; inicio: string | null; fim: string | null; status: string };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const chaveMes = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const somaMeses = (chave: string, n: number) => {
  const [a = 2000, m = 1] = chave.split("-").map(Number);
  return chaveMes(new Date(a, m - 1 + n, 1));
};
export const nomeMes = (chave: string) => MESES[Number(chave.slice(5, 7)) - 1] ?? "";
const num = (v: unknown) => Number(v) || 0;

/** Faturamento realizado nos 12 meses que terminam no mês anterior ao informado (RBT12 do Simples). */
export function rbt12De(lancs: Lanc[], mes: string): number {
  const ini = somaMeses(mes, -12);
  return lancs
    .filter((l) => l.tipo === "receita" && l.status === "realizado" && l.data.slice(0, 7) >= ini && l.data.slice(0, 7) < mes)
    .reduce((s, l) => s + num(l.valor), 0);
}

export type MesFin = { chave: string; nome: string; futuro: boolean; receita: number; despesa: number; imposto: number; resultado: number };

/**
 * Meses passados e atuais usam o realizado. O mês atual soma ainda o previsto que
 * falta entrar. Meses futuros somam previstos, lançamentos recorrentes e a
 * mensalidade dos contratos ativos. O imposto é uma estimativa do DAS.
 */
export function visaoMensal(lancs: Lanc[], contratos: Contr[], hoje: string, passados = 5, futuros = 6, folha12 = 0, anexo?: Anexo): MesFin[] {
  const atual = hoje.slice(0, 7);
  const meses: MesFin[] = [];
  for (let i = -passados; i <= futuros; i++) {
    const chave = somaMeses(atual, i);
    const futuro = chave > atual;
    let receita = 0, despesa = 0;
    for (const l of lancs) {
      const v = num(l.valor);
      const mesL = l.data.slice(0, 7);
      let conta = false;
      if (chave < atual) conta = l.status === "realizado" && mesL === chave;
      else if (chave === atual) conta = mesL === chave;
      else conta = (l.status === "previsto" && mesL === chave && !l.recorrente) || (l.recorrente && mesL < chave);
      if (!conta) continue;
      if (l.tipo === "receita") receita += v; else despesa += v;
    }
    if (futuro) {
      for (const c of contratos) {
        if (c.status !== "ativo" || !num(c.valor_mensal)) continue;
        if (c.inicio && c.inicio.slice(0, 7) > chave) continue;
        if (c.fim && c.fim.slice(0, 7) < chave) continue;
        receita += num(c.valor_mensal);
      }
    }
    const rbt = rbt12De(lancs, chave) || receita * 12;
    const calc = anexo ? calcularAnexo(anexo, receita, rbt) : simular(receita, rbt, folha12).usado;
    meses.push({ chave, nome: nomeMes(chave), futuro, receita, despesa, imposto: calc.das, resultado: receita - despesa - calc.das });
  }
  return meses;
}

export function saldoRealizado(lancs: Lanc[]): number {
  return lancs.filter((l) => l.status === "realizado").reduce((s, l) => s + (l.tipo === "receita" ? 1 : -1) * num(l.valor), 0);
}
