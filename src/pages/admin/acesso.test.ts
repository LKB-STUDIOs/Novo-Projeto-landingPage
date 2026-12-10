import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe("acesso", () => {
  beforeEach(() => { vi.resetModules(); vi.stubGlobal("localStorage", mem()); vi.stubGlobal("sessionStorage", mem()); });

  async function carregar() {
    const base = await import("./acesso");
    const sal = "00112233445566778899aabbccddeeff";
    const hash = await base.derivar("Senha@Forte1", sal);
    vi.stubEnv("VITE_ADMIN_USERS", JSON.stringify([{ email: "A@lbk.com", sal, hash }]));
    vi.resetModules();
    return import("./acesso");
  }

  it("sem contas configuradas ninguém entra", async () => {
    vi.stubEnv("VITE_ADMIN_USERS", "");
    vi.resetModules();
    const a = await import("./acesso");
    expect(a.configurado()).toBe(false);
    expect(await a.entrar("a@lbk.com", "qualquer")).toBe(false);
  });

  it("entra só com e-mail e senha corretos, troca a senha e sai", async () => {
    const a = await carregar();
    expect(await a.entrar("a@lbk.com", "errada")).toBe(false);
    expect(await a.entrar("x@lbk.com", "Senha@Forte1")).toBe(false);
    expect(a.sessaoAtiva()).toBe(false);
    expect(await a.entrar(" A@lbk.com ", "Senha@Forte1")).toBe(true);
    expect(a.emailAdmin()).toBe("a@lbk.com");
    await expect(a.trocarSenha("errada", "NovaSenha@1")).rejects.toThrow();
    await a.trocarSenha("Senha@Forte1", "NovaSenha@1");
    a.sair();
    expect(await a.entrar("a@lbk.com", "Senha@Forte1")).toBe(false);
    expect(await a.entrar("a@lbk.com", "NovaSenha@1")).toBe(true);
  });
});
