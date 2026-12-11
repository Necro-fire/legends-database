/* Segundo passo do build: gera o sw.js já com a lista dos arquivos e uma versão calculada deles */
import { defineConfig } from 'vite';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const saida = process.env.SAIDA || 'dist';
const listar = (pasta: string): string[] => readdirSync(pasta).flatMap(nome => {
  const caminho = join(pasta, nome);
  return statSync(caminho).isDirectory() ? listar(caminho) : [caminho];
});

export default defineConfig(() => {
  const arquivos = listar(saida).map(c => relative(saida, c).replaceAll('\\', '/'))
    .filter(c => c !== 'sw.js' && !c.startsWith('dados/') && !c.startsWith('trilha-livre/') && !c.startsWith('abertura/')).sort();
  const hash = createHash('sha256');
  for (const a of arquivos) hash.update(a).update(readFileSync(join(saida, a)));
  return {
    publicDir: false,
    define: {
      __ARQUIVOS__: JSON.stringify(['./', ...arquivos]),
      __VERSAO__: JSON.stringify('pwl-' + hash.digest('hex').slice(0, 12)),
    },
    build: {
      target: 'es2022',
      outDir: saida,
      emptyOutDir: false,
      lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'sw', fileName: () => 'sw.js' },
    },
  };
});
