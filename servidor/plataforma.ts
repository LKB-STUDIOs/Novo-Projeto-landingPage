/*
 * API da Plataforma Ápice (/admin): contas dos sócios, sessão e dados (leads, projetos, financeiro)
 * num Postgres. Roda no Render ao lado do site estático: npm run plataforma
 *
 * Segurança (padrão LBK-PQC, docs/seguranca/CBOM.md):
 * - senha com Argon2id (RF08); nada de senha em texto, nem em log;
 * - sessão opaca (RF05): token aleatório de 256 bits; o banco guarda só o SHA-256 dele;
 * - só o endereço do site pode chamar a API (CORS) e o login tem limite de tentativas;
 * - sem cadastro aberto: as contas vêm de ADMIN_CONTAS e cada sócio cria a própria senha
 *   no "Primeiro acesso", com o CODIGO_CONVITE gerado pelo Render.
 */
import { hash as argon2Hash, verify as argon2Verify } from "@node-rs/argon2";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";
import { COLUNAS, TABELAS, deLinhas, ehUUID, paraLinha, validarEstado, validarItem, type Estado, type Tabela } from "../src/pages/admin/dados.ts";

export const SENHA_MINIMA = 10;
const SENHA_MAXIMA = 256;
const DURACAO_SESSAO_MS = 8 * 60 * 60 * 1000;
const LIMITE_CORPO = 20_000;
const LIMITE_CORPO_DADOS = 5_000_000;
/** OWASP: Argon2id com 19 MiB, 2 iterações, 1 linha. */
const ARGON2 = { algorithm: 2 /* Argon2id */, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

// datas como texto (AAAA-MM-DD) e numeric como número, iguais ao que a tela usa
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => Number(v));

export type Opcoes = {
  pool: pg.Pool;
  /** endereços do site que podem chamar a API, ex.: https://apice-studio.onrender.com */
  origens: string[];
  /** código para o primeiro acesso (16+ caracteres); vazio desliga o primeiro acesso */
  codigoConvite: string;
  agora?: () => number;
};

// ---------- utilitários ----------

const sha256 = (s: string) => createHash("sha256").update(s).digest();
const iguais = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));
const normalizarEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 254) : "");
const texto = (v: unknown, max = SENHA_MAXIMA) => (typeof v === "string" ? v.slice(0, max) : "");

// sem "parameter properties" (constructor(readonly x)): o Node só remove tipos, não os converte
class ErroHttp extends Error {
  readonly status: number;
  readonly extra: Record<string, unknown>;
  constructor(status: number, mensagem: string, extra: Record<string, unknown> = {}) {
    super(mensagem);
    this.status = status;
    this.extra = extra;
  }
}

function lerCorpo(req: IncomingMessage, limite: number): Promise<unknown> {
  return new Promise((ok, falha) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (p: Buffer) => {
      total += p.length;
      if (total <= limite) partes.push(p);
    });
    req.on("end", () => {
      if (total > limite) return falha(new ErroHttp(413, "Envio grande demais."));
      if (total === 0) return ok({});
      try {
        ok(JSON.parse(Buffer.concat(partes).toString("utf8")));
      } catch {
        falha(new ErroHttp(400, "JSON inválido."));
      }
    });
    req.on("error", falha);
  });
}

/** Limite de tentativas por IP + e-mail: a partir da 5ª falha, espera crescente (até 15 min). */
export class Limitador {
  private falhas = new Map<string, { n: number; ate: number }>();
  private agora: () => number;
  constructor(agora: () => number) {
    this.agora = agora;
  }
  segundosBloqueado(chave: string): number {
    const f = this.falhas.get(chave);
    return f && f.ate > this.agora() ? Math.ceil((f.ate - this.agora()) / 1000) : 0;
  }
  falhou(chave: string) {
    const n = (this.falhas.get(chave)?.n ?? 0) + 1;
    const espera = n >= 5 ? Math.min(15 * 60_000, 30_000 * 2 ** (n - 5)) : 0;
    this.falhas.set(chave, { n, ate: this.agora() + espera });
    if (this.falhas.size > 10_000) this.falhas.clear(); // não deixa a memória crescer sem fim
  }
  acertou(chave: string) {
    this.falhas.delete(chave);
  }
}

// ---------- banco ----------

const PASTA_MIGRACOES = join(dirname(fileURLToPath(import.meta.url)), "migracoes");

