import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Content-Security-Policy do Support Cell Lab (site e painel). 'wasm-unsafe-eval' e worker blob: são para o
 * decodificador Draco dos modelos 3D (WebAssembly em worker); não liberam eval de JavaScript.
 * data:/blob: em img e connect: texturas embutidas nos arquivos .glb.
 * Injetada só no build: o servidor de desenvolvimento usa scripts inline.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

function csp(): Plugin {
  return {
    name: "support-cell-lab-csp",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace("<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), csp()],
  build: {
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      // duas páginas: o site e o painel da loja (painel/index.html)
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        painel: resolve(import.meta.dirname, 'painel/index.html'),
      },
      output: {
        // React separado do 3D: assim o painel não baixa o three.js
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 3 },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 2 },
            { name: 'r3f', test: /node_modules[\\/]@react-three[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
})
