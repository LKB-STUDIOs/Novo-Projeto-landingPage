import { describe, expect, it } from "vitest";
import { ehLinkDeContato, limparOrigem, origemDaVisita } from "./metricas";
import { linkWhatsApp } from "./contato";

const SITE = "https://apice.exemplo/";

describe("origem da visita", () => {
  it("usa utm_source antes do site de referência", () => {
    expect(origemDaVisita(`${SITE}?utm_source=E-mail%20Março`, "https://www.google.com/")).toBe("e-mail-marco");
  });
  it("reconhece sites conhecidos e mantém o domínio dos demais", () => {
    expect(origemDaVisita(SITE, "https://www.google.com.br/")).toBe("google");
    expect(origemDaVisita(SITE, "https://l.instagram.com/")).toBe("instagram");
    expect(origemDaVisita(SITE, "https://www.blog.exemplo.org/post")).toBe("blog.exemplo.org");
  });
  it("sem referência ou vindo do próprio site é direto", () => {
    expect(origemDaVisita(SITE, "")).toBe("direto");
    expect(origemDaVisita(SITE, `${SITE}projetos`)).toBe("direto");
  });
  it("não deixa passar fórmula de planilha nem separador de CSV", () => {
    expect(limparOrigem('=cmd;"x')).toBe("cmd-x");
  });
  it("só conta o WhatsApp da Ápice", () => {
    expect(ehLinkDeContato(linkWhatsApp("oi"))).toBe(true);
    expect(ehLinkDeContato("https://wa.me/5511000000000")).toBe(false);
  });
});