/** Aplica, em ordem e uma vez só, os arquivos .sql de servidor/migracoes. */
export async function aplicarMigracoes(pool: pg.Pool, pasta = PASTA_MIGRACOES): Promise<string[]> {
  const c = await pool.connect();
  try {
    await c.query("select pg_advisory_lock(4206001)"); // duas instâncias não migram ao mesmo tempo
    await c.query("create table if not exists migracoes (nome text primary key, aplicada_em timestamptz not null default now())");
    const feitas = new Set((await c.query<{ nome: string }>("select nome from migracoes")).rows.map((r) => r.nome));
    const novas: string[] = [];
    for (const nome of readdirSync(pasta).filter((n) => n.endsWith(".sql")).sort()) {
      if (feitas.has(nome)) continue;
      await c.query("begin");
      try {
        await c.query(readFileSync(join(pasta, nome), "utf8"));
        await c.query("insert into migracoes (nome) values ($1)", [nome]);
        await c.query("commit");
        novas.push(nome);
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    }
    return novas;
  } finally {
    await c.query("select pg_advisory_unlock(4206001)").catch(() => {});
    c.release();
  }
}

export type Conta = { email: string; nome: string };

/** ADMIN_CONTAS="lahel@x.com:Lahel, bruno@y.com:Bruno" → contas. */
export function lerContas(valor: string): Conta[] {
  return valor
    .split(/[,;\n]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [email = "", ...nome] = p.split(":");
      return { email: normalizarEmail(email), nome: nome.join(":").trim().slice(0, 60) };
    })
    .filter((c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email));
}

/**
 * Deixa a tabela admins igual à lista: cria quem falta, desativa (e desconecta) quem saiu.
 * Os e-mails em `redefinir` perdem a senha e voltam ao "Primeiro acesso".
 */
