/**
 * Acesso à Plataforma Ápice.
 *
 * Não existe cadastro: só há login. As contas dos sócios são definidas pela
 * equipe no deploy, na variável VITE_ADMIN_USERS (veja .env.example e
 * `npm run admin:hash`). Só e-mail e hash PBKDF2 (SHA-256) com sal vão para o
 * site; a senha nunca é guardada nem publicada.
 *
 * Trocar a senha pelo painel vale para ESTE navegador (o site é estático e não
 * tem servidor para guardar a nova senha em outro lugar). Para mudar a senha em
 * todos os computadores, gere um novo hash e atualize a variável no deploy.
 */

import { nuvemConfigurada, supabase } from "./nuvem";

/** Com o banco online configurado, o login é o do Supabase (vale em qualquer aparelho). */
export const modoNuvem = nuvemConfigurada;

const SESSAO = "lbk-admin-sessao";
const TROCAS = "lbk-admin-senhas";
const ITERACOES = 310_000;
const DURACAO_SESSAO = 8 * 60 * 60 * 1000; // 8 horas
export const SENHA_MINIMA = 8;

type Conta = { email: string; sal: string; hash: string };

const normalizar = (email: string) => email.trim().toLowerCase();

function lerContas(): Conta[] {
  try {
    const l = JSON.parse(String(import.meta.env.VITE_ADMIN_USERS ?? "[]"));
    return Array.isArray(l)
      ? l.filter((c) => c && typeof c.email === "string" && typeof c.sal === "string" && typeof c.hash === "string")
          .map((c) => ({ ...c, email: normalizar(c.email) }))
      : [];
  } catch {
    return [];
  }
}
const CONTAS = lerContas();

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

/** Senhas trocadas neste navegador (têm prioridade sobre as do deploy). */
function lerTrocas(): Record<string, { sal: string; hash: string }> {
  try {
    const t = JSON.parse(localStorage.getItem(TROCAS) ?? "{}");
    return t && typeof t === "object" ? t : {};
  } catch {
    return {};
  }
}

/** Conta valendo para o e-mail: a senha trocada neste navegador, ou a do deploy. */
function contaDe(email: string): Conta | null {
  const e = normalizar(email);
  const base = CONTAS.find((c) => c.email === e);
  if (!base) return null;
  const troca = lerTrocas()[e];
  return troca && typeof troca.sal === "string" && typeof troca.hash === "string" ? { email: e, ...troca } : base;
}

/** Há contas configuradas neste deploy? */
export function configurado(): boolean {
  return modoNuvem || CONTAS.length > 0;
}

let nuvemEmail = "";
if (supabase) {
  supabase.auth.onAuthStateChange((_ev, sessao) => { nuvemEmail = sessao?.user.email?.toLowerCase() ?? ""; });
}

/** Modo nuvem: recupera o login guardado no aparelho. */
export async function restaurarSessao(): Promise<boolean> {
  if (!supabase) return sessaoAtiva();
  const { data } = await supabase.auth.getSession();
  nuvemEmail = data.session?.user.email?.toLowerCase() ?? "";
  return nuvemEmail !== "";
}

async function conferir(email: string, senha: string): Promise<boolean> {
  const c = contaDe(email);
  // sempre deriva, para o tempo de resposta não revelar se o e-mail existe
  const hash = await derivar(senha, c?.sal ?? "00".repeat(16));
  return c !== null && iguais(hash, c.hash);
}

async function entrarNuvem(email: string, senha: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.auth.signInWithPassword({ email: normalizar(email), password: senha });
  if (error || !data.user) return false;
  // só sócios cadastrados entram; qualquer outro login é encerrado na hora
  const { data: s } = await supabase.from("socios").select("email").limit(1);
  if (!s?.length) { await supabase.auth.signOut(); return false; }
  nuvemEmail = data.user.email?.toLowerCase() ?? "";
  return true;
}

export async function entrar(email: string, senha: string): Promise<boolean> {
  if (modoNuvem) return entrarNuvem(email, senha);
  const ok = await conferir(email, senha);
  if (ok) abrirSessao(normalizar(email));
  return ok;
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  const email = emailAdmin();
  if (modoNuvem && supabase) {
    if (nova.length < SENHA_MINIMA) throw new Error(`A nova senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
    const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (e1) throw new Error("A senha atual não confere.");
    const { error: e2 } = await supabase.auth.updateUser({ password: nova });
    if (e2) throw new Error("Não foi possível trocar a senha. Tente uma senha mais forte.");
    return;
  }
  if (!email || !(await conferir(email, atual))) throw new Error("A senha atual não confere.");
  if (nova.length < SENHA_MINIMA) throw new Error(`A nova senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  const trocas = lerTrocas();
  trocas[email] = { sal, hash: await derivar(nova, sal) };
  localStorage.setItem(TROCAS, JSON.stringify(trocas));
}

function abrirSessao(email: string) {
  try { sessionStorage.setItem(SESSAO, JSON.stringify({ ate: Date.now() + DURACAO_SESSAO, email })); } catch { /* ok */ }
}

function lerSessao(): { ate: number; email: string } | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSAO) ?? "null");
    return s && s.ate > Date.now() && typeof s.email === "string" && CONTAS.some((c) => c.email === s.email) ? s : null;
  } catch {
    return null;
  }
}

export function sessaoAtiva(): boolean {
  if (modoNuvem) return nuvemEmail !== "";
  return lerSessao() !== null;
}

export function emailAdmin(): string {
  if (modoNuvem) return nuvemEmail;
  return lerSessao()?.email ?? "";
}

export function sair(): void {
  if (supabase) { nuvemEmail = ""; void supabase.auth.signOut(); return; }
  try { sessionStorage.removeItem(SESSAO); } catch { /* ok */ }
}
