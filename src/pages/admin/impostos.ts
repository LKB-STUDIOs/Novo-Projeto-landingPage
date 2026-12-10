/**
 * Simples Nacional (Anexos III e V — serviços, caso de software/sites).
 * Alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12.
 * Fator R (folha 12 meses ÷ RBT12) ≥ 28% permite o Anexo III; abaixo, Anexo V.
 * Tabelas conforme a LC 123/2006 (vigentes desde 2018). Confirme com o contador.
 */

export type Anexo = "III" | "V";
export type Faixa = { ate: number; aliquota: number; deduzir: number };

export const TABELAS: Record<Anexo, Faixa[]> = {
  III: [
    { ate: 180_000, aliquota: 0.06, deduzir: 0 },
    { ate: 360_000, aliquota: 0.112, deduzir: 9_360 },
    { ate: 720_000, aliquota: 0.135, deduzir: 17_640 },
    { ate: 1_800_000, aliquota: 0.16, deduzir: 35_640 },
    { ate: 3_600_000, aliquota: 0.21, deduzir: 125_640 },
    { ate: 4_800_000, aliquota: 0.33, deduzir: 648_000 },
  ],
  V: [
    { ate: 180_000, aliquota: 0.155, deduzir: 0 },
    { ate: 360_000, aliquota: 0.18, deduzir: 4_500 },
    { ate: 720_000, aliquota: 0.195, deduzir: 9_900 },
    { ate: 1_800_000, aliquota: 0.205, deduzir: 17_100 },
    { ate: 3_600_000, aliquota: 0.23, deduzir: 62_100 },
    { ate: 4_800_000, aliquota: 0.305, deduzir: 540_000 },
  ],
};

export const LIMITE_ME = 360_000;
export const LIMITE_SIMPLES = 4_800_000;
export const FATOR_R_MINIMO = 0.28;

export type Calculo = {
  anexo: Anexo;
  faixa: number; // 1 a 6
  aliquotaNominal: number;
  aliquotaEfetiva: number;
  das: number;
  liquido: number;
};

export function calcularAnexo(anexo: Anexo, receitaMes: number, rbt12: number): Calculo {
  const tabela = TABELAS[anexo];
  const i = Math.max(0, tabela.findIndex((f) => rbt12 <= f.ate));
  const idx = rbt12 > LIMITE_SIMPLES ? tabela.length - 1 : i;
  const f = tabela[idx]!;
  const efetiva = rbt12 > 0 ? Math.max(0, (rbt12 * f.aliquota - f.deduzir) / rbt12) : f.aliquota;
  const das = Math.round(receitaMes * efetiva * 100) / 100;
  return { anexo, faixa: idx + 1, aliquotaNominal: f.aliquota, aliquotaEfetiva: efetiva, das, liquido: receitaMes - das };
}

export type Simulacao = {
  fatorR: number;
  anexoIndicado: Anexo;
  usado: Calculo;
  alternativo: Calculo;
  avisos: string[];
};

export function simular(receitaMes: number, rbt12: number, folha12: number): Simulacao {
  const fatorR = rbt12 > 0 ? folha12 / rbt12 : 0;
  const anexoIndicado: Anexo = fatorR >= FATOR_R_MINIMO ? "III" : "V";
  const outro: Anexo = anexoIndicado === "III" ? "V" : "III";
  const avisos: string[] = [];
  if (rbt12 > LIMITE_SIMPLES) avisos.push("Faturamento acima de R$ 4,8 milhões em 12 meses: fora do Simples Nacional.");
  else if (rbt12 > LIMITE_ME) avisos.push("Faturamento acima de R$ 360 mil em 12 meses: a empresa deixa de ser ME e passa a ser EPP (continua no Simples).");
  else if (rbt12 > LIMITE_ME * 0.85) avisos.push("Perto do limite de ME (R$ 360 mil em 12 meses).");
  if (anexoIndicado === "V" && rbt12 > 0) {
    const necessario = rbt12 * FATOR_R_MINIMO;
    avisos.push(`Fator R de ${(fatorR * 100).toFixed(1)}%: para usar o Anexo III, a folha (incluindo pró-labore) precisa chegar a ${necessario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} em 12 meses.`);
  }
  return { fatorR, anexoIndicado, usado: calcularAnexo(anexoIndicado, receitaMes, rbt12), alternativo: calcularAnexo(outro, receitaMes, rbt12), avisos };
}

/** Data de vencimento do DAS: dia 20 do mês seguinte (AAAA-MM-DD), a partir de AAAA-MM. */
export function vencimentoDAS(mes: string): string {
  const [a = 2000, m = 1] = mes.split("-").map(Number);
  const d = new Date(a, m, 20);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-20`;
}
