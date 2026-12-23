/*
 * Conversa com o servidor da plataforma (servidor/plataforma.ts).
 * Sem VITE_API_URL a plataforma segue como antes: cada navegador com seus dados.
 */
const URL_API = String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
export const COMPARTILHADO = URL_API !== "";

const SESSAO = "apice-sessao";
type Sessao = { token: string; email: string; ate: number };

export function sessao(): Sessao | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSAO) ?? "null");
    return s && typeof s.token === "string" && s.ate > Date.now() ? s : null;
  } catch {
    return null;
  }
}

const esquecerSessao = () => { try { sessionStorage.removeItem(SESSAO); } catch { /* ok */ } };

const pedir = (caminho: string, metodo: string, corpo?: unknown) =>
  fetch(URL_API + caminho, {
    method: metodo,
    headers: {
      ...(sessao() ? { Authorization: `Bearer ${sessao()!.token}` } : {}),
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

export async function entrar(email: string, senha: string): Promise<boolean> {
  const r = await pedir("/entrar", "POST", { email, senha });
  if (r.status === 401) return false;
  if (r.status === 429) throw new Error("Muitas tentativas. Espere 15 minutos.");
  if (!r.ok) throw new Error("O servidor não respondeu. Tente de novo.");
  sessionStorage.setItem(SESSAO, JSON.stringify(await r.json()));
  return true;
}

export function sair() {
  pedir("/sair", "POST").catch(() => {});
  esquecerSessao();
}

export type Documento = { versao: number; por: string; em: string; dados: unknown };
export type Transporte = {
  /** null = nada mudou desde essa versão */
  ler(desde: number): Promise<Documento | null>;
  gravar(base: number, dados: unknown): Promise<{ versao: number } | { conflito: Documento }>;
};

function conferir(r: Response) {
  if (r.status === 401) esquecerSessao();
  if (r.status === 413) throw new Error("Dados grandes demais para o servidor.");
  if (!r.ok && r.status !== 409) throw new Error("Sem resposta do servidor.");
}

export const documento = (nome: "estado" | "vendas"): Transporte => ({
  async ler(desde) {
    const r = await pedir(`/dados/${nome}?desde=${desde}`, "GET");
    conferir(r);
    return r.status === 204 ? null : ((await r.json()) as Documento);
  },
  async gravar(base, dados) {
    const r = await pedir(`/dados/${nome}`, "PUT", { base, dados });
    conferir(r);
    return r.status === 409 ? { conflito: (await r.json()) as Documento } : ((await r.json()) as { versao: number });
  },
});
