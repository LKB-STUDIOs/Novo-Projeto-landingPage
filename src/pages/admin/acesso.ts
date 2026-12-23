/**
 * Login da Plataforma Ápice pela API própria (servidor/plataforma.ts).
 *
 * Não há cadastro aberto: os e-mails dos sócios ficam na variável ADMIN_CONTAS do servidor,
 * e cada um cria a própria senha no "Primeiro acesso" com o código de convite. A senha é
 * guardada só no servidor, com Argon2id; a sessão é um token opaco (sem JWT).
 */
import { chamar, configurado, EVENTO_SESSAO_ENCERRADA, ErroApi, guardarToken, token } from "./api";

export const SENHA_MINIMA = 10;
export { configurado };

export type Sessao = { email: string; nome: string };
type RespostaEntrada = Sessao & { token: string; expiraEm: string };

/** Sessão válida no servidor, ou null. */
export async function sessaoAtual(aoDemorar?: () => void): Promise<Sessao | null> {
  if (!configurado || !token()) return null;
  try {
    return await chamar<Sessao>("GET", "/api/eu", undefined, aoDemorar);
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) return null;
    throw e;
  }
}

export type ResultadoEntrada =
  | { tipo: "ok"; sessao: Sessao }
  | { tipo: "invalido" | "bloqueado" | "falha"; mensagem: string };

async function iniciar(caminho: string, corpo: unknown, aoDemorar?: () => void): Promise<ResultadoEntrada> {
  try {
    const r = await chamar<RespostaEntrada>("POST", caminho, corpo, aoDemorar);
    guardarToken(r.token);
    return { tipo: "ok", sessao: { email: r.email, nome: r.nome } };
  } catch (e) {
    const err = e instanceof ErroApi ? e : new ErroApi(0, "Não foi possível continuar.");
    const tipo = err.status === 429 ? "bloqueado" : err.status === 0 || err.status >= 500 ? "falha" : "invalido";
    return { tipo, mensagem: err.message };
  }
}

export function entrar(email: string, senha: string, aoDemorar?: () => void) {
  return iniciar("/api/entrar", { email: email.trim(), senha }, aoDemorar);
}

/** Primeiro acesso: cria a senha de um e-mail liberado, com o código de convite. */
export function primeiroAcesso(email: string, codigo: string, senha: string, aoDemorar?: () => void) {
  return iniciar("/api/primeiro-acesso", { email: email.trim(), codigo: codigo.trim(), senha }, aoDemorar);
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  if (nova.length < SENHA_MINIMA) throw new Error(`A nova senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
  await chamar("POST", "/api/senha", { atual, nova });
}

export async function sair(): Promise<void> {
  try {
    if (token()) await chamar("POST", "/api/sair");
  } catch { /* sai mesmo sem resposta */ }
  guardarToken("");
}

/** Avisa quando o servidor diz que a sessão terminou. */
export function aoSair(cb: () => void): () => void {
  window.addEventListener(EVENTO_SESSAO_ENCERRADA, cb);
  return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, cb);
}
