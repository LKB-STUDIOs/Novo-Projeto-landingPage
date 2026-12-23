/*
 * Coletor do CTR por origem: soma visitas e contatos por dia num arquivo e entrega o CSV
 * que o painel-ctr importa. Sem dependências: npm run metricas
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export type Opcoes = {
  token: string;
  /** endereços do site que podem enviar eventos, ex.: https://exemplo.com */
  origens: string[];
  arquivo: string;
  agora?: () => Date;
  limitePorMinuto?: number;
};

type Contagem = { visitas: number; cliques: number };
type Banco = Record<string, Record<string, Contagem>>; // dia → origem → contagem

const MAX_ORIGENS_POR_DIA = 100;
const DIAS_GUARDADOS = 400;

function ler(arquivo: string): Banco {
  try {
    return JSON.parse(readFileSync(arquivo, "utf8")) as Banco;
  } catch (e) {
    // só começa vazio se o arquivo não existe: arquivo corrompido não pode apagar o histórico
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    return {};
  }
}

function gravar(arquivo: string, banco: Banco) {
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(`${arquivo}.tmp`, JSON.stringify(banco));
  renameSync(`${arquivo}.tmp`, arquivo);
}

const iguais = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** Dia no horário de Brasília (UTC-3 o ano todo). */
const diaDe = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export function relatorio(banco: Banco, desde: string): string {
  const soma = new Map<string, Contagem>();
  for (const [dia, origens] of Object.entries(banco)) {
    if (dia < desde) continue;
    for (const [origem, c] of Object.entries(origens)) {
      const t = soma.get(origem) ?? { visitas: 0, cliques: 0 };
      soma.set(origem, { visitas: t.visitas + c.visitas, cliques: t.cliques + c.cliques });
    }
  }
  const linhas = [...soma].map(([origem, c]) => `${origem};${c.visitas};${c.cliques}`);
  return ["origem;impressoes;cliques", ...linhas, ""].join("\r\n");
}

function lerCorpo(req: IncomingMessage): Promise<string | null> {
  return new Promise((ok, erro) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (p: Buffer) => {
      total += p.length;
      if (total <= 1_000) partes.push(p);
    });
    req.on("end", () => ok(total <= 1_000 ? Buffer.concat(partes).toString("utf8") : null));
    req.on("error", erro);
  });
}

export function criarServidor(op: Opcoes) {
  const banco = ler(op.arquivo);
  const agora = op.agora ?? (() => new Date());
  // limite geral, sem guardar IP: segura o tamanho do estrago se alguém inundar o endereço
  let janela = 0;
  let naJanela = 0;

  function contar(tipo: "visita" | "clique", origem: string) {
    const hoje = diaDe(agora());
    const dia = (banco[hoje] ??= {});
    const nome = Object.hasOwn(dia, origem) || Object.keys(dia).length < MAX_ORIGENS_POR_DIA ? origem : "outras";
    const c = Object.hasOwn(dia, nome) ? dia[nome]! : (dia[nome] = { visitas: 0, cliques: 0 });
    c[tipo === "visita" ? "visitas" : "cliques"]++;
    const limite = diaDe(new Date(agora().getTime() - DIAS_GUARDADOS * 86_400_000));
    for (const d of Object.keys(banco)) if (d < limite) delete banco[d];
    gravar(op.arquivo, banco);
  }

  async function tratar(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://local");
    const fim = (status: number, texto = "", extra: Record<string, string> = {}) => {
      res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...extra });
      res.end(texto);
    };

    if (url.pathname === "/relatorio.csv" && req.method === "GET") {
      if (!iguais(url.searchParams.get("token") ?? "", op.token)) return fim(404);
      const dias = Math.min(Math.max(Number(url.searchParams.get("dias")) || 30, 1), DIAS_GUARDADOS);
      const desde = diaDe(new Date(agora().getTime() - (dias - 1) * 86_400_000));
      return fim(200, relatorio(banco, desde), {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ctr-${dias}-dias.csv"`,
      });
    }

    if (url.pathname !== "/evento") return fim(404);
    if (req.method !== "POST") return fim(405);
    // barra outros sites no navegador; não impede um programa que forje o cabeçalho
    if (!op.origens.includes(req.headers.origin ?? "")) return fim(403);

    const minuto = Math.floor(agora().getTime() / 60_000);
    if (minuto !== janela) { janela = minuto; naJanela = 0; }
    if (++naJanela > (op.limitePorMinuto ?? 600)) return fim(429);

    const corpo = await lerCorpo(req);
    if (corpo === null) return fim(413);
    let evento: { tipo?: unknown; origem?: unknown } | null;
    try {
      evento = JSON.parse(corpo);
    } catch {
      return fim(400);
    }
    const { tipo, origem } = evento ?? {};
    if ((tipo !== "visita" && tipo !== "clique") || typeof origem !== "string" || !/^[a-z0-9][a-z0-9._-]{0,39}$/.test(origem)) return fim(400);
    contar(tipo, origem);
    fim(204);
  }

  return createServer((req, res) => {
    tratar(req, res).catch((e: Error) => {
      console.error("Erro nas métricas:", e.message);
      if (!res.headersSent) res.writeHead(500).end();
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = process.env.METRICAS_TOKEN ?? "";
  if (token.length < 32) throw new Error("METRICAS_TOKEN precisa ter pelo menos 32 caracteres");
  const origens = (process.env.METRICAS_ORIGENS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
  if (!origens.length) throw new Error("Falta METRICAS_ORIGENS (endereço do site, ex.: https://exemplo.com)");
  const porta = Number(process.env.METRICAS_PORT || 8788);

  criarServidor({ token, origens, arquivo: resolve(process.env.METRICAS_ARQUIVO || "servidor/dados/metricas.json") })
    .listen(porta, () => console.log(`Métricas ouvindo na porta ${porta}`));
}
