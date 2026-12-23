/*
 * Idioma do site: português (Brasil), inglês (EUA) ou espanhol.
 * A escolha fica no navegador; na primeira visita segue o idioma do próprio navegador.
 */
import { useSyncExternalStore } from "react";

export type Idioma = "pt" | "en" | "es";

export const IDIOMAS: { id: Idioma; sigla: string; nome: string; lang: string }[] = [
  { id: "pt", sigla: "PT", nome: "Português (Brasil)", lang: "pt-BR" },
  { id: "en", sigla: "EN", nome: "English (US)", lang: "en-US" },
  { id: "es", sigla: "ES", nome: "Español", lang: "es" },
];

const CHAVE = "apice-idioma";

/** Primeiro idioma do navegador que o site fala; sem nenhum, português. */
export function detectarIdioma(salvo: string | null, navegador: readonly string[]): Idioma {
  const achar = (codigo: string) => IDIOMAS.find((i) => i.id === codigo.slice(0, 2).toLowerCase())?.id;
  return (salvo && achar(salvo)) || navegador.map(achar).find(Boolean) || "pt";
}

function inicial(): Idioma {
  let salvo: string | null = null;
  try { salvo = localStorage.getItem(CHAVE); } catch { /* sem storage */ }
  return detectarIdioma(salvo, typeof navigator === "undefined" ? [] : navigator.languages ?? []);
}

let atual: Idioma | undefined;
const ouvintes = new Set<() => void>();
export const idiomaAtual = (): Idioma => (atual ??= inicial());

export function aplicarIdioma(idioma: Idioma = idiomaAtual()) {
  document.documentElement.lang = IDIOMAS.find((i) => i.id === idioma)!.lang;
}

export function trocarIdioma(idioma: Idioma) {
  atual = idioma;
  aplicarIdioma(idioma);
  try { localStorage.setItem(CHAVE, idioma); } catch { /* sem storage: vale só nesta visita */ }
  ouvintes.forEach((f) => f());
}

const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export const useIdioma = () => useSyncExternalStore(assinar, idiomaAtual, idiomaAtual);
