/*
 * Testes da API da Plataforma. Os de unidade rodam sempre; os de integração precisam de um
 * Postgres vazio de teste: TESTE_DATABASE_URL=postgres://... npm test
 * (o banco é zerado a cada execução: nunca aponte para o banco de produção).
 */
import { spawnSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Limitador, aplicarMigracoes, criarServidor, lerContas, sincronizarContas } from "./plataforma.ts";
import { exemplo } from "../src/pages/admin/dados.ts";

it("o Node consegue executar o servidor como ele está (é assim que roda no Render)", () => {
  // sem DATABASE_URL o servidor para logo no começo, mas só depois de o Node ler o arquivo inteiro
  const env = { ...process.env, DATABASE_URL: "" };
  const r = spawnSync(process.execPath, ["servidor/plataforma.ts"], { env, encoding: "utf8", timeout: 20_000 });
  expect(r.stderr).toContain("Falta a variável DATABASE_URL");
  expect(r.stderr).not.toMatch(/SyntaxError|ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX|ERR_MODULE_NOT_FOUND/);
});

describe("lerContas", () => {
  it("lê e-mail:nome separados por vírgula e ignora lixo", () => {
    expect(lerContas(" Lahel@Apice.com:Lahel , bruno@apice.com:Bruno;kenni@apice.com ,nao-e-email, :x")).toEqual([
      { email: "lahel@apice.com", nome: "Lahel" },
      { email: "bruno@apice.com", nome: "Bruno" },
      { email: "kenni@apice.com", nome: "" },
    ]);
  });
});

describe("Limitador", () => {
  it("bloqueia a partir da 5ª falha, com espera crescente, e libera ao acertar", () => {
    let t = 0;
    const l = new Limitador(() => t);
    for (let i = 0; i < 4; i++) l.falhou("k");
    expect(l.segundosBloqueado("k")).toBe(0);
    l.falhou("k");
    expect(l.segundosBloqueado("k")).toBe(30);
    l.falhou("k");
    expect(l.segundosBloqueado("k")).toBe(60);
    t += 61_000;
    expect(l.segundosBloqueado("k")).toBe(0);
    l.acertou("k");
    l.falhou("k");
    expect(l.segundosBloqueado("k")).toBe(0);
  });
});

const URL_TESTE = process.env.TESTE_DATABASE_URL;

