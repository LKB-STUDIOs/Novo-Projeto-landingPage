/**
 * Conversa com a API da Plataforma (servidor/plataforma.ts), hospedada no Render.
 * O endereço vem de VITE_API_URL. A sessão é um token opaco guardado no sessionStorage:
 * fechar o navegador encerra o login.
 */
const BASE = String(import.meta.env.VITE_API_URL ?? "").trim().replace(/\/$/, "");
const CHAVE_SESSAO = "apice-admin-sessao";

export const configurado = /^https?:\/\/\S+$/.test(BASE);

export const EVENTO_SESSAO_ENCERRADA = "apice-sessao-encerrada";

export function token(): string {
  try { return sessionStorage.getItem(CHAVE_SESSAO) ?? ""; } catch { return ""; }
}
export function guardarToken(t: string): void {
  try { t ? sessionStorage.setItem(CHAVE_SESSAO, t) : sessionStorage.removeItem(CHAVE_SESSAO); } catch { /* ok */ }
}

export class ErroApi extends Error {
  readonly status: number;
  readonly dados: Record<string, unknown>;
  constructor(status: number, mensagem: string, dados: Record<string, unknown> = {}) {
    super(mensagem);
    this.status = status;
    this.dados = dados;
  }
}

/**
 * Chamada à API. O plano gratuito do Render "dorme" sem uso: a primeira chamada pode levar
 * até 1 minuto. `aoDemorar` avisa a tela depois de alguns segundos.
 */
export async function chamar<T = unknown>(
  metodo: "GET" | "POST" | "PUT" | "DELETE",
  caminho: string,
  corpo?: unknown,
  aoDemorar?: () => void,
): Promise<T> {
  if (!configurado) throw new ErroApi(0, "A plataforma não está configurada neste deploy.");
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 90_000);
  const aviso = aoDemorar ? setTimeout(aoDemorar, 4_000) : undefined;
  try {
    const t = token();
    const r = await fetch(BASE + caminho, {
      method: metodo,
      headers: { ...(corpo !== undefined && { "content-type": "application/json" }), ...(t && { authorization: `Bearer ${t}` }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
      credentials: "omit",
      cache: "no-store",
    });
    const dados = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (r.status === 401 && t) {
      guardarToken("");
      window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
    }
    if (!r.ok) throw new ErroApi(r.status, typeof dados.erro === "string" ? dados.erro : "Não foi possível concluir.", dados);
    return dados as T;
  } catch (e) {
    if (e instanceof ErroApi) throw e;
    throw new ErroApi(0, controle.signal.aborted ? "O servidor demorou demais para responder. Tente de novo." : "Sem conexão com o servidor. Confira a internet e tente de novo.");
  } finally {
    clearTimeout(limite);
    clearTimeout(aviso);
  }
}
