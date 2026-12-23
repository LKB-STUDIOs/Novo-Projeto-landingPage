import { describe, expect, it } from "vitest";
import { pedidoParaClaude, revisar } from "./abertura";

const TITULO = "Como ganhei R$ 5.000 vendendo bolo de pote";

describe("revisor de abertura", () => {
  it("aprova a abertura que entrega o título de cara", () => {
    const r = revisar(TITULO, "Ganhei 5000 reais em um mês vendendo bolo no pote, e vou mostrar a conta.")!;
    expect(r.nivel).toBe("cumpre");
    expect(r.ausentes).toEqual([]);
  });

  it("reprova a abertura de outro assunto", () => {
    expect(revisar(TITULO, "Hoje vamos conversar sobre a minha viagem.")!.nivel).toBe("nao");
  });

  it("aponta enrolação antes do assunto e número que faltou", () => {
    const r = revisar(TITULO, "Fala galera, se inscreve no canal. Ganhei dinheiro vendendo bolo de pote.")!;
    expect(r.nivel).toBe("parcial");
    expect(r.itens.filter((i) => !i.ok).map((i) => i.titulo)).toEqual([
      "Confirma o número do título",
      "Sem enrolação antes do assunto",
    ]);
  });

  it("aceita o número escrito por extenso", () => {
    expect(revisar("5 erros no currículo", "Cinco erros derrubam o seu currículo.")!.nivel).toBe("cumpre");
  });

  it("só olha os primeiros 30 segundos", () => {
    const r = revisar("Receita de pudim", `${"blá ".repeat(80)}receita de pudim`)!;
    expect(r.nivel).toBe("nao");
  });

  it("não julga sem título com conteúdo ou sem abertura", () => {
    expect(revisar("Como fazer isso", "Qualquer coisa")).toBeNull();
    expect(revisar(TITULO, "   ")).toBeNull();
  });

  it("monta o pedido com título e abertura", () => {
    const p = pedidoParaClaude(" Meu título ", "Minha abertura");
    expect(p).toContain("<titulo>\nMeu título\n</titulo>");
    expect(p).toContain("<abertura>\nMinha abertura\n</abertura>");
  });
});
