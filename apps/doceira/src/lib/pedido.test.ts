import { describe, expect, it } from "vitest";
import { avisosDeMinimo, dataMinima, totalLinha, type Linha } from "./carrinho";
import { limparTexto, linkWhatsApp, mensagemPedido, totais, type DadosPedido } from "./whatsapp";

const bolo: Linha = { key: "a", produtoId: "bolo-tradicional", qtd: 1, kg: 2, sabor: "Brigadeiro", topper: true, texto: "Parabéns, Ana!" };
const copinhos = (qtd: number, varId = "morango"): Linha => ({ key: `c${varId}`, produtoId: "copinhos", varId, qtd });
const dados: DadosPedido = { nome: "Maria", entrega: "retirada", zona: "leste", endereco: "", data: "2026-12-20", horario: "15:00", obs: "" };

describe("preços do carrinho", () => {
  it("bolo: kg x preço + topper", () => {
    expect(totalLinha(bolo)).toBe(155); // 2 kg x 70 + 15
  });
  it("salgadinhos: preço do cento dividido por 100", () => {
    expect(totalLinha({ key: "s", produtoId: "salgadinhos", varId: "coxinha", qtd: 150 })).toBe(127.5);
    expect(totalLinha({ key: "s", produtoId: "salgadinhos", varId: "pastelzinho", qtd: 50 })).toBe(50);
  });
  it("kit e empadão", () => {
    expect(totalLinha({ key: "k", produtoId: "kit-03", qtd: 2 })).toBe(600);
    expect(totalLinha({ key: "e", produtoId: "empadao", varId: "palmito", qtd: 1 })).toBe(140);
  });
});

describe("regras do pedido", () => {
  it("copinhos: mínimo de 50 unidades somando os sabores", () => {
    expect(avisosDeMinimo([copinhos(30)])).toHaveLength(1);
    expect(avisosDeMinimo([copinhos(30), copinhos(20, "uva")])).toEqual([]);
  });
  it("data mínima é hoje + 5 dias, virando o mês", () => {
    expect(dataMinima(new Date(2026, 11, 28))).toBe("2027-01-02");
  });
  it("entrega: R$ 10 na zona leste, 'consultar' nas demais; sinal de 50%", () => {
    expect(totais([bolo], { entrega: "entrega", zona: "leste" })).toMatchObject({ total: 165, sinal: 82.5, resto: 82.5 });
    expect(totais([bolo], { entrega: "entrega", zona: "outra" }).taxa).toBe("consultar");
    expect(totais([bolo], { entrega: "retirada", zona: "leste" }).total).toBe(155);
  });
});

describe("mensagem do WhatsApp", () => {
  it("lista os itens, o total e o sinal", () => {
    const m = mensagemPedido([bolo], dados);
    expect(m).toContain("Maria");
    expect(m).toContain("20/12/2026 às 15:00");
    expect(m).toContain("Bolo Tradicional 2 kg");
    expect(m).toContain("Sabor: Brigadeiro");
    expect(m).toContain("Parabéns, Ana!");
    expect(m).toMatch(/Total: R\$\s155,00/);
    expect(m).toMatch(/Sinal de 50%/);
  });
  it("monta o link para o número da loja com o texto codificado", () => {
    const u = new URL(linkWhatsApp("Olá & tudo bem?"));
    expect(u.origin + u.pathname).toBe("https://wa.me/5547984462944");
    expect(u.searchParams.get("text")).toBe("Olá & tudo bem?");
  });
  it("limpa caracteres invisíveis e limita o tamanho", () => {
    expect(limparTexto("a‮b​c\u0007")).toBe("abc");
    expect(limparTexto("x".repeat(500), 50)).toHaveLength(50);
  });
});
