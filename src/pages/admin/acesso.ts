/**
 * Login da Plataforma Ápice pelo Supabase Auth (e-mail e senha).
 *
 * Não existe cadastro pelo site: as contas são criadas no painel do Supabase e
 * liberadas na tabela public.admins (veja supabase/LEIA-ME.md). Quem entra com
 * uma conta que não está em admins é desconectado na hora.
 */
import { cliente, configurado } from "./supabase";

export const SENHA_MINIMA = 8;
export { configurado };

export type Sessao = { email: string };

async function ehAdmin(): Promise<boolean> {
  const { data, error } = await cliente().rpc("is_admin");
  return !error && data === true;
}

/** Sessão válida de um administrador, ou null. */
export async function sessaoAtual(): Promise<Sessao | null> {
  if (!configurado) return null;
  const { data } = await cliente().auth.getSession();
  const email = data.session?.user.email;
  if (!email) return null;
  if (!(await ehAdmin())) {
    await cliente().auth.signOut();
    return null;
  }
  return { email };
}

export type ResultadoEntrada = "ok" | "invalido" | "sem-permissao" | "falha";

export async function entrar(email: string, senha: string): Promise<ResultadoEntrada> {
  const { data, error } = await cliente().auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error || !data.session) {
    return error && /invalid|credentials|not confirmed/i.test(error.message) ? "invalido" : error ? "falha" : "invalido";
  }
  if (!(await ehAdmin())) {
    await cliente().auth.signOut();
    return "sem-permissao";
  }
  return "ok";
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  if (nova.length < SENHA_MINIMA) throw new Error(`A nova senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
  const sb = cliente();
  const { data } = await sb.auth.getUser();
  const email = data.user?.email;
  if (!email) throw new Error("Sua sessão expirou. Entre de novo.");
  // confirma a senha atual antes de trocar
  const confere = await sb.auth.signInWithPassword({ email, password: atual });
  if (confere.error) throw new Error("A senha atual não confere.");
  const { error } = await sb.auth.updateUser({ password: nova });
  if (error) throw new Error(/weak|short|characters/i.test(error.message) ? "Essa senha é fraca demais. Use letras, números e símbolos." : "Não foi possível trocar a senha.");
}

export async function sair(): Promise<void> {
  if (configurado) await cliente().auth.signOut();
}

/** Avisa quando a sessão termina (saiu em outra aba, token expirou etc.). */
export function aoSair(cb: () => void): () => void {
  if (!configurado) return () => {};
  const { data } = cliente().auth.onAuthStateChange((evento, sessao) => {
    if (evento === "SIGNED_OUT" || !sessao) cb();
  });
  return () => data.subscription.unsubscribe();
}
