import { beforeEach, describe, expect, it, vi } from "vitest";

// cliente do Supabase simulado: o teste controla o que o servidor responde
const sb = {
  admin: true,
  senhaCerta: "Senha@Forte1",
  sessao: null as null | { user: { email: string } },
  saiu: 0,
  novaSenha: "",
  auth: {
    signInWithPassword: vi.fn(async ({ email, password }: { email: string; password: string }) => {
      if (password !== sb.senhaCerta) return { data: { session: null }, error: { message: "Invalid login credentials" } };
      sb.sessao = { user: { email } };
      return { data: { session: sb.sessao }, error: null };
    }),
    signOut: vi.fn(async () => { sb.sessao = null; sb.saiu++; return { error: null }; }),
    getSession: vi.fn(async () => ({ data: { session: sb.sessao } })),
    getUser: vi.fn(async () => ({ data: { user: sb.sessao?.user ?? null } })),
    updateUser: vi.fn(async ({ password }: { password: string }) => { sb.novaSenha = password; return { error: null }; }),
  },
  rpc: vi.fn(async () => ({ data: sb.sessao ? sb.admin : false, error: null })),
};
vi.mock("./supabase", () => ({ configurado: true, cliente: () => sb, supabase: sb }));

const acesso = await import("./acesso");

describe("acesso pelo Supabase", () => {
  beforeEach(() => { sb.admin = true; sb.sessao = null; sb.saiu = 0; sb.novaSenha = ""; });

  it("administrador entra", async () => {
    expect(await acesso.entrar("socio@apice.com", "Senha@Forte1")).toBe("ok");
    expect(await acesso.sessaoAtual()).toEqual({ email: "socio@apice.com" });
  });

  it("senha errada não entra", async () => {
    expect(await acesso.entrar("socio@apice.com", "errada")).toBe("invalido");
    expect(await acesso.sessaoAtual()).toBeNull();
  });

  it("conta que não está em admins é desconectada na hora", async () => {
    sb.admin = false;
    expect(await acesso.entrar("estranho@x.com", "Senha@Forte1")).toBe("sem-permissao");
    expect(sb.saiu).toBe(1);
    expect(await acesso.sessaoAtual()).toBeNull();
  });

  it("sessão antiga de quem deixou de ser admin é encerrada", async () => {
    await acesso.entrar("socio@apice.com", "Senha@Forte1");
    sb.admin = false;
    expect(await acesso.sessaoAtual()).toBeNull();
    expect(sb.sessao).toBeNull();
  });

  it("troca de senha confere a senha atual", async () => {
    await acesso.entrar("socio@apice.com", "Senha@Forte1");
    await expect(acesso.trocarSenha("errada", "NovaSenha#2")).rejects.toThrow("não confere");
    await expect(acesso.trocarSenha("Senha@Forte1", "curta")).rejects.toThrow("8 caracteres");
    await acesso.trocarSenha("Senha@Forte1", "NovaSenha#2");
    expect(sb.novaSenha).toBe("NovaSenha#2");
  });
});
