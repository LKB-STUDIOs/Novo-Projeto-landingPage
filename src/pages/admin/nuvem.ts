/**
 * Banco online (Supabase). Os dados ficam na nuvem e aparecem em tempo real
 * para os três sócios, em qualquer aparelho. A chave "anon" é pública por
 * natureza: quem protege os dados é o login + as regras RLS do banco
 * (veja supabase/schema.sql).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { novoId } from "./dados";

const URL_ = String(import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const CHAVE = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

export const nuvemConfigurada = Boolean(URL_ && CHAVE);
export const supabase: SupabaseClient | null = nuvemConfigurada
  ? createClient(URL_, CHAVE, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

export type Linha = { id: string };

/** Lista uma tabela, mantém ela atualizada em tempo real e oferece salvar/remover. */
export function useTabela<T extends Linha>(tabela: string, ordem: { coluna: string; asc?: boolean } = { coluna: "criado_em", asc: false }) {
  const [linhas, setLinhas] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from(tabela).select("*").order(ordem.coluna, { ascending: ordem.asc ?? false });
    if (error) setErro("Não foi possível carregar os dados. Confira a conexão.");
    else { setLinhas((data ?? []) as T[]); setErro(""); }
    setCarregando(false);
  }, [tabela, ordem.coluna, ordem.asc]);

  useEffect(() => {
    if (!supabase) return;
    carregar();
    const canal = supabase
      .channel(`tabela-${tabela}-${novoId()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: tabela }, () => carregar())
      .subscribe();
    const reabrir = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", reabrir);
    return () => { document.removeEventListener("visibilitychange", reabrir); supabase?.removeChannel(canal); };
  }, [tabela, carregar]);

  const salvar = async (linha: Partial<T> & Linha): Promise<boolean> => {
    if (!supabase) return false;
    const { error } = await supabase.from(tabela).upsert(linha);
    if (error) { setErro("Não foi possível salvar. Tente de novo."); return false; }
    await carregar();
    return true;
  };
  const remover = async (id: string): Promise<boolean> => {
    if (!supabase) return false;
    const { error } = await supabase.from(tabela).delete().eq("id", id);
    if (error) { setErro("Não foi possível excluir. Tente de novo."); return false; }
    await carregar();
    return true;
  };
  return { linhas, carregando, erro, salvar, remover, recarregar: carregar };
}

export type Socio = { email: string; nome: string };
export function useSocios(): { socios: Socio[]; eu: Socio | null } {
  const [socios, setSocios] = useState<Socio[]>([]);
  const [eu, setEu] = useState<Socio | null>(null);
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const { data } = await supabase!.from("socios").select("email,nome").order("nome");
      const { data: u } = await supabase!.auth.getUser();
      const lista = (data ?? []) as Socio[];
      setSocios(lista);
      setEu(lista.find((s) => s.email === u.user?.email?.toLowerCase()) ?? null);
    })();
  }, []);
  return { socios, eu };
}

export type Voto = { pauta_id: string; user_id: string; nome: string; voto: "sim" | "nao" | "abstencao" };
export function useVotos() {
  const [votos, setVotos] = useState<Voto[]>([]);
  const [uid, setUid] = useState("");
  const carregar = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from("votos").select("*");
    setVotos((data ?? []) as Voto[]);
  }, []);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? ""));
    carregar();
    const canal = supabase.channel(`votos-${novoId()}`).on("postgres_changes", { event: "*", schema: "public", table: "votos" }, () => carregar()).subscribe();
    return () => { supabase?.removeChannel(canal); };
  }, [carregar]);
  const votar = async (pauta_id: string, voto: Voto["voto"], nome: string) => {
    if (!supabase || !uid) return false;
    const { error } = await supabase.from("votos").upsert({ pauta_id, user_id: uid, nome, voto }, { onConflict: "pauta_id,user_id" });
    await carregar();
    return !error;
  };
  return { votos, uid, votar };
}
