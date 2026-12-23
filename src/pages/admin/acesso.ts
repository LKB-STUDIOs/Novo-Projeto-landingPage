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

import * as nuvem from "./nuvem";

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
  return CONTAS.length > 0;
}

async function conferir(email: string, senha: string): Promise<boolean> {
  const c = contaDe(email);
  // sempre deriva, para o tempo de resposta não revelar se o e-mail existe
  const hash = await derivar(senha, c?.sal ?? "00".repeat(16));
  return c !== null && iguais(hash, c.hash);
}

export async function entrar(email: string, senha: string): Promise<boolean> {
  // com servidor, quem confere a senha é ele
  if (nuvem.COMPARTILHADO) return nuvem.entrar(email, senha);
  const ok = await conferir(email, senha);
  if (ok) abrirSessao(normalizar(email));
  return ok;
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  const email = emailAdmin();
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
  return nuvem.COMPARTILHADO ? nuvem.sessao() !== null : lerSessao() !== null;
}

export function emailAdmin(): string {
  return (nuvem.COMPARTILHADO ? nuvem.sessao() : lerSessao())?.email ?? "";
}

export function sair(): void {
  if (nuvem.COMPARTILHADO) return nuvem.sair();
  try { sessionStorage.removeItem(SESSAO); } catch { /* ok */ }
}
