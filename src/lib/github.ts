/* Backup das marcas num arquivo público do repositório do GitHub, num ramo só para isso (pedido do dono em 14/12/2026).
   O ramo `dados-marcas` não toca no `main`: não mexe no app, no coletor nem na publicação.
   Ler é aberto (repositório público, sem senha): é o que traz as marcas de volta num app recém-instalado.
   Gravar precisa de um token do GitHub que o dono cola no menu e que fica SÓ neste aparelho (localStorage):
   nunca no código nem no repositório, porque o app é público e o GitHub revoga tokens expostos.
   O token deve ser "fine-grained", só para este repositório, com permissão Contents: Read and write.
   Cada gravação vira um commit, então o histórico das marcas fica visível no GitHub. */

/* Onde ficam os dados. Deixe `dono` vazio para desligar. */
export const GITHUB = { dono: 'Necro-fire', repositorio: 'legends-database', ramo: 'dados-marcas', arquivo: 'marcas.json' };

export const MENSAGEM_SEM_TOKEN = 'Falta o token do GitHub para salvar. Cole o token no menu (seção Nuvem).';

const CHAVE = 'ld.githubToken';
export const lerToken = () => { try { return localStorage.getItem(CHAVE) ?? ''; } catch { return ''; } };
export const guardarToken = (t: string) => {
  const limpo = t.trim();
  if (limpo) localStorage.setItem(CHAVE, limpo); else localStorage.removeItem(CHAVE);
};

const API = () => `https://api.github.com/repos/${GITHUB.dono}/${GITHUB.repositorio}/contents/${GITHUB.arquivo}`;
const LEITURA = () => `${API()}?ref=${encodeURIComponent(GITHUB.ramo)}`;
const cabecalho = (extra: Record<string, string> = {}) => ({
  Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
  ...(lerToken() && { Authorization: `Bearer ${lerToken()}` }), ...extra,
});

const paraBase64 = (s: string) => { let r = ''; new TextEncoder().encode(s).forEach(b => { r += String.fromCharCode(b); }); return btoa(r); };
const deBase64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

let sha = ''; // versão do arquivo que o GitHub exige para aceitar uma gravação

async function pedir(url: string, opcoes: RequestInit) {
  try { return await fetch(url, { ...opcoes, cache: 'no-store' }); }
  catch { throw new Error('Sem conexão com o GitHub.'); }
}

export async function lerDoGithub(): Promise<string | null> {
  const r = await pedir(LEITURA(), { headers: cabecalho() });
  if (r.status === 404) { sha = ''; return null; } // arquivo ainda não existe (ou repositório não encontrado)
  if (r.status === 401) throw new Error('O token do GitHub não vale mais. Cole um novo no menu.');
  if (!r.ok) throw new Error(`O GitHub respondeu com erro ${r.status}.`);
  const d = await r.json();
  sha = d.sha ?? '';
  return deBase64(d.content ?? '');
}

export async function gravarNoGithub(texto: string) {
  if (!lerToken()) throw new Error(MENSAGEM_SEM_TOKEN);
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const r = await pedir(API(), {
      method: 'PUT', headers: cabecalho({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ message: 'Atualiza marcas do app', content: paraBase64(texto), branch: GITHUB.ramo, ...(sha && { sha }) }),
    });
    if (r.ok) { sha = (await r.json()).content?.sha ?? sha; return; }
    if (r.status === 409 || r.status === 422) { await lerDoGithub(); continue; } // alguém mexeu no arquivo: pega a versão nova e tenta de novo
    if (r.status === 401) throw new Error('O token do GitHub não vale mais. Cole um novo no menu.');
    if (r.status === 403 || r.status === 404) throw new Error(`O GitHub recusou. Confira se o repositório ${GITHUB.dono}/${GITHUB.repositorio} tem o ramo ${GITHUB.ramo} e se o token tem permissão Contents: Read and write nele.`);
    throw new Error(`O GitHub respondeu com erro ${r.status}.`);
  }
  throw new Error('Não consegui salvar no GitHub (conflito). Tente de novo.');
}
