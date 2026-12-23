// Ligação com o arquivo do computador (Chrome e Edge). Guarda só o "atalho", nunca as vendas.
export type Handle = FileSystemFileHandle & {
  requestPermission(o: { mode: "read" }): Promise<PermissionState>;
};

type Seletor = (o: { types: { description: string; accept: Record<string, string[]> }[] }) => Promise<Handle[]>;

const seletor = () => (globalThis as { showOpenFilePicker?: Seletor }).showOpenFilePicker;

export const PODE_LIGAR = !!seletor();

// continua ligada quando a pessoa troca de aba na plataforma
export let ligada: Handle | null = null;
// última versão do arquivo já enviada à equipe: reabrir a aba não pode reenviar por cima dos outros
export let enviada = "";
export const marcarEnviada = (versao: string) => { enviada = versao; };

function guardado<T>(modo: IDBTransactionMode, acao: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    const pedido = indexedDB.open("apice-vendas", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("arquivo");
    pedido.onerror = () => erro(pedido.error);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      const r = acao(banco.transaction("arquivo", modo).objectStore("arquivo"));
      r.onsuccess = () => { banco.close(); ok(r.result); };
      r.onerror = () => { banco.close(); erro(r.error); };
    };
  });
}

export async function escolher(): Promise<Handle | null> {
  try {
    const [h] = await seletor()!({
      types: [{
        description: "Planilha de vendas",
        accept: {
          "text/plain": [".csv", ".txt"],
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx", ".xlsm"],
        },
      }],
    });
    return h ?? null;
  } catch {
    return null; // a pessoa fechou a janela
  }
}

export function ligar(h: Handle) {
  ligada = h;
  enviada = "";
  guardado("readwrite", (s) => s.put(h, "ultima")).catch(() => {});
}

/** Para de acompanhar, mas lembra o arquivo para "Religar". */
export function desligar() {
  ligada = null;
}

export function esquecer() {
  ligada = null;
  guardado("readwrite", (s) => s.delete("ultima")).catch(() => {});
}

export async function ultima(): Promise<Handle | null> {
  return (await guardado<Handle | undefined>("readonly", (s) => s.get("ultima"))) ?? null;
}
