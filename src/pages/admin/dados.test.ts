import { describe, expect, it } from "vitest";
import { VAZIO, atrasado, deLinhas, exemplo, paraLinha, projetoDoLead, resumir, validarEstado, validarItem, type Estado } from "./dados";

describe("validarEstado", () => {
  it("devolve estado vazio para lixo", () => {
    expect(validarEstado(null)).toEqual(VAZIO);
    expect(validarEstado("x")).toEqual(VAZIO);
  });
  it("corrige campos inválidos de um backup", () => {
    const e = validarEstado({
      leads: [{ id: "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA", nome: 5, etapa: "inexistente", valor: "-30", criadoEm: "ontem" }],
      projetos: [{ id: "<script>", progresso: 500, status: "entregue", prazo: "2026-13-99x" }],
      lancamentos: [{ tipo: "outro", valor: "1200.5", data: "2026-12-01" }],
    });
    expect(e.leads[0]!).toMatchObject({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "", etapa: "novo", valor: 0 });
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

describe("conversão para o banco", () => {
  const ex = exemplo("2026-12-10");
  it("ids que não são UUID viram UUID (o banco só aceita UUID)", () => {
    expect(validarEstado({ leads: [{ id: "a1" }] }).leads[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("lead usa criado_em e projeto sem prazo vai como null", () => {
    const lead = paraLinha("leads", ex.leads[0]!);
    expect(lead).toHaveProperty("criado_em", "2026-12-10");
    expect(lead).not.toHaveProperty("criadoEm");
    expect(paraLinha("projetos", { ...ex.projetos[0]!, prazo: "" }).prazo).toBeNull();
  });
  it("ida e volta pelo banco não perde nada", () => {
    const volta = deLinhas({
      leads: ex.leads.map((x) => ({ ...paraLinha("leads", x), criado_por: "x", atualizado_em: new Date() })),
      projetos: ex.projetos.map((x) => paraLinha("projetos", x)),
      lancamentos: ex.lancamentos.map((x) => paraLinha("lancamentos", x)),
    });
    expect(volta).toEqual(ex);
  });
  it("validarItem usa o id da URL e limpa o resto", () => {
    const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    expect(validarItem("projetos", { id: "outro", progresso: 900, status: "x" }, id)).toMatchObject({ id, progresso: 100, status: "planejamento" });
  });
  it("resposta vazia ou estranha vira estado vazio", () => {
    expect(deLinhas({ leads: null, projetos: undefined })).toEqual(VAZIO);
  });
});