describe.skipIf(!URL_TESTE)("API com Postgres de verdade", () => {
  const SITE = "https://apice.teste";
  const CODIGO = "convite-de-teste-1234567890";
  let pool: pg.Pool;
  let base = "";
  let fechar = () => {};

  type R = { status: number; corpo: Record<string, unknown>; cabecalhos: Headers };
  async function api(metodo: string, caminho: string, corpo?: unknown, token = "", origem = SITE): Promise<R> {
    const r = await fetch(base + caminho, {
      method: metodo,
      headers: { ...(origem && { origin: origem }), ...(token && { authorization: `Bearer ${token}` }), ...(corpo !== undefined && { "content-type": "application/json" }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: r.status, corpo: (await r.json().catch(() => ({}))) as Record<string, unknown>, cabecalhos: r.headers };
  }
  const entrar = async (email: string, senha: string) => (await api("POST", "/api/entrar", { email, senha })).corpo.token as string;

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: URL_TESTE });
    await pool.query("drop schema public cascade; create schema public");
    expect(await aplicarMigracoes(pool)).toEqual(["001_plataforma.sql", "002_vendas.sql"]);
    expect(await aplicarMigracoes(pool)).toEqual([]); // segunda vez não faz nada
    await sincronizarContas(pool, lerContas("socio@apice.com:Lahel, outro@apice.com:Bruno"));
    const srv = criarServidor({ pool, origens: [SITE], codigoConvite: CODIGO }).listen(0);
    await new Promise((ok) => srv.once("listening", ok));
    base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    fechar = () => srv.close();
  });
  afterAll(async () => { fechar(); await pool.end(); });

  it("saúde responde e não há como entrar antes do primeiro acesso", async () => {
    expect((await api("GET", "/api/saude")).status).toBe(200);
    expect((await api("POST", "/api/entrar", { email: "socio@apice.com", senha: "qualquer-coisa" })).status).toBe(401);
  });

  it("primeiro acesso exige código certo, e-mail liberado e senha forte", async () => {
    const tentar = (corpo: object) => api("POST", "/api/primeiro-acesso", corpo);
    expect((await tentar({ email: "socio@apice.com", codigo: "errado", senha: "Senha@Forte10" })).status).toBe(403);
    expect((await tentar({ email: "intruso@x.com", codigo: CODIGO, senha: "Senha@Forte10" })).status).toBe(403);
    expect((await tentar({ email: "socio@apice.com", codigo: CODIGO, senha: "curta" })).corpo.erro).toMatch(/10 caracteres/);
    expect((await tentar({ email: "socio@apice.com", codigo: CODIGO, senha: "socio-123456" })).corpo.erro).toMatch(/e-mail/);
    const ok = await tentar({ email: "Socio@Apice.com", codigo: CODIGO, senha: "Senha@Forte10" });
    expect(ok.status).toBe(200);
    expect(ok.corpo).toMatchObject({ email: "socio@apice.com", nome: "Lahel" });
    expect(String(ok.corpo.token)).toMatch(/^[\w-]{43}$/);
    // não dá para refazer o primeiro acesso de quem já tem senha
    expect((await tentar({ email: "socio@apice.com", codigo: CODIGO, senha: "Outra@Senha10" })).status).toBe(403);
  });

  it("guarda só Argon2id e só o hash do token", async () => {
    const token = await entrar("socio@apice.com", "Senha@Forte10");
    const a = await pool.query("select senha_hash from admins where email = 'socio@apice.com'");
    expect(a.rows[0].senha_hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    const s = await pool.query("select token_hash from sessoes");
    expect(s.rows.every((r) => r.token_hash.length === 32)).toBe(true);
    expect(JSON.stringify(s.rows)).not.toContain(token);
  });

  it("sem token, com token inventado ou de outro site: nada", async () => {
    expect((await api("GET", "/api/dados")).status).toBe(401);
    expect((await api("GET", "/api/dados", undefined, "x".repeat(43))).status).toBe(401);
    const token = await entrar("socio@apice.com", "Senha@Forte10");
    const fora = await api("GET", "/api/dados", undefined, token, "https://malicioso.com");
    expect(fora.status).toBe(403);
    expect(fora.cabecalhos.get("access-control-allow-origin")).toBeNull();
    const pre = await fetch(base + "/api/dados", { method: "OPTIONS", headers: { origin: SITE } });
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe(SITE);
  });

  it("CRUD, validação e substituir tudo numa transação", async () => {
    const token = await entrar("socio@apice.com", "Senha@Forte10");
    const ex = exemplo("2026-12-10");
    expect((await api("PUT", "/api/dados", ex, token)).status).toBe(200);
    const dados = (await api("GET", "/api/dados", undefined, token)).corpo as typeof ex;
    expect(dados.leads).toHaveLength(6);
    expect(dados.projetos).toHaveLength(4);
    expect(dados.lancamentos).toHaveLength(8);
    // o que volta do banco é igual ao que foi (datas como texto, valores como número)
    const lead = ex.leads[0]!;
    expect(dados.leads.find((l) => l.id === lead.id)).toEqual(lead);

    const novo = { ...lead, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", nome: "Novo", valor: 2500.5 };
    expect((await api("PUT", `/api/leads/${novo.id}`, novo, token)).status).toBe(200);
    expect((await api("PUT", `/api/leads/${novo.id}`, { ...novo, etapa: "fechado" }, token)).status).toBe(200);
    const r = await pool.query("select etapa, valor, criado_por is not null as autor from leads where id = $1", [novo.id]);
    expect(r.rows[0]).toEqual({ etapa: "fechado", valor: 2500.5, autor: true });
    expect((await api("PUT", "/api/leads/nao-e-uuid", novo, token)).status).toBe(400);
    expect((await api("DELETE", `/api/leads/${novo.id}`, undefined, token)).status).toBe(200);
    expect((await api("DELETE", `/api/leads/${novo.id}`, undefined, token)).status).toBe(404);

    // valor absurdo é limitado pela validação antes de chegar ao banco
    const grande = { ...novo, id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", valor: 1e15 };
    expect((await api("PUT", `/api/leads/${grande.id}`, grande, token)).status).toBe(200);
    // um item que o banco recusa (id repetido) no meio do backup: nada muda
    const antes = await pool.query("select count(*)::int as n from lancamentos");
    const ruim = { ...ex, lancamentos: [...ex.lancamentos, ex.lancamentos[0]!] };
    expect((await api("PUT", "/api/dados", ruim, token)).status).toBe(400);
    expect((await pool.query("select count(*)::int as n from lancamentos")).rows[0].n).toBe(antes.rows[0].n);
  });

  it("limite de tentativas no login", async () => {
    for (let i = 0; i < 5; i++) await api("POST", "/api/entrar", { email: "outro@apice.com", senha: "errada-123456" });
    const r = await api("POST", "/api/entrar", { email: "outro@apice.com", senha: "errada-123456" });
    expect(r.status).toBe(429);
    expect(r.corpo.segundos).toBeGreaterThan(0);
  });

  it("troca de senha derruba as outras sessões; sair encerra a sessão", async () => {
    const pc1 = await entrar("socio@apice.com", "Senha@Forte10");
    const pc2 = await entrar("socio@apice.com", "Senha@Forte10");
    expect((await api("POST", "/api/senha", { atual: "errada", nova: "Nova@Senha2026" }, pc1)).status).toBe(400);
    expect((await api("POST", "/api/senha", { atual: "Senha@Forte10", nova: "Nova@Senha2026" }, pc1)).status).toBe(200);
    expect((await api("GET", "/api/eu", undefined, pc1)).status).toBe(200);
    expect((await api("GET", "/api/eu", undefined, pc2)).status).toBe(401);
    expect((await api("POST", "/api/entrar", { email: "socio@apice.com", senha: "Senha@Forte10" })).status).toBe(401);
    const pc3 = await entrar("socio@apice.com", "Nova@Senha2026");
    expect((await api("POST", "/api/sair", undefined, pc3)).status).toBe(200);
    expect((await api("GET", "/api/eu", undefined, pc3)).status).toBe(401);
  });

  it("quem sai de ADMIN_CONTAS perde o acesso na hora; REDEFINIR_SENHA volta ao primeiro acesso", async () => {
    const token = await entrar("socio@apice.com", "Nova@Senha2026");
    await sincronizarContas(pool, lerContas("outro@apice.com:Bruno"));
    expect((await api("GET", "/api/dados", undefined, token)).status).toBe(401);
    expect((await api("POST", "/api/entrar", { email: "socio@apice.com", senha: "Nova@Senha2026" })).status).toBe(401);
    await sincronizarContas(pool, lerContas("socio@apice.com, outro@apice.com:Bruno"), ["socio@apice.com"]);
    const a = await pool.query("select nome, senha_hash, ativo from admins where email = 'socio@apice.com'");
    expect(a.rows[0]).toEqual({ nome: "Lahel", senha_hash: null, ativo: true }); // nome vazio na lista mantém o nome
    expect((await api("POST", "/api/primeiro-acesso", { email: "socio@apice.com", codigo: CODIGO, senha: "Recomeco@2026" })).status).toBe(200);
  });

  it("Vendas: um sócio publica, o outro vê, e sem sessão não sai nada", async () => {
    const senha = "Outra@Senha-10";
    // conta própria: os testes anteriores mexem nas senhas das outras
    await sincronizarContas(pool, lerContas("vendas@apice.com:Vera"));
    const token = (await api("POST", "/api/primeiro-acesso", { email: "vendas@apice.com", codigo: CODIGO, senha })).corpo.token as string;
    expect((await api("GET", "/api/vendas")).status).toBe(401);
    expect((await api("PUT", "/api/vendas", { abas: [] }, token)).status).toBe(400);
    const planilha = { nome: "v.csv", abas: [{ nome: "CSV", linhas: [["Total"], ["1"]] }], ignoradas: [], aba: "", ajustes: {} };
    const versao = (await api("PUT", "/api/vendas", planilha, token)).corpo.versao as string;
    expect((await api("GET", "/api/vendas", undefined, token)).corpo).toEqual({ versao, por: "Vera", dados: planilha });
    expect((await api("GET", `/api/vendas?desde=${versao}`, undefined, token)).corpo).toEqual({ versao });
    expect((await api("DELETE", "/api/vendas", undefined, token)).status).toBe(200);
    expect((await api("GET", "/api/vendas", undefined, token)).corpo).toEqual({ versao: "", dados: null });
  });
});
