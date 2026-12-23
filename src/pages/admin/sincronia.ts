/*
 * Mantém um documento igual entre os computadores: envia o que mudou aqui
 * e busca o que mudou lá, um pedido de cada vez.
 */
import type { Documento, Transporte } from "./nuvem";

export type Opcoes = {
  aplicar: (doc: Documento) => void;
  /** texto para mostrar na tela; vazio = tudo certo */
  avisar: (texto: string) => void;
  /** true: em disputa, o que está aqui vale (planilha ligada: o arquivo é a verdade) */
  sobrescreve?: boolean;
};

export function sincronizar(t: Transporte, op: Opcoes) {
  let versao = -1; // -1: ainda não li o servidor
  let pendente: { dados: unknown } | null = null;
  let ocupado: Promise<void> | null = null;
  let parado = false;

  async function passo() {
    if (versao < 0) {
      const doc = await t.ler(versao);
      if (!doc || parado) return;
      versao = doc.versao;
      // o que foi feito antes da primeira leitura só vai se sobrescrever for permitido
      if (!pendente || !op.sobrescreve) { pendente = null; op.aplicar(doc); }
      op.avisar("");
    }
    while (pendente && !parado) {
      const envio: { dados: unknown } = pendente;
      const r = await t.gravar(versao, envio.dados);
      if ("conflito" in r) {
        versao = r.conflito.versao;
        if (op.sobrescreve) continue;
        pendente = null;
        op.aplicar(r.conflito);
        op.avisar(`${r.conflito.por || "Outra pessoa"} salvou antes de você. Sua última alteração não entrou: confira e faça de novo.`);
        return;
      }
      versao = r.versao;
      if (pendente === envio) pendente = null;
      op.avisar("");
    }
    const doc = await t.ler(versao);
    if (doc && !pendente && !parado) {
      versao = doc.versao;
      op.aplicar(doc);
    }
  }

  function atualizar(): Promise<void> {
    ocupado ??= passo()
      .catch((e: unknown) => {
        op.avisar(`${e instanceof Error ? e.message : "Sem conexão."}${pendente ? " Ainda não salvo: vou tentar de novo." : ""}`);
      })
      .finally(() => { ocupado = null; });
    return ocupado;
  }

  return {
    atualizar,
    enviar(dados: unknown) {
      pendente = { dados };
      // se já há um passo rodando, ele pode ter passado do envio: roda outro depois
      return (ocupado ?? Promise.resolve()).then(atualizar);
    },
    temPendencia: () => pendente !== null,
    parar() { parado = true; },
  };
}
