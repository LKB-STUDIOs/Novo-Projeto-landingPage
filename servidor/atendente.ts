/*
 * Servidor do atendente: recebe as mensagens da API oficial do WhatsApp (Cloud API),
 * responde na hora e guarda a agenda num arquivo. Sem dependências: npm run atendente
 */
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { agoraEm, minutos, type Marcacao, type Momento } from "../src/lib/atendente/agenda.ts";
import { CONFIG } from "../src/lib/atendente/config.ts";
import { conversar, type Sessao } from "../src/lib/atendente/conversa.ts";

export type Opcoes = {
  verifyToken: string;
  appSecret: string;
  agendaToken: string;
  arquivo: string;
  enviar: (para: string, texto: string) => Promise<void>;
  agora?: () => Momento;
};

type Banco = { agenda: Marcacao[]; sessoes: Record<string, Sessao>; vistas: string[] };

function ler(arquivo: string): Banco {
  try {
    return JSON.parse(readFileSync(arquivo, "utf8")) as Banco;
  } catch (e) {
    // só começa vazio se o arquivo não existe: arquivo corrompido não pode apagar a agenda
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    return { agenda: [], sessoes: {}, vistas: [] };
  }
}

function gravar(arquivo: string, banco: Banco) {
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(`${arquivo}.tmp`, JSON.stringify(banco));
  renameSync(`${arquivo}.tmp`, arquivo);
}

const iguais = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** A Meta assina cada chamada com o segredo do app: sem assinatura válida, nada é processado. */
export const assinaturaValida = (corpo: Buffer, assinatura: string, segredo: string) =>
  iguais(assinatura, `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`);

function lerCorpo(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((ok, erro) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (p: Buffer) => {
      total += p.length;
      if (total <= 256_000) partes.push(p);
    });
    req.on("end", () => ok(total <= 256_000 ? Buffer.concat(partes) : null));
    req.on("error", erro);
  });
}

type Mensagem = { id: string; from: string; type: string; text?: { body: string } };

const mensagensDe = (corpo: any): Mensagem[] =>
  (corpo?.entry ?? []).flatMap((e: any) => (e?.changes ?? []).flatMap((c: any) => c?.value?.messages ?? []));

/** Agenda no formato de calendário, para assinar no Google Agenda, Outlook ou iPhone. */
export function calendario(agenda: Marcacao[]) {
  const limpo = (t: string) => t.replace(/[\\;,]/g, "\\$&").replace(/[\r\n]+/g, " ");
  // Brasília é UTC-3 o ano todo (sem horário de verão desde 2019)
  const utc = (data: string, min: number) =>
    new Date(Date.parse(`${data}T00:00:00-03:00`) + min * 60_000).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const eventos = agenda.flatMap((m) => [
    "BEGIN:VEVENT",
    `UID:${m.id}@atendente`,
    `DTSTAMP:${utc(m.data, minutos(m.hora))}`,
    `DTSTART:${utc(m.data, minutos(m.hora))}`,
    `DTEND:${utc(m.data, minutos(m.hora) + CONFIG.duracao)}`,
    `SUMMARY:${limpo(`${m.nome} · ${CONFIG.servicos.find((s) => s.id === m.servico)?.nome ?? m.servico}`)}`,
    `DESCRIPTION:${limpo(`WhatsApp: https://wa.me/${m.telefone}`)}`,
    "END:VEVENT",
  ]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Apice//Atendente//PT", ...eventos, "END:VCALENDAR", ""].join("\r\n");
}

export function criarServidor(op: Opcoes) {
  const banco = ler(op.arquivo);
  const agora = op.agora ?? (() => agoraEm());

  // síncrono de propósito: uma mensagem por vez, sem chance de marcar o mesmo horário duas vezes
  function atender(m: Mensagem): string | null {
    if (!m.id || !/^\d{8,15}$/.test(m.from) || banco.vistas.includes(m.id)) return null;
    let resposta = "Por enquanto só entendo texto. Pode escrever, por favor?";
    if (m.type === "text" && m.text) {
      const r = conversar(CONFIG, banco.sessoes[m.from] ?? { etapa: "inicio" }, banco.agenda, {
        telefone: m.from, texto: m.text.body.slice(0, 500), agora: agora(), novoId: randomUUID(),
      });
      resposta = r.resposta;
      banco.sessoes[m.from] = r.sessao;
      banco.agenda = r.marcacoes;
    }
    banco.vistas = [...banco.vistas.slice(-999), m.id];
    // LGPD: horários com mais de 90 dias saem do arquivo
    const limite = new Date(Date.parse(agora().data) - 90 * 86_400_000).toISOString().slice(0, 10);
    banco.agenda = banco.agenda.filter((x) => x.data >= limite);
    gravar(op.arquivo, banco);
    return resposta;
  }

  async function tratar(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://local");
    const fim = (status: number, texto = "", tipo = "text/plain") => {
      res.writeHead(status, { "Content-Type": `${tipo}; charset=utf-8`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" });
      res.end(texto);
    };

    if (url.pathname === "/agenda.ics" && req.method === "GET") {
      if (!iguais(url.searchParams.get("token") ?? "", op.agendaToken)) return fim(404);
      return fim(200, calendario(banco.agenda), "text/calendar");
    }
    if (url.pathname !== "/webhook") return fim(404);

    if (req.method === "GET") {
      const ok = url.searchParams.get("hub.mode") === "subscribe" && iguais(url.searchParams.get("hub.verify_token") ?? "", op.verifyToken);
      return ok ? fim(200, url.searchParams.get("hub.challenge") ?? "") : fim(403);
    }
    if (req.method !== "POST") return fim(405);

    const corpo = await lerCorpo(req);
    if (!corpo) return fim(413);
    if (!assinaturaValida(corpo, String(req.headers["x-hub-signature-256"] ?? ""), op.appSecret)) return fim(401);
    let dados: unknown;
    try {
      dados = JSON.parse(corpo.toString("utf8"));
    } catch {
      return fim(400);
    }
    const respostas = mensagensDe(dados).map((m) => [m.from, atender(m)] as const);
    fim(200);
    for (const [para, texto] of respostas) {
      if (texto) await op.enviar(para, texto).catch((e: Error) => console.error("Falha ao enviar resposta:", e.message));
    }
  }

  return createServer((req, res) => {
    tratar(req, res).catch((e: Error) => {
      console.error("Erro no atendente:", e.message);
      if (!res.headersSent) res.writeHead(500).end();
    });
  });
}

function exigir(nome: string) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Falta a variável ${nome} (veja servidor/.env.example)`);
  return valor;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = exigir("WHATSAPP_TOKEN");
  const numeroId = exigir("WHATSAPP_PHONE_ID");
  const versao = process.env.GRAPH_VERSION || "v26.0";
  const agendaToken = exigir("AGENDA_TOKEN");
  if (agendaToken.length < 32) throw new Error("AGENDA_TOKEN precisa ter pelo menos 32 caracteres");
  const porta = Number(process.env.PORT || 8787);

  criarServidor({
    verifyToken: exigir("WHATSAPP_VERIFY_TOKEN"),
    appSecret: exigir("WHATSAPP_APP_SECRET"),
    agendaToken,
    arquivo: resolve(process.env.AGENDA_ARQUIVO || "servidor/dados/agenda.json"),
    async enviar(para, texto) {
      const r = await fetch(`https://graph.facebook.com/${versao}/${numeroId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: para, type: "text", text: { body: texto } }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) throw new Error(`WhatsApp respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
    },
  }).listen(porta, () => console.log(`Atendente ouvindo na porta ${porta}`));
}
