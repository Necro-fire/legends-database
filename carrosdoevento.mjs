// Carros principal e de suporte de cada evento, lidos da wiki de fãs (asphalt.fandom.com, CC BY-SA).
// A página da atualização ("<temporada> Update") lista os eventos com link para a página de cada um;
// casamos esses links com os eventos do site oficial e lemos os carros da página do evento.
// O que a wiki não traz fica de fora: o app mostra só o que foi encontrado.

import { recompensasDaPagina } from './premiosdoevento.mjs';

export const slug = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* Palavras que se repetem entre eventos e não ajudam a reconhecer qual é qual */
const FRACAS = new Set('special event tle tles weekend epic hunt star grand prix tour unleashed starway spotlight limited car the of rerun edition ed update'.split(' '));
const palavras = s => new Set(slug(s).split('-').filter(p => p && !FRACAS.has(p)));

const LIGACAO = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
/* A wiki escreve acentos como entidades HTML ("Citro&euml;n") */
const ENTIDADES = { euml: 'ë', eacute: 'é', egrave: 'è', ouml: 'ö', uuml: 'ü', auml: 'ä', iacute: 'í', oacute: 'ó', aacute: 'á', ccedil: 'ç', amp: '&', apos: "'", quot: '"' };
const decodificar = s => s.replace(/&(\w+);/g, (todo, e) => ENTIDADES[e] ?? todo);
export const ligacoes = texto => [...texto.matchAll(LIGACAO)].map(m => ({ alvo: decodificar(m[1].trim()), rotulo: decodificar((m[2] ?? m[1]).trim()) }))
  .filter(l => !/^(File|Category|Arquivo|Categoria):/i.test(l.alvo));

/* Tipo do evento no site e tipo da página na wiki precisam combinar: "Epic Hunt" não é "Star Hunt" */
function compativel(e, alvo) {
  if (e.tipo === 'club') return false;
  if (/star hunt/i.test(e.nome)) return /\(Star Hunt\)/.test(alvo);
  if (/epic hunt/i.test(e.nome)) return /\(Epic Hunt\)/.test(alvo);
  if (e.tipo === 'hunt') return /\(Car Hunt\)/.test(alvo);
  return !/\((Car Hunt|Star Hunt|Epic Hunt)\)/.test(alvo);
}

/* Links de eventos na seção "Events" da página da atualização */
const linksDeEventos = texto => {
  const secao = texto.split(/^==\s*Events\s*==/m)[1]?.split(/^==[^=]/m)[0] ?? '';
  const vistos = new Map();
  for (const l of ligacoes(secao)) {
    if (/\([^)]+\)$/.test(l.alvo) && !/Season Pass|Legend Pass|Showcase/.test(l.alvo)) vistos.set(l.alvo, l);
  }
  return [...vistos.values()];
};

function paginaDoEvento(e, links) {
  const meus = palavras(e.nome);
  if (!meus.size) return null;
  const ranque = links.filter(l => compativel(e, l.alvo)).map(l => {
    const dela = palavras(`${l.alvo} ${l.rotulo}`);
    return { l, nota: [...meus].filter(p => dela.has(p)).length / meus.size };
  }).sort((a, b) => b.nota - a.nota);
  return ranque[0]?.nota >= 0.6 ? ranque[0].l.alvo : null;
}

/* Carro principal e lista de carros, conforme o formato da página:
   1) quadro de informações do evento (main= e support=); 2) seção "Support cars" (Starway); 3) seção "Cars" */
function carrosDaPagina(texto) {
  const quadro = texto.match(/\{\{ALSpecialEventInfobox[\s\S]*?\n\}\}|\{\{ALSpecialEventInfobox[\s\S]*?\}\}/)?.[0] ?? '';
  const main = quadro.match(/\|\s*main\s*=([^\n]*)/)?.[1];
  const suporte = quadro.match(/\|\s*support\s*=([\s\S]*?)(?=\n\|\s*[a-z]+\s*=|\}\}\s*$)/i)?.[1];
  if (main || suporte) return { principal: main ? ligacoes(main)[0] : null, suporte: suporte ? ligacoes(suporte) : [] };

  const secao = texto.split(/^(?===[^=])/m).find(p => /^==\s*Cars( list)?\s*==/i.test(p));
  if (!secao) return null;
  const corpo = secao.replace(/^==[^\n]*\n/, '');
  const partes = corpo.split(/^===\s*Support cars?\s*===/im);
  if (partes.length > 1) {
    return { principal: ligacoes(partes[0])[0] ?? null, suporte: ligacoes(partes[1].split(/^===/m)[0]) };
  }
  return { principal: null, suporte: ligacoes(corpo.split(/^==[^=]/m)[0]) };
}

