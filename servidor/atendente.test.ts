import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarServidor } from "./atendente.ts";

const pasta = mkdtempSync(join(tmpdir(), "atendente-"));
const enviadas: string[] = [];
const servidor = criarServidor({
  verifyToken: "verificar",
  appSecret: "segredo-de-teste",
  agendaToken: "a".repeat(32),
  arquivo: join(pasta, "agenda.json"),
  enviar: async (_para, texto) => void enviadas.push(texto),
  agora: () => ({ data: "2027-01-04", hora: "09:00" }),
});
let base = "";

beforeAll(async () => {
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => {
  servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

let n = 0;
function mandar(texto: string, id = `msg-${++n}`, segredo = "segredo-de-teste") {
  const corpo = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: "5547900000001", type: "text", text: { body: texto } }] } }] }] });
  const assinatura = `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;
  return fetch(`${base}/webhook`, { method: "POST", body: corpo, headers: { "x-hub-signature-256": assinatura } });
}

describe("servidor do atendente", () => {
  it("responde à verificação da Meta só com o token certo", async () => {
    const url = (t: string) => `${base}/webhook?hub.mode=subscribe&hub.verify_token=${t}&hub.challenge=123`;
    expect(await (await fetch(url("verificar"))).text()).toBe("123");
    expect((await fetch(url("errado"))).status).toBe(403);
  });

  it("recusa mensagem com assinatura falsa", async () => {
    expect((await mandar("oi", "falsa", "outro")).status).toBe(401);
    expect(enviadas).toEqual([]);
  });

  it("marca pelo WhatsApp, ignora repetidas e publica no calendário", async () => {
    for (const t of ["oi", "1", "amanhã", "14h", "Maria", "sim"]) await mandar(t);
    await mandar("sim", `msg-${n}`);
    await expect.poll(() => enviadas.length).toBe(6);
    expect(enviadas.at(-1)).toContain("Marcado");
    const ics = await (await fetch(`${base}/agenda.ics?token=${"a".repeat(32)}`)).text();
    expect(ics).toContain("DTSTART:20270105T170000Z");
    expect(ics).toContain("SUMMARY:Maria");
    expect((await fetch(`${base}/agenda.ics?token=x`)).status).toBe(404);
  });
});
