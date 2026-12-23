import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente do Supabase da Plataforma Ápice.
 *
 * A URL e a chave pública (publishable/anon) vão no site de propósito: elas só
 * identificam o projeto. Quem protege os dados é o RLS do banco
 * (supabase/migrations): só usuários da tabela public.admins leem ou gravam.
 * Nunca coloque a chave service_role/secret em variáveis VITE_.
 */
const url = String(import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const chave = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

export const configurado = /^https:\/\/\S+$/.test(url) && chave.length > 20;

/** A sessão fica no sessionStorage: fechar o navegador encerra o login. */
export const supabase: SupabaseClient | null = configurado
  ? createClient(url, chave, {
      auth: {
        storageKey: "apice-admin-auth",
        storage: typeof sessionStorage !== "undefined" ? sessionStorage : undefined,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function cliente(): SupabaseClient {
  if (!supabase) throw new Error("O Supabase não está configurado neste deploy.");
  return supabase;
}
