/**
 * Acesso à Plataforma LBK.
 *
 * Não existe cadastro: só há login. O administrador é definido pela equipe no
 * momento do deploy, por variáveis de ambiente (veja .env.example e
 * `npm run admin:hash`). No navegador só existem o e-mail e um hash PBKDF2
 * (SHA-256) com sal; a senha em si nunca é guardada nem publicada.
 *
 * Importante: o site é estático (sem servidor). Isto impede que qualquer
 * visitante crie ou use uma conta, mas não substitui autenticação de servidor.
 */

const SESSAO = "lbk-admin-sessao";
const ITERACOES = 310_000;
const DURACAO_SESSAO = 8 * 60 * 60 * 1000; // 8 horas

const EMAIL = String(import.meta.env.VITE_ADMIN_EMAIL ?? "").trim().toLowerCase();
const SAL = String(import.meta.env.VITE_ADMIN_SAL ?? "").trim();
const HASH = String(import.meta.env.VITE_ADMIN_HASH ?? "").trim();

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

/** Há um administrador configurado neste deploy? */
export function configurado(): boolean {
  return Boolean(EMAIL && SAL && HASH);
}

export async function entrar(email: string, senha: string): Promise<boolean> {
  if (!configurado()) return false;
  // sempre faz a derivação, para o tempo de resposta não revelar se o e-mail existe
  const hash = await derivar(senha, SAL);
  const ok = iguais(hash, HASH) && email.trim().toLowerCase() === EMAIL;
  if (ok) abrirSessao();
  return ok;
}

function abrirSessao() {
  try { sessionStorage.setItem(SESSAO, String(Date.now() + DURACAO_SESSAO)); } catch { /* ok */ }
}

export function sessaoAtiva(): boolean {
  if (!configurado()) return false;
  try { return Number(sessionStorage.getItem(SESSAO)) > Date.now(); } catch { return false; }
}

export function sair(): void {
  try { sessionStorage.removeItem(SESSAO); } catch { /* ok */ }
}

export function emailAdmin(): string {
  return EMAIL;
}