export async function lerPaginas(consultar, titulos) {
  const paginas = new Map();
  for (let i = 0; i < titulos.length; i += 20) {
    let continuar = {};
    do {
      const r = await consultar({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titulos.slice(i, i + 20).join('|'), ...continuar });
      const apelidos = new Map([...(r.query.normalized ?? []), ...(r.query.redirects ?? [])].map(x => [x.to, x.from]));
      for (const p of r.query.pages) {
        const texto = p.revisions?.[0]?.slots?.main?.content;
        if (!texto) continue;
        let titulo = p.title;
        while (apelidos.has(titulo)) { const de = apelidos.get(titulo); apelidos.delete(titulo); titulo = de; }
        paginas.set(titulo, texto);
      }
      continuar = r.continue;
    } while (continuar);
  }
  return paginas;
}

/* Devolve Map(id do evento -> { carros?: { principal, suporte }, recompensas? }), com ids de carros da lista do coletor ('' quando não se sabe o principal) */
export async function lerCarrosDosEventos({ consultar, temporada, eventos, carros, avisos }) {
  const resultado = new Map();
  try {
    const atualizacao = (await consultar({ action: 'parse', page: `${temporada} Update`, prop: 'wikitext', redirects: '1' })).parse?.wikitext;
    if (!atualizacao) throw new Error(`a página "${temporada} Update" não foi encontrada`);
    const links = linksDeEventos(atualizacao);
    if (!links.length) throw new Error('não achei a lista de eventos na página da atualização');

    const escolhidas = new Map(eventos.map(e => [e.id, e.pagina || paginaDoEvento(e, links)]).filter(([, alvo]) => alvo));
    const paginas = await lerPaginas(consultar, [...new Set(escolhidas.values())]);

    const porNome = new Map(carros.map(c => [slug(c.nome), c.id]));
    const semPar = new Set();
    const idDe = l => {
      if (!l) return '';
      const id = [l.alvo, l.rotulo, l.alvo.replace(/\s*\([^)]*\)$/, '')].map(slug).map(k => porNome.get(k)).find(Boolean);
      if (!id) semPar.add(l.alvo);
      return id ?? '';
    };

    for (const e of eventos) {
      const alvo = escolhidas.get(e.id), texto = alvo && paginas.get(alvo);
      if (!texto) continue;
      const item = {};
      const achados = carrosDaPagina(texto);
      if (achados) {
        /* Sem "main=", o carro que dá nome à página ("Koenigsegg Sadair's Spear (Drive Syndicate)") é o principal */
        const doTitulo = porNome.get(slug(alvo.replace(/\s*\([^)]*\)$/, ''))) ?? '';
        const principal = idDe(achados.principal) || doTitulo;
        const suporte = [...new Set(achados.suporte.map(idDe).filter(Boolean))].filter(id => id !== principal);
        if (principal || suporte.length) item.carros = { principal, suporte };
      }
      /* Recompensas por estágio, da mesma página (ver premiosdoevento.mjs) */
      const recompensas = recompensasDaPagina(texto);
      if (recompensas) item.recompensas = recompensas;
      if (item.carros || item.recompensas) resultado.set(e.id, item);
    }
    if (semPar.size) avisos.push(`Carros citados nas páginas de evento da wiki que não estão na lista de carros (ficam de fora): ${[...semPar].slice(0, 8).join(', ')}${semPar.size > 8 ? '…' : ''}`);
  } catch (f) {
    avisos.push(`Não consegui ler os carros dos eventos na wiki; os eventos ficam sem a lista: ${f.message}`);
  }
  return resultado;
}
