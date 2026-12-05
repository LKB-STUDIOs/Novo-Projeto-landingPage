import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Estado } from "./tipos";
import { gerarSemente, VERSAO } from "./semente";
import { ErroNegocio } from "./acoes";
import { TODAS } from "./consultas";

const CHAVE = "vetta-dados";
const CHAVE_LOJA = "vetta-loja";

function carregar(): Estado {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) {
      const e = JSON.parse(bruto) as Estado;
      if (e.versao === VERSAO) return e;
    }
  } catch { /* dados corrompidos: gera de novo */ }
  return gerarSemente();
}

type Aviso = { id: number; texto: string; tipo: "ok" | "erro" };

type Ctx = {
  e: Estado;
  loja: string;
  setLoja: (l: string) => void;
  /** aplica uma operação; devolve o resultado ou undefined se deu erro de negócio (mostra aviso) */
  agir: <T>(fn: (rascunho: Estado) => T, ok?: string | ((r: T) => string)) => T | undefined;
  avisar: (texto: string, tipo?: "ok" | "erro") => void;
  avisos: Aviso[];
  restaurar: () => void;
  armazenamentoCheio: boolean;
};

const Contexto = createContext<Ctx | null>(null);

export function Provedor({ children }: { children: ReactNode }) {
  const [e, setE] = useState<Estado>(carregar);
  const ref = useRef(e);
  ref.current = e;
  const [loja, setLojaState] = useState<string>(() => localStorage.getItem(CHAVE_LOJA) ?? TODAS);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [cheio, setCheio] = useState(false);

  // salva com atraso para não travar a digitação
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(CHAVE, JSON.stringify(e));
        setCheio(false);
      } catch {
        setCheio(true);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [e]);

  const avisar = useCallback((texto: string, tipo: "ok" | "erro" = "ok") => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a.slice(-3), { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === "erro" ? 5200 : 3200);
  }, []);

  const agir = useCallback(<T,>(fn: (r: Estado) => T, ok?: string | ((r: T) => string)) => {
    const rascunho = structuredClone(ref.current);
    try {
      const r = fn(rascunho);
      ref.current = rascunho;
      setE(rascunho);
      if (ok) avisar(typeof ok === "string" ? ok : ok(r));
      return r;
    } catch (err) {
      if (err instanceof ErroNegocio) { avisar(err.message, "erro"); return undefined; }
      throw err;
    }
  }, [avisar]);

  const setLoja = (l: string) => {
    setLojaState(l);
    localStorage.setItem(CHAVE_LOJA, l);
  };

  const restaurar = () => {
    localStorage.removeItem(CHAVE);
    const novo = gerarSemente();
    ref.current = novo;
    setE(novo);
    avisar("Dados de demonstração restaurados.");
  };

  return (
    <Contexto.Provider value={{ e, loja, setLoja, agir, avisar, avisos, restaurar, armazenamentoCheio: cheio }}>
      {children}
    </Contexto.Provider>
  );
}

export function useSistema() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useSistema fora do Provedor");
  return c;
}

/** rota pelo # (funciona em qualquer hospedagem estática): #/modulo/aba */
export function useRota() {
  const ler = () => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [partes, setPartes] = useState(ler);
  useEffect(() => {
    const f = () => setPartes(ler());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return partes;
}
export const ir = (caminho: string) => { window.location.hash = "/" + caminho.replace(/^\//, ""); };
