/**
 * Acesso à Plataforma LBK.
 *
 * Importante: o site é estático (sem servidor). A senha protege os dados guardados
 * NESTE navegador contra quem abrir a página por curiosidade, mas não é autenticação
 * de servidor. A senha nunca é guardada: só um hash PBKDF2 (SHA-256) com sal aleatório.
 */

const CHAVE = "lbk-admin-acesso";
const SESSAO = "lbk-admin-sessao";
const ITERACOES = 310_000;
const DURACAO_SESSAO = 8 * 60 * 60 * 1000; // 8 horas
export const SENHA_MINIMA = 8;

type Acesso = { email: string; sal: string; hash: string; iteracoes: number };

const hex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const deHex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));

export async function derivar(senha: string, salHex: string, iteracoes = ITERACOES): Promise<string> {
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: deHex(salHex), iterations: iteracoes },
    chave,
    256,
  );
  return hex(bits);
}

/** Comparação em tempo constante. */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function lerAcesso(): Acesso | null {
  try {
    const a = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    return a && typeof a.hash === "string" && typeof a.sal === "string" ? a : null;
  } catch {
    return null;
  }
}

const normalizar = (email: string) => email.trim().toLowerCase();

export function temAcesso(): boolean {
  return lerAcesso() !== null;
}

export function emailCadastrado(): string {
  return lerAcesso()?.email ?? "";
}

export async function criarAcesso(email: string, senha: string): Promise<void> {
  if (senha.length < SENHA_MINIMA) throw new Error(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  const acesso: Acesso = { email: normalizar(email), sal, hash: await derivar(senha, sal), iteracoes: ITERACOES };
  localStorage.setItem(CHAVE, JSON.stringify(acesso));
  abrirSessao();
}

export async function conferir(email: string, senha: string): Promise<boolean> {
  const a = lerAcesso();
  if (!a) return false;
  const hash = await derivar(senha, a.sal, a.iteracoes);
  return iguais(hash, a.hash) && normalizar(email) === a.email;
}

export async function entrar(email: string, senha: string): Promise<boolean> {
  const ok = await conferir(email, senha);
  if (ok) abrirSessao();
  return ok;
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  const a = lerAcesso();
  if (!a || !(await conferir(a.email, atual))) throw new Error("A senha atual não confere.");
  await criarAcesso(a.email, nova);
}

function abrirSessao() {
  try { sessionStorage.setItem(SESSAO, String(Date.now() + DURACAO_SESSAO)); } catch { /* ok */ }
}

export function sessaoAtiva(): boolean {
  try { return Number(sessionStorage.getItem(SESSAO)) > Date.now(); } catch { return false; }
}

export function sair(): void {
  try { sessionStorage.removeItem(SESSAO); } catch { /* ok */ }
}

/** Remove o acesso (e o login) deste navegador. Os dados são apagados à parte. */
export function removerAcesso(): void {
  try { localStorage.removeItem(CHAVE); } catch { /* ok */ }
  sair();
}
