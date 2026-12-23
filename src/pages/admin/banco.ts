/** Leitura e gravação dos dados da plataforma pela API (Postgres no Render). */
import { chamar } from "./api";
import { validarEstado, type Estado, type ItemDe, type Tabela } from "./dados";

export async function buscarTudo(aoDemorar?: () => void): Promise<Estado> {
  return validarEstado(await chamar("GET", "/api/dados", undefined, aoDemorar));
}

export async function gravar<T extends Tabela>(tabela: T, item: ItemDe<T>): Promise<void> {
  await chamar("PUT", `/api/${tabela}/${item.id}`, item);
}

export async function excluir(tabela: Tabela, id: string): Promise<void> {
  await chamar("DELETE", `/api/${tabela}/${id}`);
}

/** Troca todos os dados de uma vez (restaurar backup, exemplo, apagar tudo). Tudo ou nada. */
export async function substituirTudo(e: Estado): Promise<void> {
  await chamar("PUT", "/api/dados", e);
}
