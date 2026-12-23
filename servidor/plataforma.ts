/*
 * Servidor da Plataforma Ápice: confere o login e guarda os dados que a equipe compartilha.
 * Sem dependências: npm run plataforma
 */
import { createHash, pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

export type Conta = { email: string; sal: string; hash: string };
export type Opcoes = {
  contas: Conta[];
  /** endereços do site que podem falar com o servidor */
  origens: string[];
  pasta: string;
  agora?: () => number;
};

type Documento = { versao: number; por: string; em: string; dados: unknown };

const DOCUMENTOS = ["estado", "vendas"] as const;
const LIMITE = 8_000_000; // bytes por envio
const SESSAO_MS = 8 * 60 * 60 * 1000;
const JANELA_MS = 15 * 60 * 1000;
const ERROS_POR_PESSOA = 5;
const ERROS_NO_TOTAL = 100;

const derivar = promisify(pbkdf2);
const resumo = (s: string) => createHash("sha256").update(s).digest("hex");

function ler<T>(arquivo: string, padrao: T): T {
  // só usa o padrão se o arquivo não existe: arquivo corrompido não pode apagar os dados
  return existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, "utf8")) as T) : padrao;
}

function gravar(arquivo: string, valor: unknown) {
  writeFileSync(`${arquivo}.tmp`, JSON.stringify(valor), { mode: 0o600 });
  renameSync(`${arquivo}.tmp`, arquivo);
}

function lerCorpo(req: IncomingMessage, limite: number): Promise<string | null> {
  return new Promise((ok, erro) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (p: Buffer) => {
      total += p.length;
      if (total <= limite) partes.push(p);
    });
    req.on("end", () => ok(total <= limite ? Buffer.concat(partes).toString("utf8") : null));
    req.on("error", erro);
  });
}

