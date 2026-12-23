import { beforeEach, describe, expect, it, vi } from "vitest";

// servidor simulado: o teste decide o que a API responde
type Resposta = { status: number; corpo: unknown };
let respostas: Record<string, Resposta> = {};
const pedidos: { url: string; init: RequestInit }[] = [];
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

vi.stubEnv("VITE_API_URL", "https://api.teste");
vi.stubGlobal("sessionStorage", mem());
vi.stubGlobal("window", new EventTarget());
vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
  pedidos.push({ url, init });
  const chave = `${init.method} ${url.replace("https://api.teste", "")}`;
  const r = respostas[chave] ?? { status: 404, corpo: { erro: "não simulado" } };
  return new Response(JSON.stringify(r.corpo), { status: r.status });
}));

const acesso = await import("./acesso");
const api = await import("./api");
const cabecalho = (i: number) => new Headers(pedidos[i]!.init.headers).get("authorization");

describe("acesso pela API própria", () => {
  beforeEach(() => { respostas = {}; pedidos.length = 0; api.guardarToken(""); });

  it("entra, guarda o token opaco e o envia nas próximas chamadas", async () => {
    const token = "t".repeat(43);
    respostas["POST /api/entrar"] = { status: 200, corpo: { token, email: "socio@apice.com", nome: "Lahel", expiraEm: "" } };
    respostas["GET /api/eu"] = { status: 200, corpo: { email: "socio@apice.com", nome: "Lahel" } };
    expect(await acesso.entrar(" socio@apice.com ", "Senha@Forte10")).toEqual({ tipo: "ok", sessao: { email: "socio@apice.com", nome: "Lahel" } });
    expect(JSON.parse(String(pedidos[0]!.init.body))).toEqual({ email: "socio@apice.com", senha: "Senha@Forte10" });
    expect(cabecalho(0)).toBeNull();
    expect(await acesso.sessaoAtual()).toEqual({ email: "socio@apice.com", nome: "Lahel" });
    expect(cabecalho(1)).toBe(`Bearer ${token}`);
    expect(pedidos[1]!.init.credentials).toBe("omit");
  });

  it("senha errada e bloqueio por tentativas trazem a mensagem do servidor", async () => {
    respostas["POST /api/entrar"] = { status: 401, corpo: { erro: "E-mail ou senha incorretos." } };
    expect(await acesso.entrar("a@b.com", "x")).toEqual({ tipo: "invalido", mensagem: "E-mail ou senha incorretos." });
    respostas["POST /api/entrar"] = { status: 429, corpo: { erro: "Muitas tentativas. Tente de novo em 30 s.", segundos: 30 } };
    expect(await acesso.entrar("a@b.com", "x")).toMatchObject({ tipo: "bloqueado" });
    expect(api.token()).toBe("");
  });

  it("sem sessão guardada nem chama o servidor", async () => {
    expect(await acesso.sessaoAtual()).toBeNull();
    expect(pedidos).toHaveLength(0);
  });

  it("401 do servidor apaga o token e avisa a tela", async () => {
    api.guardarToken("v".repeat(43));
    const saiu = vi.fn();
    const parar = acesso.aoSair(saiu);
    respostas["GET /api/eu"] = { status: 401, corpo: { erro: "Sua sessão terminou." } };
    expect(await acesso.sessaoAtual()).toBeNull();
    expect(api.token()).toBe("");
    expect(saiu).toHaveBeenCalledOnce();
    parar();
  });

  it("primeiro acesso envia e-mail, código e senha", async () => {
    respostas["POST /api/primeiro-acesso"] = { status: 200, corpo: { token: "p".repeat(43), email: "a@b.com", nome: "", expiraEm: "" } };
    expect((await acesso.primeiroAcesso("a@b.com", " CODIGO ", "Senha@Forte10")).tipo).toBe("ok");
    expect(JSON.parse(String(pedidos[0]!.init.body))).toEqual({ email: "a@b.com", codigo: "CODIGO", senha: "Senha@Forte10" });
  });

  it("troca de senha curta nem sai do navegador", async () => {
    await expect(acesso.trocarSenha("atual", "curta")).rejects.toThrow("10 caracteres");
    expect(pedidos).toHaveLength(0);
  });

  it("sair avisa o servidor e esquece o token mesmo sem resposta", async () => {
    api.guardarToken("s".repeat(43));
    await acesso.sair();
    expect(pedidos[0]!.url).toBe("https://api.teste/api/sair");
    expect(api.token()).toBe("");
  });
});
