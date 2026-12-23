import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarServidor } from "./metricas.ts";

const pasta = mkdtempSync(join(tmpdir(), "metricas-"));
const TOKEN = "t".repeat(32);
const SITE = "https://apice.exemplo";
const servidor = criarServidor({ token: TOKEN, origens: [SITE], arquivo: join(pasta, "m.json"), limitePorMinuto: 7, agora: () => new Date("2026-12-23T12:00:00Z") });
let base = "";

beforeAll(async () => {
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => {
  servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

const enviar = async (corpo: string, origin = SITE) =>
  (await fetch(`${base}/evento`, { method: "POST", headers: { Origin: origin }, body: corpo })).status;

describe("coletor de métricas", () => {
  it("conta eventos, recusa o que é inválido e entrega o CSV do painel", async () => {
    expect(await enviar('{"tipo":"visita","origem":"google"}')).toBe(204);
    expect(await enviar('{"tipo":"visita","origem":"google"}')).toBe(204);
    expect(await enviar('{"tipo":"clique","origem":"google"}')).toBe(204);
    expect(await enviar('{"tipo":"visita","origem":"google"}', "https://outro.exemplo")).toBe(403);
    expect(await enviar('{"tipo":"visita","origem":"a;b"}')).toBe(400);
    expect(await enviar("null")).toBe(400);
    expect(await enviar("x".repeat(2000))).toBe(413);

    expect((await fetch(`${base}/relatorio.csv?token=errado`)).status).toBe(404);
    const csv = await (await fetch(`${base}/relatorio.csv?token=${TOKEN}`)).text();
    expect(csv).toBe("origem;impressoes;cliques\r\ngoogle;2;1\r\n");

    expect(await enviar('{"tipo":"visita","origem":"google"}')).toBe(204);
    expect(await enviar('{"tipo":"visita","origem":"google"}')).toBe(429);
  });
});
