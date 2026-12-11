// Servidor local para usar no computador: npm run build, depois npm run servidor
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('./dist', import.meta.url));
/* Os dados vêm de public/, para uma atualização valer sem refazer o build */
const DADOS = fileURLToPath(new URL('./public/dados', import.meta.url));
const PORTA = Number(process.env.PORTA) || 8123;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };

if (!await stat(join(RAIZ, 'index.html')).catch(() => false)) {
  console.error('O app ainda não foi montado. Rode: npm run build');
  process.exit(1);
}

/* Ao ligar, busca dados novos se os atuais têm mais de 12 horas (SEM_ATUALIZAR=1 desliga) */
if (!process.env.SEM_ATUALIZAR) {
  const idade = await stat(join(DADOS, 'oficial.json')).then(s => Date.now() - s.mtimeMs, () => Infinity);
  if (idade > 12 * 36e5) import('./atualizar.mjs')
    .then(m => m.atualizar())
    .then(r => {
      console.log('Dados atualizados:', r.resumo.eventos, 'eventos,', r.resumo.carros, 'carros');
      r.resumo.avisos.forEach(a => console.log('Aviso:', a));
    }, f => console.log('Não atualizei os dados:', f.message));
}

createServer(async (req, res) => {
  try {
    let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (caminho.endsWith('/')) caminho += 'index.html';
    const [pasta, resto] = caminho.startsWith('/dados/') ? [DADOS, caminho.slice('/dados/'.length)] : [RAIZ, caminho];
    const arquivo = normalize(join(pasta, resto));
    if (!arquivo.startsWith(pasta + sep)) throw new Error('fora da pasta');
    const corpo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(corpo);
  } catch {
    res.writeHead(404);
    res.end('Não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`Legends Database em http://localhost:${PORTA}`));