export async function sincronizarContas(pool: pg.Pool, contas: Conta[], redefinir: string[] = []) {
  const emails = contas.map((c) => c.email);
  const c = await pool.connect(); // a transação precisa ficar numa conexão só
  await c.query("begin");
  try {
    for (const conta of contas) {
      await c.query(
        `insert into admins (email, nome) values ($1, $2)
         on conflict (email) do update set nome = case when excluded.nome = '' then admins.nome else excluded.nome end, ativo = true`,
        [conta.email, conta.nome],
      );
    }
    await c.query("update admins set ativo = false where not (email = any($1::text[]))", [emails]);
    await c.query("delete from sessoes s using admins a where a.id = s.admin_id and not a.ativo");
    const alvo = redefinir.map(normalizarEmail).filter(Boolean);
    if (alvo.length) {
      await c.query("update admins set senha_hash = null where email = any($1::text[])", [alvo]);
      await c.query("delete from sessoes s using admins a where a.id = s.admin_id and a.email = any($1::text[])", [alvo]);
    }
    await c.query("commit");
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

// ---------- servidor ----------

type Admin = { id: string; email: string; nome: string };

export function criarServidor(op: Opcoes) {
  const { pool } = op;
  const agora = op.agora ?? Date.now;
  const limitador = new Limitador(agora);
  const origens = new Set(op.origens.map((o) => o.replace(/\/$/, "")));
  // hash de mentira: quem tenta um e-mail que não existe espera o mesmo tempo
  const hashFalso = argon2Hash(randomBytes(16).toString("hex"), ARGON2);

  async function abrirSessao(adminId: string) {
    const token = randomBytes(32).toString("base64url");
    const expira = new Date(agora() + DURACAO_SESSAO_MS);
    await pool.query("delete from sessoes where expira_em < now()");
    await pool.query("insert into sessoes (token_hash, admin_id, expira_em) values ($1, $2, $3)", [sha256(token), adminId, expira]);
    return { token, expiraEm: expira.toISOString() };
  }

  async function autenticar(req: IncomingMessage): Promise<Admin & { tokenHash: Buffer }> {
    const m = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? "");
    if (!m) throw new ErroHttp(401, "Entre para continuar.");
    const tokenHash = sha256(m[1]!);
    const r = await pool.query<Admin>(
      `select a.id, a.email, a.nome from sessoes s join admins a on a.id = s.admin_id
       where s.token_hash = $1 and s.expira_em > $2 and a.ativo and a.senha_hash is not null`,
      [tokenHash, new Date(agora())],
    );
    if (!r.rows[0]) throw new ErroHttp(401, "Sua sessão terminou. Entre de novo.");
    return { ...r.rows[0], tokenHash };
  }

  function ipDe(req: IncomingMessage) {
    // no Render o IP real é o último da lista X-Forwarded-For (o que o próprio Render acrescentou)
    const xff = String(req.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    return xff.at(-1) ?? req.socket.remoteAddress ?? "?";
  }

  async function conferirSenha(email: string, senha: string, chave: string) {
    const espera = limitador.segundosBloqueado(chave);
    if (espera) throw new ErroHttp(429, `Muitas tentativas. Tente de novo em ${espera} s.`, { segundos: espera });
    const r = await pool.query<{ id: string; senha_hash: string | null }>(
      "select id, senha_hash from admins where email = $1 and ativo",
      [email],
    );
    const conta = r.rows[0];
    const ok = await argon2Verify(conta?.senha_hash ?? (await hashFalso), senha.slice(0, SENHA_MAXIMA)).catch(() => false);
    if (!conta?.senha_hash || !ok) {
      limitador.falhou(chave);
      throw new ErroHttp(401, "E-mail ou senha incorretos.");
    }
    limitador.acertou(chave);
    return conta.id;
  }

  function validarNovaSenha(senha: string, email: string) {
    if (senha.length < SENHA_MINIMA) throw new ErroHttp(400, `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
    if (senha.length > SENHA_MAXIMA) throw new ErroHttp(400, "Senha longa demais.");
    if (senha.toLowerCase().includes(email.split("@")[0]!.toLowerCase())) throw new ErroHttp(400, "A senha não pode conter o seu e-mail.");
  }

  async function gravarItem(tabela: Tabela, id: string, corpo: unknown, adminId: string) {
    const item = validarItem(tabela, corpo, id);
    if (!item) throw new ErroHttp(400, "Dados inválidos.");
    const linha = paraLinha(tabela, item);
    const cols = COLUNAS[tabela];
    const valores = cols.map((c) => linha[c] ?? null);
    const atualiza = cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ");
    await pool.query(
      `insert into ${tabela} (${cols.join(", ")}, criado_por) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}, $${cols.length + 1})
       on conflict (id) do update set ${atualiza}, atualizado_em = now()`,
      [...valores, adminId],
    );
  }

  async function substituirTudo(e: Estado, adminId: string) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      for (const t of TABELAS) await c.query(`delete from ${t}`);
      for (const t of TABELAS) {
        const cols = COLUNAS[t];
        for (const item of e[t]) {
          const linha = paraLinha(t, item as never);
          await c.query(
            `insert into ${t} (${cols.join(", ")}, criado_por) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}, $${cols.length + 1})`,
            [...cols.map((k) => linha[k] ?? null), adminId],
          );
        }
      }
      await c.query("commit");
    } catch (err) {
      await c.query("rollback");
      throw err;
    } finally {
      c.release();
    }
  }

  async function rotear(req: IncomingMessage, metodo: string, caminho: string): Promise<[number, unknown]> {
    if (metodo === "GET" && caminho === "/api/saude") {
      await pool.query("select 1");
      return [200, { ok: true }];
    }

    if (metodo === "POST" && caminho === "/api/entrar") {
      const corpo = (await lerCorpo(req, LIMITE_CORPO)) as Record<string, unknown>;
      const email = normalizarEmail(corpo.email);
      const id = await conferirSenha(email, texto(corpo.senha), `${ipDe(req)}|${email}`);
      const r = await pool.query<{ nome: string }>("select nome from admins where id = $1", [id]);
      return [200, { ...(await abrirSessao(id)), email, nome: r.rows[0]?.nome ?? "" }];
    }

    if (metodo === "POST" && caminho === "/api/primeiro-acesso") {
      const corpo = (await lerCorpo(req, LIMITE_CORPO)) as Record<string, unknown>;
      const email = normalizarEmail(corpo.email);
      const chave = `${ipDe(req)}|primeiro|${email}`;
      const espera = limitador.segundosBloqueado(chave);
      if (espera) throw new ErroHttp(429, `Muitas tentativas. Tente de novo em ${espera} s.`, { segundos: espera });
      const codigoOk = op.codigoConvite.length >= 16 && iguais(texto(corpo.codigo, 200).trim(), op.codigoConvite);
      const r = await pool.query<{ id: string; nome: string }>(
        "select id, nome from admins where email = $1 and ativo and senha_hash is null",
        [email],
      );
      const conta = r.rows[0];
      if (!codigoOk || !conta) {
        limitador.falhou(chave);
        throw new ErroHttp(403, "E-mail ou código de convite não conferem, ou este e-mail já tem senha.");
      }
      const senha = texto(corpo.senha, SENHA_MAXIMA + 1);
      validarNovaSenha(senha, email);
      // "senha_hash is null" de novo: dois pedidos ao mesmo tempo não criam duas senhas
      const upd = await pool.query(
        "update admins set senha_hash = $1, senha_trocada_em = now() where id = $2 and senha_hash is null",
        [await argon2Hash(senha, ARGON2), conta.id],
      );
      if (upd.rowCount !== 1) throw new ErroHttp(409, "Este e-mail já tem senha.");
      limitador.acertou(chave);
      return [200, { ...(await abrirSessao(conta.id)), email, nome: conta.nome }];
    }

    // daqui para baixo, só com sessão
    const admin = await autenticar(req);

    if (metodo === "GET" && caminho === "/api/eu") return [200, { email: admin.email, nome: admin.nome }];

    if (metodo === "POST" && caminho === "/api/sair") {
      await pool.query("delete from sessoes where token_hash = $1", [admin.tokenHash]);
      return [200, { ok: true }];
    }

    if (metodo === "POST" && caminho === "/api/senha") {
      const corpo = (await lerCorpo(req, LIMITE_CORPO)) as Record<string, unknown>;
      await conferirSenha(admin.email, texto(corpo.atual), `${ipDe(req)}|${admin.email}`).catch((e: ErroHttp) => {
        throw e.status === 401 ? new ErroHttp(400, "A senha atual não confere.") : e;
      });
      const nova = texto(corpo.nova, SENHA_MAXIMA + 1);
      validarNovaSenha(nova, admin.email);
      await pool.query("update admins set senha_hash = $1, senha_trocada_em = now() where id = $2", [await argon2Hash(nova, ARGON2), admin.id]);
      // derruba as outras sessões (outros computadores); esta continua
      await pool.query("delete from sessoes where admin_id = $1 and token_hash <> $2", [admin.id, admin.tokenHash]);
      return [200, { ok: true }];
    }

    if (caminho === "/api/vendas") {
      if (metodo === "GET") {
        const r = await pool.query<{ dados: unknown; por: string; em: Date }>(
          `select v.dados, coalesce(nullif(a.nome, ''), a.email, '') as por, v.atualizado_em as em
           from vendas v left join admins a on a.id = v.publicado_por`,
        );
        const v = r.rows[0];
        if (!v) return [200, { versao: "", dados: null }];
        const versao = v.em.toISOString();
        // a tela pergunta de tempos em tempos: só manda a planilha quando mudou
        const desde = new URL(req.url ?? "/", "http://x").searchParams.get("desde");
        return [200, desde === versao ? { versao } : { versao, dados: v.dados, por: v.por }];
      }
      if (metodo === "PUT") {
        const corpo = (await lerCorpo(req, LIMITE_CORPO_DADOS)) as { abas?: unknown };
        if (!Array.isArray(corpo.abas) || !corpo.abas.length) throw new ErroHttp(400, "Dados inválidos.");
        const r = await pool.query<{ em: Date }>(
          `insert into vendas (id, dados, publicado_por) values (1, $1, $2)
           on conflict (id) do update set dados = excluded.dados, publicado_por = excluded.publicado_por, atualizado_em = clock_timestamp()
           returning atualizado_em as em`,
          [JSON.stringify(corpo), admin.id],
        );
        return [200, { versao: r.rows[0]!.em.toISOString() }];
      }
      if (metodo === "DELETE") {
        await pool.query("delete from vendas");
        return [200, { ok: true }];
      }
    }

    if (caminho === "/api/dados") {
      if (metodo === "GET") {
        const [l, p, f] = await Promise.all([
          pool.query("select * from leads order by criado_em desc, atualizado_em desc"),
          pool.query("select * from projetos order by prazo nulls last"),
          pool.query("select * from lancamentos order by data desc"),
        ]);
        return [200, deLinhas({ leads: l.rows, projetos: p.rows, lancamentos: f.rows })];
      }
      if (metodo === "PUT") {
        await substituirTudo(validarEstado(await lerCorpo(req, LIMITE_CORPO_DADOS)), admin.id);
        return [200, { ok: true }];
      }
    }

    const m = /^\/api\/(leads|projetos|lancamentos)\/([^/]+)$/.exec(caminho);
    if (m) {
      const tabela = m[1] as Tabela;
      const id = m[2]!;
      if (!ehUUID(id)) throw new ErroHttp(400, "Identificador inválido.");
      if (metodo === "PUT") {
        await gravarItem(tabela, id.toLowerCase(), await lerCorpo(req, LIMITE_CORPO), admin.id);
        return [200, { ok: true }];
      }
      if (metodo === "DELETE") {
        const r = await pool.query(`delete from ${tabela} where id = $1`, [id.toLowerCase()]);
        if (r.rowCount === 0) throw new ErroHttp(404, "Esse item já não existe.");
        return [200, { ok: true }];
      }
    }

    throw new ErroHttp(404, "Endereço não encontrado.");
  }

  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const origem = String(req.headers.origin ?? "");
    const permitida = origem !== "" && origens.has(origem);
    const cabecalhos: Record<string, string> = {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "strict-transport-security": "max-age=63072000; includeSubDomains",
      "referrer-policy": "no-referrer",
      vary: "Origin",
    };
    if (permitida) {
      cabecalhos["access-control-allow-origin"] = origem;
      cabecalhos["access-control-allow-methods"] = "GET, POST, PUT, DELETE";
      cabecalhos["access-control-allow-headers"] = "authorization, content-type";
      cabecalhos["access-control-max-age"] = "600";
    }
    const responder = (status: number, corpo?: unknown) => {
      res.writeHead(status, cabecalhos);
      res.end(corpo === undefined ? undefined : JSON.stringify(corpo));
    };

    const metodo = req.method ?? "GET";
    const caminho = new URL(req.url ?? "/", "http://x").pathname.replace(/\/$/, "") || "/";
    if (metodo === "OPTIONS") return responder(permitida ? 204 : 403);
    // navegador de outro site: recusa antes de qualquer coisa
    if (origem && !permitida) return responder(403, { erro: "Origem não permitida." });

    try {
      const [status, corpo] = await rotear(req, metodo, caminho);
      responder(status, corpo);
    } catch (e) {
      if (e instanceof ErroHttp) return responder(e.status, { erro: e.message, ...e.extra });
      const codigo = (e as { code?: string }).code;
      // 23514 regra da tabela, 22P02/22003 valor mal formado ou grande demais, 23502 campo vazio, 23505 id repetido
      if (["23514", "22P02", "22003", "23502", "23505"].includes(codigo ?? "")) return responder(400, { erro: "Dados inválidos." });
      console.error(`${metodo} ${caminho}:`, e instanceof Error ? e.message : e);
      responder(500, { erro: "Erro no servidor. Tente de novo." });
    }
  });
}

// ---------- execução: npm run plataforma ----------

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const exigir = (nome: string) => {
    const v = process.env[nome]?.trim();
    if (!v) throw new Error(`Falta a variável ${nome} (veja servidor/.env.example).`);
    return v;
  };
  const pool = new pg.Pool({
    connectionString: exigir("DATABASE_URL"),
    max: 5,
    // a URL interna do Render não usa TLS (rede privada); a externa exige: PGSSL=1
    ssl: process.env.PGSSL === "1" ? { rejectUnauthorized: true } : undefined,
  });
  const codigoConvite = process.env.CODIGO_CONVITE?.trim() ?? "";
  if (codigoConvite && codigoConvite.length < 16) throw new Error("CODIGO_CONVITE precisa de 16 caracteres ou mais.");

  const novas = await aplicarMigracoes(pool);
  if (novas.length) console.log("Migrações aplicadas:", novas.join(", "));
  const contas = lerContas(exigir("ADMIN_CONTAS"));
  await sincronizarContas(pool, contas, (process.env.REDEFINIR_SENHA ?? "").split(","));
  console.log(`Contas ativas: ${contas.length}. Primeiro acesso ${codigoConvite ? "ligado" : "desligado"}.`);

  const porta = Number(process.env.PORT ?? 8789);
  criarServidor({ pool, origens: exigir("ORIGENS_SITE").split(","), codigoConvite })
    .listen(porta, () => console.log(`Plataforma ouvindo na porta ${porta}`));
}
