import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { SERVIDORES_DE_FOTOS } from './src/lib/util.ts';

/* Só vale na versão publicada; o modo de desenvolvimento precisa de scripts embutidos */
const CSP = `default-src 'self'; media-src 'self' blob:; img-src 'self' data: ${SERVIDORES_DE_FOTOS.map(h => `https://${h}`).join(' ')}; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'`;

export default defineConfig({
  base: './',
  build: { target: 'es2022', outDir: process.env.SAIDA || 'dist', emptyOutDir: true },
  plugins: [react(), tailwindcss(), {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }],
});
