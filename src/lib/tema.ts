/*
 * Tema do site: escuro (principal da identidade Ápice) ou claro (alternativo).
 * Fica guardado no navegador e é aplicado no <html> como data-tema="claro".
 */
export type Tema = "escuro" | "claro";
const CHAVE = "apice-tema";

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE) === "claro" ? "claro" : "escuro";
  } catch {
    return "escuro";
  }
}

export function aplicarTema(tema: Tema) {
  const html = document.documentElement;
  if (tema === "claro") html.dataset.tema = "claro";
  else delete html.dataset.tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tema === "claro" ? "#f5f7fa" : "#0f1e3d");
}

export function salvarTema(tema: Tema) {
  aplicarTema(tema);
  try { localStorage.setItem(CHAVE, tema); } catch { /* sem storage: vale só nesta visita */ }
}
