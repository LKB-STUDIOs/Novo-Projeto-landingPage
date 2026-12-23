import { describe, expect, it } from "vitest";
import { derivar } from "./acesso";
import { VAZIO, atrasado, exemplo, projetoDoLead, resumir, validarEstado, type Estado } from "./dados";

describe("validarEstado", () => {
  it("devolve estado vazio para lixo", () => {
    expect(validarEstado(null)).toEqual(VAZIO);
    expect(validarEstado("x")).toEqual(VAZIO);
  });
  it("corrige campos inválidos de um backup", () => {
    const e = validarEstado({
      leads: [{ id: "a1", nome: 5, etapa: "inexistente", valor: "-30", criadoEm: "ontem" }],
      projetos: [{ id: "<script>", progresso: 500, status: "entregue", prazo: "2026-13-99x" }],
      lancamentos: [{ tipo: "outro", valor: "1200.5", data: "2026-12-01" }],
    });
    expect(e.leads[0]!).toMatchObject({ id: "a1", nome: "", etapa: "novo", valor: 0 });
    expect(e.leads[0]!.criadoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(e.projetos[0]!.id).not.toBe("<script>");
    expect(e.projetos[0]).toMatchObject({ progresso: 100, status: "entregue", prazo: "" });
    expect(e.lancamentos[0]).toMatchObject({ tipo: "receita", valor: 1200.5, data: "2026-12-01" });
  });
  it("aceita o próprio exemplo sem perder nada", () => {
    const ex = exemplo("2026-12-10");
    expect(validarEstado(JSON.parse(JSON.stringify(ex)))).toEqual(ex);
  });
});

describe("resumir", () => {
  const e: Estado = validarEstado({
    leads: [
      { etapa: "novo", valor: 1000 }, { etapa: "proposta", valor: 500 },
      { etapa: "fechado", valor: 9 }, { etapa: "fechado" }, { etapa: "perdido" },
    ],
    projetos: [
      { status: "desenvolvimento", prazo: "2026-12-01" },
      { status: "entregue", prazo: "2026-11-01" },
      { status: "revisao", prazo: "2027-01-01" },
    ],
    lancamentos: [
      { tipo: "receita", valor: 3000, data: "2026-12-05" },
      { tipo: "despesa", valor: 200, data: "2026-12-02" },
      { tipo: "receita", valor: 1000, data: "2026-08-15" },
      { tipo: "receita", valor: 50, data: "2025-01-01" },
    ],
  });
  const r = resumir(e, "2026-12-10");

  it("conta o funil", () => {
    expect(r.leadsAbertos).toBe(2);
    expect(r.valorPipeline).toBe(1500);
    expect(r.conversao).toBeCloseTo(2 / 3);
  });
  it("conta projetos e atrasos", () => {
    expect(r.projetosAtivos).toBe(2);
    expect(r.projetosAtrasados).toBe(1);
    expect(atrasado(e.projetos[1]!, "2026-12-10")).toBe(false);
  });
  it("soma o financeiro do mês e os últimos 6 meses", () => {
    expect(r.receitaMes).toBe(3000);
    expect(r.despesaMes).toBe(200);
    expect(r.saldoTotal).toBe(3850);
    expect(r.meses.map((m) => m.mes)).toEqual(["jul", "ago", "set", "out", "nov", "dez"]);
    expect(r.meses[1]!.receita).toBe(1000);
    expect(r.meses[5]).toMatchObject({ receita: 3000, despesa: 200 });
  });
  it("sem fechados nem perdidos a conversão fica vazia", () => {
    expect(resumir(VAZIO, "2026-12-10").conversao).toBeNull();
  });
});

it("lead fechado vira projeto com os dados do cliente", () => {
  const [lead] = validarEstado({ leads: [{ nome: "Ana", empresa: "Café X", servico: "Site", valor: 2000, notas: "urgente" }] }).leads;
  expect(projetoDoLead(lead!)).toMatchObject({ cliente: "Café X", servico: "Site", valor: 2000, status: "planejamento", notas: "urgente" });
});

it("PBKDF2 é determinístico para o mesmo sal e muda com a senha", async () => {
  const sal = "00112233445566778899aabbccddeeff";
  const a = await derivar("senha-forte-1", sal, 1000);
  expect(a).toMatch(/^[0-9a-f]{64}$/);
  expect(await derivar("senha-forte-1", sal, 1000)).toBe(a);
  expect(await derivar("senha-forte-2", sal, 1000)).not.toBe(a);
});
