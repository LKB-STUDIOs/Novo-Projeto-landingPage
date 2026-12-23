/**
 * Medição de CTR por origem de tráfego, para o painel em painel-ctr/.
 * Conta, no máximo uma vez por aba, a visita e a abertura do WhatsApp. Não usa cookies e
 * envia só o tipo do evento e o nome da origem, nunca dados da pessoa.
 * Fica desligada enquanto VITE_METRICAS_URL não estiver definida.
 */
import { WHATSAPP_NUMERO } from "./contato";

export type TipoEvento = "visita" | "clique";

const CHAVE = "apice-metricas";

const CONHECIDAS: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "facebook"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)github\.com$/, "github"],
];

/** Deixa só letras sem acento, números e . _ - (o servidor exige o mesmo formato). */
export function limparOrigem(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 40);
}

/** utm_source manda; sem ele, vale o site de onde a pessoa veio. */
export function origemDaVisita(endereco: string, referencia: string): string {
  const url = new URL(endereco);
  const utm = limparOrigem(url.searchParams.get("utm_source") ?? "");
  if (utm) return utm;
  let host = "";
  try { host = new URL(referencia).hostname; } catch { /* sem referência */ }
  if (!host || host === url.hostname) return "direto";
  return CONHECIDAS.find(([padrao]) => padrao.test(host))?.[1] ?? (limparOrigem(host.replace(/^www\./, "")) || "direto");
}

export const ehLinkDeContato = (href: string) => href.startsWith(`https://wa.me/${WHATSAPP_NUMERO}`);

type Estado = { origem: string; clicou: boolean };

const destino = import.meta.env.VITE_METRICAS_URL as string | undefined;
let estado: Estado | null = null;

function enviar(tipo: TipoEvento, origem: string) {
  // texto simples: o navegador envia a outro domínio sem consulta prévia de CORS
  try { navigator.sendBeacon(destino!, JSON.stringify({ tipo, origem })); } catch { /* medir nunca quebra o site */ }
}

const guardar = () => {
  try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem storage: vale só em memória */ }
};

export function registrarContato() {
  if (!estado || estado.clicou) return;
  estado.clicou = true;
  guardar();
  enviar("clique", estado.origem);
}

export function iniciarMetricas() {
  if (!destino || estado) return;
  // a equipe em /admin não é visitante; quem pede para não ser rastreado não é contado
  if (location.pathname.includes("/admin")) return;
  if (navigator.doNotTrack === "1" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;

  try { estado = JSON.parse(sessionStorage.getItem(CHAVE) ?? "null") as Estado | null; } catch { /* sem storage */ }
  if (!estado) {
    estado = { origem: origemDaVisita(location.href, document.referrer), clicou: false };
    guardar();
    enviar("visita", estado.origem);
  }

  // "auxclick" cobre o clique com o botão do meio
  const aoClicar = (e: MouseEvent) => {
    if (e.button > 1) return;
    const link = (e.target as Element | null)?.closest?.("a[href]");
    if (link && ehLinkDeContato((link as HTMLAnchorElement).href)) registrarContato();
  };
  document.addEventListener("click", aoClicar, true);
  document.addEventListener("auxclick", aoClicar, true);
}
