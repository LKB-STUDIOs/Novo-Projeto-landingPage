/** Leitura e gravação dos dados da plataforma no Postgres do Supabase. */
import { cliente } from "./supabase";
import { deLinhas, paraLinha, type Estado, type Tabela, type ItemDe } from "./dados";

function falha(error: { message: string; code?: string } | null): never {
  const msg = error?.code === "42501" || /row-level security|permission/i.test(error?.message ?? "")
    ? "Sem permissão. Entre de novo com uma conta de administrador."
    : /fetch|network/i.test(error?.message ?? "")
      ? "Sem conexão com o banco. Confira a internet e tente de novo."
      : "O banco recusou a operação. Confira os dados e tente de novo.";
  throw new Error(msg);
}

export async function buscarTudo(): Promise<Estado> {
  const sb = cliente();
  const [l, p, f] = await Promise.all([
    sb.from("leads").select("*").order("criado_em", { ascending: false }),
    sb.from("projetos").select("*"),
    sb.from("lancamentos").select("*").order("data", { ascending: false }),
  ]);
  for (const r of [l, p, f]) if (r.error) falha(r.error);
  return deLinhas({ leads: l.data, projetos: p.data, lancamentos: f.data });
}

export async function gravar<T extends Tabela>(tabela: T, item: ItemDe<T>): Promise<void> {
  const { error } = await cliente().from(tabela).upsert(paraLinha(tabela, item));
  if (error) falha(error);
}

export async function excluir(tabela: Tabela, id: string): Promise<void> {
  // com RLS, um DELETE sem permissão não dá erro: só apaga 0 linhas. Por isso pedimos as linhas
  // apagadas de volta e tratamos "nenhuma" como recusa.
  const { data, error } = await cliente().from(tabela).delete().eq("id", id).select("id");
  if (error) falha(error);
  if (!data?.length) falha({ message: "row-level security: nenhuma linha apagada" });
}

/** Troca todos os dados de uma vez (restaurar backup, exemplo, apagar tudo). Tudo ou nada. */
export async function substituirTudo(e: Estado): Promise<void> {
  const dados = {
    leads: e.leads.map((x) => paraLinha("leads", x)),
    projetos: e.projetos.map((x) => paraLinha("projetos", x)),
    lancamentos: e.lancamentos.map((x) => paraLinha("lancamentos", x)),
  };
  const { error } = await cliente().rpc("importar_dados", { dados });
  if (error) falha(error);
}
