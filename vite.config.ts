import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Content-Security-Policy injetada só no build (o servidor de desenvolvimento usa scripts inline).
 * O site não tem formulário que envie dados. Destinos externos: o WhatsApp, o coletor de métricas
 * (se VITE_METRICAS_URL estiver definida), a API da Plataforma /admin (VITE_API_URL) e, só na aba
 * Vídeos de /admin, as APIs do Google em
 * www.googleapis.com.
 * frame-ancestors e HSTS não funcionam via <meta>: ficam em public/_headers e vercel.json.
 */
const METRICAS = process.env.VITE_METRICAS_URL ? ` ${new URL(process.env.VITE_METRICAS_URL).origin}` : "";
const API_PLATAFORMA = process.env.VITE_API_URL ? ` ${new URL(process.env.VITE_API_URL).origin}` : "";

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob: https://images.unsplash.com",
  "font-src 'self'",
  `connect-src 'self' https://www.googleapis.com${METRICAS}${API_PLATAFORMA}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

function securityHeaders(): Plugin {
  return {
    name: "lbk-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<!--CSP-->",
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  // GitHub Pages publica em /<repositório>/; em domínio próprio ou Vercel, BASE_PATH=/
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), securityHeaders()],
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
});
