import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Content-Security-Policy injetada só no build (o servidor de desenvolvimento usa scripts inline).
 * O site público não envia dados (o contato vira um link de WhatsApp). A única conexão externa
 * é a da Plataforma (/admin) com o Supabase, liberada só para o endereço do projeto configurado.
 * frame-ancestors e HSTS não funcionam via <meta>: ficam em public/_headers e vercel.json.
 */
function montarCSP(supabase: string) {
  return [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob: https://images.unsplash.com",
  "font-src 'self'",
  `connect-src 'self'${supabase ? ` ${supabase}` : ""}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
  ].join("; ");
}

/** Origem do Supabase (só https), para a CSP. Vazio se não estiver configurado. */
function origemSupabase(mode: string): string {
  const url = loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_URL ?? "";
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" ? u.origin : "";
  } catch {
    return "";
  }
}

function securityHeaders(csp: string): Plugin {
  return {
    name: "lbk-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<!--CSP-->",
        `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  };
}

export default defineConfig(({ mode }) => ({
  // GitHub Pages publica em /<repositório>/; em domínio próprio ou Vercel, BASE_PATH=/
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), securityHeaders(montarCSP(origemSupabase(mode)))],
  build: {
    // Safari 15+ (iPads antigos incluídos)
    target: ["es2022", "safari15"],
    cssTarget: ["safari15"],
    sourcemap: false,
    // todo o CSS num arquivo só, carregado no <head>: nenhuma página depende de baixar
    // CSS depois (o Safari do iPad falhava nesse passo e derrubava o site)
    cssCodeSplit: false,
    // nada de fontes ou imagens embutidas como data: — mantém a CSP restrita
    assetsInlineLimit: 0,
  },
  test: { environment: "node" },
}));
