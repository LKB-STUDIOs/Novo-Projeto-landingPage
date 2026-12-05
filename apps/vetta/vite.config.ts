import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** CSP injetada só no build. O sistema não fala com nenhum servidor externo: tudo fica no navegador. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

function csp(): Plugin {
  return {
    name: "vetta-csp",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace("<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  };
}

export default defineConfig({
  plugins: [react(), csp()],
  build: { target: ["es2022", "safari15"], assetsInlineLimit: 0, sourcemap: false },
});
