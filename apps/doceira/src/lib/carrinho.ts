import { useSyncExternalStore } from "react";
import { LOJA, produtoPorId, type Produto } from "../data/catalogo";

export type Linha = {
  key: string;
  produtoId: string;
  varId?: string;
  qtd: number;
  sabor?: string;
  kg?: number;
  topper?: boolean;
  texto?: string;
};

const CHAVE = "doceira-carrinho-v1";

function ler(): Linha[] {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    if (!Array.isArray(bruto)) return [];
    // descarta qualquer coisa que não bata com o catálogo atual
    return bruto.filter(
      (l): l is Linha =>
        l && typeof l.key === "string" && typeof l.qtd === "number" && l.qtd > 0 && !!produtoPorId(l.produtoId),
    );
  } catch {
    return [];
  }
}

let linhas: Linha[] = ler();
let aberto = false;
const ouvintes = new Set<() => void>();
const avisar = () => {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(linhas));
  } catch {
    /* modo privado: segue sem salvar */
  }
  ouvintes.forEach((f) => f());
};

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

export const useLinhas = () => useSyncExternalStore(assinar, () => linhas);
export const useGaveta = () => useSyncExternalStore(assinar, () => aberto);

export function abrirGaveta(v: boolean) {
  aberto = v;
  ouvintes.forEach((f) => f());
}

export function adicionar(nova: Omit<Linha, "key">) {
  const key = [nova.produtoId, nova.varId, nova.sabor, nova.kg, nova.topper ? "t" : "", nova.texto ?? ""].join("|");
  const existente = linhas.find((l) => l.key === key);
  linhas = existente
    ? linhas.map((l) => (l.key === key ? { ...l, qtd: l.qtd + nova.qtd } : l))
    : [...linhas, { ...nova, key }];
  avisar();
}

export function mudarQtd(key: string, qtd: number) {
  linhas = linhas.map((l) => (l.key === key ? { ...l, qtd } : l)).filter((l) => l.qtd > 0);
  avisar();
}

export function remover(key: string) {
  linhas = linhas.filter((l) => l.key !== key);
  avisar();
}

export function limpar() {
  linhas = [];
  avisar();
}

/* ---------- cálculos ---------- */

export function descricaoLinha(l: Linha) {
  const p = produtoPorId(l.produtoId)!;
  const v = "variantes" in p ? p.variantes.find((x) => x.id === l.varId) : undefined;
  return { p, v };
}

/** preço de UMA unidade da linha (um bolo, um kit, um salgadinho…) */
export function precoUnitario(l: Linha): number {
  const { p, v } = descricaoLinha(l);
  switch (p.modo) {
    case "bolo":
      return p.precoKg * (l.kg ?? 1) + (l.topper ? LOJA.topperPreco : 0);
    case "kit":
      return p.preco;
    default:
      return v?.preco ?? 0;
  }
}

export const totalLinha = (l: Linha) => Math.round(precoUnitario(l) * l.qtd * 100) / 100;

export const subtotal = (ls: Linha[]) => Math.round(ls.reduce((s, l) => s + totalLinha(l), 0) * 100) / 100;

export const totalItens = (ls: Linha[]) => ls.length;

/** Pedido mínimo por grupo (ex.: copinhos somam 50 unidades). Devolve os avisos. */
export function avisosDeMinimo(ls: Linha[]): string[] {
  const grupos = new Map<string, { nome: string; min: number; qtd: number }>();
  for (const l of ls) {
    const p: Produto = produtoPorId(l.produtoId)!;
    if (p.modo === "unidade" && p.grupo) {
      const g = grupos.get(p.grupo.id) ?? { nome: p.grupo.nome, min: p.grupo.min, qtd: 0 };
      g.qtd += l.qtd;
      grupos.set(p.grupo.id, g);
    }
  }
  return [...grupos.values()]
    .filter((g) => g.qtd < g.min)
    .map((g) => `${g.nome}: pedido mínimo de ${g.min} unidades (faltam ${g.min - g.qtd}).`);
}

/** Primeira data possível para encomenda (hoje + dias de antecedência), no formato AAAA-MM-DD. */
export function dataMinima(hoje = new Date()): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + LOJA.diasAntecedencia);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
