import { pbkdf2Sync } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Documento, Transporte } from "../src/pages/admin/nuvem";
import { sincronizar } from "../src/pages/admin/sincronia";
import { criarServidor } from "./plataforma";

const SITE = "https://site.teste";
const SENHA = "senha-so-de-teste";
const conta = (email: string) => {
  const sal = "ab".repeat(16);
  return { email, sal, hash: pbkdf2Sync(SENHA, Buffer.from(sal, "hex"), 310_000, 32, "sha256").toString("hex") };
};

const pasta = mkdtempSync(join(tmpdir(), "plataforma-"));
const servidor = criarServidor({ contas: [conta("um@apice.test"), conta("dois@apice.test")], origens: [SITE], pasta });
let base = "";

beforeAll(() => new Promise<void>((ok) => servidor.listen(0, () => {
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  ok();
})));
afterAll(() => { servidor.close(); rmSync(pasta, { recursive: true, force: true }); });

const pedir = (caminho: string, metodo = "GET", token = "", corpo?: unknown, origem = SITE) =>
  fetch(base + caminho, {
    method: metodo,
    headers: { Origin: origem, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const entrar = async (email: string) =>
  ((await (await pedir("/entrar", "POST", "", { email, senha: SENHA })).json()) as { token: string }).token;

const transporte = (token: string): Transporte => ({
  async ler(desde) {
    const r = await pedir(`/dados/estado?desde=${desde}`, "GET", token);
    return r.status === 204 ? null : ((await r.json()) as Documento);
  },
  async gravar(versao, dados) {
    const r = await pedir("/dados/estado", "PUT", token, { base: versao, dados });
    return r.status === 409 ? { conflito: (await r.json()) as Documento } : ((await r.json()) as { versao: number });
  },
});

test("sem login, ou com token inventado, nada sai", async () => {
  expect((await pedir("/dados/estado")).status).toBe(401);
  expect((await pedir("/dados/estado", "GET", "f".repeat(64))).status).toBe(401);
  expect((await pedir("/dados/vendas", "PUT", "", { base: 0, dados: {} })).status).toBe(401);
});

test("senha errada é recusada e trava depois de cinco tentativas", async () => {
  for (let i = 0; i < 5; i++) {
    expect((await pedir("/entrar", "POST", "", { email: "x@apice.test", senha: "errada-errada" })).status).toBe(401);
  }
  expect((await pedir("/entrar", "POST", "", { email: "x@apice.test", senha: "errada-errada" })).status).toBe(429);
});

test("outro site é barrado; sair encerra a sessão", async () => {
  const t = await entrar("um@apice.test");
  expect((await pedir("/dados/estado", "GET", t, undefined, "https://outro.site")).status).toBe(403);
  await pedir("/sair", "POST", t);
  expect((await pedir("/dados/estado", "GET", t)).status).toBe(401);
});

test("duas pessoas veem os mesmos dados e não apagam o trabalho uma da outra", async () => {
  const vistos: unknown[][] = [[], []];
  const avisos: string[] = [];
  const [a, b] = await Promise.all(["um@apice.test", "dois@apice.test"].map(async (email, i) =>
    sincronizar(transporte(await entrar(email)), {
      aplicar: (d) => vistos[i]!.push(d.dados),
      avisar: (t) => { if (i === 1 && t) avisos.push(t); },
    })));
  await a!.atualizar();
  await b!.atualizar();

  await a!.enviar({ n: 1 });
  await b!.atualizar();
  expect(vistos[1]!.at(-1)).toEqual({ n: 1 });

  await a!.enviar({ n: 2 });
  await b!.enviar({ n: 99 }); // b ainda está na versão antiga
  expect(vistos[1]!.at(-1)).toEqual({ n: 2 });
  expect(avisos[0]).toContain("um@apice.test salvou antes");
});
