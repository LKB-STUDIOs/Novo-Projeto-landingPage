import { describe, expect, it } from "vitest";
import { horariosLivres, type Marcacao, type Momento } from "./agenda";
import { CONFIG } from "./config";
import { conversar, lerData, lerHora, type Sessao } from "./conversa";

// segunda-feira, 09:00
const AGORA: Momento = { data: "2027-01-04", hora: "09:00" };

function cliente(telefone: string, banco: { agenda: Marcacao[] }) {
  let sessao: Sessao = { etapa: "inicio" };
  let n = 0;
  return (texto: string, agora = AGORA) => {
    const r = conversar(CONFIG, sessao, banco.agenda, { telefone, texto, agora, novoId: `${telefone}-${++n}` });
    sessao = r.sessao;
    banco.agenda = r.marcacoes;
    return r.resposta;
  };
}

describe("atendente", () => {
  it("marca um horário do começo ao fim", () => {
    const banco = { agenda: [] as Marcacao[] };
    const diz = cliente("5547900000001", banco);
    expect(diz("Oi")).toContain("Qual serviço");
    expect(diz("2")).toContain("Qual dia");
    expect(diz("amanhã")).toContain("Horários livres");
    expect(diz("14h")).toContain("nome");
    expect(diz("Meu nome é Maria")).toContain("Posso confirmar");
    expect(diz("sim")).toContain("Marcado");
    expect(banco.agenda).toEqual([expect.objectContaining({ nome: "Maria", servico: "sistema", data: "2027-01-05", hora: "14:00" })]);
  });

  it("aproveita o dia e a hora ditos na primeira mensagem", () => {
    const diz = cliente("1", { agenda: [] });
    diz("quero marcar sexta às 10h");
    expect(diz("1")).toContain("nome");
  });

  it("não deixa duas pessoas no mesmo horário", () => {
    const banco = { agenda: [] as Marcacao[] };
    const [a, b] = [cliente("1", banco), cliente("2", banco)];
    for (const c of [a, b]) for (const m of ["oi", "1", "amanhã", "14h", "Ana"]) c(m);
    expect(a("sim")).toContain("Marcado");
    expect(b("sim")).toContain("acabou de ser preenchido");
    expect(banco.agenda).toHaveLength(1);
  });

  it("remarca sem soltar o antigo antes da hora e depois cancela", () => {
    const banco = { agenda: [] as Marcacao[] };
    const diz = cliente("1", banco);
    for (const m of ["oi", "1", "amanhã", "14h", "Ana", "sim"]) diz(m);
    expect(diz("oi")).toContain("já tem um horário");
    diz("remarcar");
    expect(banco.agenda[0]!.hora).toBe("14:00");
    for (const m of ["amanhã", "15:30", "sim"]) diz(m);
    expect(banco.agenda.map((x) => x.hora)).toEqual(["15:30"]);
    diz("cancelar");
    expect(diz("sim")).toContain("Cancelado");
    expect(banco.agenda).toEqual([]);
  });

  it("respeita almoço, fim de semana, folga, antecedência e janela", () => {
    const livres = (data: string, agora = AGORA) => horariosLivres(CONFIG, [], data, agora);
    expect(livres("2027-01-05")).not.toContain("12:00");
    expect(livres("2027-01-05").at(-1)).toBe("17:30");
    expect(livres("2027-01-09")).toEqual([]);
    expect(livres("2026-12-24", { data: "2026-12-23", hora: "09:00" })).toEqual([]);
    expect(livres("2027-01-04")[0]).toBe("11:00");
    expect(livres("2027-03-01")).toEqual([]);
  });

  it("lê datas e horas escritas de vários jeitos", () => {
    expect(lerData("sexta-feira", AGORA.data)).toBe("2027-01-08");
    expect(lerData("dia 12", AGORA.data)).toBe("2027-01-12");
    expect(lerData("02/01", "2026-12-23")).toBe("2027-01-02");
    expect(lerData("oi", AGORA.data)).toBeUndefined();
    expect(lerHora("às 9")).toBe("09:00");
    expect(lerHora("14h30")).toBe("14:30");
    expect(lerHora("2")).toBeUndefined();
    expect(lerHora("15", true)).toBe("15:00");
  });
});
