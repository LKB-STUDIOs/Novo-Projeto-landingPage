import { describe, expect, it } from "vitest";
import { calcularAnexo, simular, vencimentoDAS } from "./impostos";
import { rbt12De, visaoMensal, type Lanc } from "./financas";

describe("Simples Nacional", () => {
  it("1ª faixa usa a alíquota nominal", () => {
    expect(calcularAnexo("III", 10_000, 120_000).das).toBe(600);
    expect(calcularAnexo("V", 10_000, 120_000).das).toBe(1550);
  });
  it("2ª faixa aplica a parcela a deduzir", () => {
    const c = calcularAnexo("III", 10_000, 300_000);
    expect(c.aliquotaEfetiva).toBeCloseTo((300_000 * 0.112 - 9_360) / 300_000, 6);
    expect(c.faixa).toBe(2);
  });
  it("fator R decide o anexo", () => {
    expect(simular(10_000, 120_000, 40_000).anexoIndicado).toBe("III"); // 33%
    expect(simular(10_000, 120_000, 20_000).anexoIndicado).toBe("V"); // 16%
  });
  it("avisa sobre os limites", () => {
    expect(simular(1, 400_000, 0).avisos.join()).toMatch(/EPP/);
    expect(simular(1, 5_000_000, 0).avisos.join()).toMatch(/fora do Simples/);
  });
  it("vence dia 20 do mês seguinte", () => {
    expect(vencimentoDAS("2026-12")).toBe("2027-01-20");
  });
});

describe("visão mensal", () => {
  const l = (o: Partial<Lanc>): Lanc => ({ id: Math.random().toString(), tipo: "receita", descricao: "x", categoria: "", valor: 1000, data: "2026-12-05", status: "realizado", recorrente: false, ...o });
  it("RBT12 soma só receitas realizadas dos 12 meses anteriores", () => {
    const ls = [l({ data: "2026-11-10" }), l({ data: "2025-12-10" }), l({ data: "2025-11-10" }), l({ data: "2026-12-10" }), l({ data: "2026-10-10", status: "previsto" })];
    expect(rbt12De(ls, "2026-12")).toBe(2000);
  });
  it("projeta previstos, recorrentes e contratos", () => {
    const ls = [l({ tipo: "despesa", valor: 300, data: "2026-12-01", recorrente: true }), l({ valor: 5000, data: "2027-02-10", status: "previsto" })];
    const c = [{ id: "c", cliente: "A", projeto: "", valor_total: 0, valor_mensal: 800, inicio: "2026-12-01", fim: "2027-02-28", status: "ativo" }];
    const m = visaoMensal(ls, c, "2026-12-15");
    const jan = m.find((x) => x.chave === "2027-01")!;
    const fev = m.find((x) => x.chave === "2027-02")!;
    const mar = m.find((x) => x.chave === "2027-03")!;
    expect(jan.receita).toBe(800); expect(jan.despesa).toBe(300);
    expect(fev.receita).toBe(5800);
    expect(mar.receita).toBe(0); expect(mar.despesa).toBe(300);
    expect(m).toHaveLength(12);
  });
});