export function criarServidor(op: Opcoes) {
  mkdirSync(op.pasta, { recursive: true });
  const agora = op.agora ?? Date.now;
  const contas = new Map(op.contas.map((c) => [c.email.trim().toLowerCase(), c]));
  const arquivoSessoes = join(op.pasta, "sessoes.json");
  // guarda só o resumo do token: quem ler o disco não consegue usar a sessão
  const sessoes = new Map(Object.entries(ler<Record<string, { email: string; ate: number }>>(arquivoSessoes, {})));
  const erros = new Map<string, { desde: number; n: number }>();

  const salvarSessoes = () => {
    for (const [k, s] of sessoes) if (s.ate <= agora()) sessoes.delete(k);
    gravar(arquivoSessoes, Object.fromEntries(sessoes));
  };

  const contagem = (chave: string) => {
    const c = erros.get(chave);
    return c && agora() - c.desde < JANELA_MS ? c.n : 0;
  };
  const errou = (chave: string) => {
    const c = erros.get(chave);
    if (c && agora() - c.desde < JANELA_MS) c.n++;
    else erros.set(chave, { desde: agora(), n: 1 });
  };

  /** A sessão vale enquanto não vence E a conta continua na lista. */
  function quem(req: IncomingMessage): string | null {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization ?? "")?.[1];
    const s = token ? sessoes.get(resumo(token)) : undefined;
    return s && s.ate > agora() && contas.has(s.email) ? s.email : null;
  }

  async function tratar(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://local");
    const origem = req.headers.origin ?? "";
    const cors: Record<string, string> = op.origens.includes(origem)
      ? { "Access-Control-Allow-Origin": origem, Vary: "Origin" }
      : {};
    const fim = (status: number, corpo?: unknown) => {
      res.writeHead(status, {
        ...cors,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...(corpo === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" }),
      });
      res.end(corpo === undefined ? undefined : JSON.stringify(corpo));
    };

    if (url.pathname === "/saude") return fim(204);
    // outro site no navegador não passa (quem não é navegador ainda precisa da senha ou do token)
    if (origem && !op.origens.includes(origem)) return fim(403);
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        ...cors,
        "Access-Control-Allow-Methods": "GET, POST, PUT",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Max-Age": "86400",
      });
      return res.end();
    }

    if (url.pathname === "/entrar" && req.method === "POST") {
      const corpo = await lerCorpo(req, 2_000);
      let pedido: { email?: unknown; senha?: unknown };
      try {
        pedido = JSON.parse(corpo ?? "") ?? {};
      } catch {
        return fim(400);
      }
      const { email, senha } = pedido;
      if (typeof email !== "string" || typeof senha !== "string" || senha.length > 200) return fim(400);
      const nome = email.trim().toLowerCase();
      // o Render acrescenta o endereço real no fim do X-Forwarded-For
      const ip = String(req.headers["x-forwarded-for"] ?? "").split(",").pop()!.trim() || req.socket.remoteAddress || "";
      const chave = `${ip} ${nome}`;
      if (contagem(chave) >= ERROS_POR_PESSOA || contagem("total") >= ERROS_NO_TOTAL) return fim(429);
      const conta = contas.get(nome);
      // conta a tentativa antes de conferir, para não passar várias em paralelo
      errou(chave);
      errou("total");
      // sempre deriva, para o tempo de resposta não revelar se o e-mail existe
      const hash = await derivar(senha, Buffer.from(conta?.sal ?? "00".repeat(16), "hex"), 310_000, 32, "sha256");
      const esperado = Buffer.from(conta?.hash ?? "", "hex");
      if (!conta || esperado.length !== hash.length || !timingSafeEqual(esperado, hash)) return fim(401);
      erros.delete(chave);
      erros.get("total")!.n--;
      const token = randomBytes(32).toString("hex");
      sessoes.set(resumo(token), { email: nome, ate: agora() + SESSAO_MS });
      salvarSessoes();
      return fim(200, { token, email: nome, ate: agora() + SESSAO_MS });
    }

    const email = quem(req);
    if (!email) return fim(401);

    if (url.pathname === "/sair" && req.method === "POST") {
      sessoes.delete(resumo(req.headers.authorization!.slice(7)));
      salvarSessoes();
      return fim(204);
    }

    const doc = DOCUMENTOS.find((d) => url.pathname === `/dados/${d}`);
    if (!doc) return fim(404);
    const arquivo = join(op.pasta, `${doc}.json`);
    const vazio: Documento = { versao: 0, por: "", em: "", dados: null };

    if (req.method === "GET") {
      const atual = ler(arquivo, vazio);
      return url.searchParams.get("desde") === String(atual.versao) ? fim(204) : fim(200, atual);
    }
    if (req.method !== "PUT") return fim(405);

    const corpo = await lerCorpo(req, LIMITE);
    if (corpo === null) return fim(413);
    let pedido: { base?: unknown; dados?: unknown };
    try {
      pedido = JSON.parse(corpo) ?? {};
    } catch {
      return fim(400);
    }
    if (typeof pedido.base !== "number" || typeof pedido.dados !== "object") return fim(400);
    // ler e gravar sem "await" no meio: dois envios ao mesmo tempo não se atropelam
    const atual = ler(arquivo, vazio);
    if (pedido.base !== atual.versao) return fim(409, atual);
    // a versão anterior fica ao lado, para desfazer um engano
    if (atual.versao) gravar(join(op.pasta, `${doc}.anterior.json`), atual);
    const novo: Documento = { versao: atual.versao + 1, por: email, em: new Date(agora()).toISOString(), dados: pedido.dados };
    gravar(arquivo, novo);
    fim(200, { versao: novo.versao });
  }

  return createServer((req, res) => {
    tratar(req, res).catch((e: Error) => {
      console.error("Erro na plataforma:", e.message);
      if (!res.headersSent) res.writeHead(500).end();
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const contas = JSON.parse(process.env.ADMIN_USERS || "[]") as Conta[];
  if (!contas.length) throw new Error("Falta ADMIN_USERS (gere com: npm run admin:hash)");
  const origens = (process.env.PLATAFORMA_ORIGENS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
  if (!origens.length) throw new Error("Falta PLATAFORMA_ORIGENS (endereço do site, ex.: https://exemplo.com)");
  const porta = Number(process.env.PORT || 8789);

  criarServidor({ contas, origens, pasta: resolve(process.env.PLATAFORMA_DADOS || "servidor/dados/plataforma") })
    .listen(porta, () => console.log(`Plataforma ouvindo na porta ${porta}`));
}
