// Busca os dados nas fontes escolhidas pelo dono e grava public/dados/oficial.json
//   node atualizar.mjs
// Eventos, temporada e notícias: asphaltlegends.com (site oficial)
// Carros, carros de cada evento (principal e de suporte) e eventos semanais: asphalt.fandom.com (wiki de fãs, CC BY-SA)
// Tradução por IA opcional (TRADUZIR_IA=1): ver traduzir.mjs
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { traducaoLigada, traduzir } from './traduzir.mjs';
import { lerCarrosDosEventos } from './carrosdoevento.mjs';
import { lerEventosSemanais } from './eventossemanais.mjs';
import { lerEventosDaWiki } from './eventosdawiki.mjs';
import { janelaDoEvento } from './virada.mjs';

const SITE = 'https://asphaltlegends.com';
const WIKI = 'https://asphalt.fandom.com/api.php';
const SAIDA = fileURLToPath(new URL('./public/dados/oficial.json', import.meta.url));
const TRADUCOES = fileURLToPath(new URL('./traducoes.json', import.meta.url));
const MESES = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

const slug = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const avisos = [];

async function pedir(url, opcoes) {
  const r = await fetch(url, { ...opcoes, headers: { 'User-Agent': 'LegendsDatabase/1.0 (app pessoal)' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r;
}

/* ---------- Site oficial ---------- */

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', uuml: 'ü', ouml: 'ö', aelig: 'æ', Aelig: 'Æ' };
const decodificar = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (todo, e) => e[0] === '#'
  ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' ? 2 : 1), e[1] === 'x' ? 16 : 10))
  : ENTIDADES[e] ?? todo);

/* O HTML mostra um quadro vazio com o nome do arquivo no alt; o endereço real vem nos dados da página.
   Marca cada imagem no texto como uma linha "§endereço" */
const chaveImagem = s => decodificar(s).replace(/ Asphalt Legends Unite$/, '').replace(/\.[a-z]+$/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
function marcarImagens(html) {
  const arquivos = new Map([...html.matchAll(/https:\/\/asphalt9\.assets\.gameloft\.com\/assets\/([A-Za-z0-9_-]+?)_[0-9a-f]{10}\.(?:png|jpe?g|webp)/g)]
    .map(m => [chaveImagem(m[1]), m[0]]));
  return html.replace(/<img\b[^>]*?\balt="([^"]*)"[^>]*>/g, (todo, alt) => {
    const url = arquivos.get(chaveImagem(alt));
    return url ? `<br>§${url}<br>` : '';
  });
}

/* Cada imagem com a linha que vem antes (título da seção ou nome do carro) e o texto que vem depois */
function lerArtes(linhas) {
  const artes = [];
  let titulo = '', aberta = null;
  for (const l of linhas) {
    if (l.startsWith('§')) {
      if (aberta) aberta.imagens.push(l.slice(1));
      else artes.push(aberta = { titulo, imagens: [l.slice(1)], texto: '' });
      continue;
    }
    if (aberta) aberta.texto = l;
    aberta = null;
    titulo = l;
  }
  return artes;
}

const linhasDe = html => decodificar(html
  .replace(/<(script|style|svg|nav|footer|head)\b[\s\S]*?<\/\1>/gi, '')
  .replace(/<\/(p|li|h[1-6]|div|tr)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' '))
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

const DATA = String.raw`([A-Z][a-z]{2})[a-z]*\.? +(\d{1,2})(?:st|nd|rd|th)?,? +(\d{4})`;
const EVENTO = new RegExp(String.raw`^(.+?) *\( *${DATA} *[–—-] *${DATA} *\) *:? *(.*)$`);
const iso = (mes, dia, ano) => `${ano}-${String(MESES[mes]).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

const tipoDe = (nome, secao) => {
  if (secao === 'CAR HUNTS') return 'hunt';
  if (secao === 'TIME LIMITED EVENTS') return /\bclub\b/i.test(nome) ? 'club' : 'tle';
  if (/grand prix/i.test(nome)) return 'gp';
  if (/spotlight/i.test(nome)) return 'spot';
  if (/starway/i.test(nome)) return 'star';
  return 'esp';
};

/* "Dec 12 - Dec 15: carros…" : um evento do calendário que na verdade reúne vários, cada um com as próprias datas */
const PARTE = /([A-Z][a-z]{2}) (\d{1,2}) *[–—-] *([A-Z][a-z]{2}) (\d{1,2}): *(.+)$/;
const ISO_DE = ms => new Date(ms).toISOString().slice(0, 10);

function separarPartes(e) {
  const ref = Date.parse(`${e.inicio}T00:00:00Z`);
  const dia = (mes, d) => [-1, 0, 1].map(k => Date.parse(`${Number(e.inicio.slice(0, 4)) + k}-${String(MESES[mes]).padStart(2, '0')}-${String(d).padStart(2, '0')}T00:00:00Z`))
    .sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref))[0];
  const base = e.nome.replace(/\s*TLEs?$/i, '').trim();
  return e.partes.map((p, i) => {
    const ini = dia(p.m1, p.d1);
    let fim = dia(p.m2, p.d2);
    if (fim < ini) fim += 365 * 864e5;
    return {
      nome: `${base} TLE ${i + 1}`, tipo: 'tle', inicio: ISO_DE(ini), fim: ISO_DE(fim), texto: p.carros, ajuste: false, parte: true,
      notaPt: `Parte ${i + 1} de ${e.partes.length} do ${base}, que o site oficial lista como um evento só. Carros em destaque: ${p.carros}`,
    };
  });
}

function lerCalendario(linhas) {
  const temporada = linhas.map(l => l.match(new RegExp(String.raw`^(.+?) Season runs from ${DATA},? to ${DATA}`))).find(Boolean);
  const eventos = [];
  let secao = '', ultimo = null;
  for (const linha of linhas) {
    if (/^(SPECIAL EVENTS|TIME LIMITED EVENTS|CAR HUNTS)$/.test(linha)) { secao = linha; continue; }
    if (linha === 'OTHER CHANGES') secao = '';
    if (!secao) continue;
    const m = linha.match(EVENTO);
    const parte = !m && ultimo && linha.match(PARTE);
    if (parte) { ultimo.partes.push({ m1: parte[1], d1: parte[2], m2: parte[3], d2: parte[4], carros: parte[5].trim() }); continue; }
    if (!m) {
      if (/^[^:]{3,90}\([^)]*20\d\d/.test(linha)) avisos.push(`Linha de evento não lida: ${linha.slice(0, 90)}`);
      continue;
    }
    const [, nomeBruto, m1, d1, a1, m2, d2, a2, texto] = m;
    let inicio = iso(m1, d1, a1);
    const fim = iso(m2, d2, a2);
    let ajuste = false;
    if (inicio > fim) { // o site às vezes erra o ano do começo
      inicio = iso(m1, d1, a2);
      if (inicio > fim) { avisos.push(`Datas impossíveis, evento ignorado: ${nomeBruto}`); continue; }
      ajuste = true;
    }
    const nome = secao === 'CAR HUNTS' ? `Car Hunt: ${nomeBruto.trim()}` : nomeBruto.trim();
    const primeira = texto.match(new RegExp(PARTE.source));
    ultimo = { nome, tipo: tipoDe(nome, secao), inicio, fim, texto: texto.trim(), ajuste, partes: [] };
    if (primeira) ultimo.partes.push({ m1: primeira[1], d1: primeira[2], m2: primeira[3], d2: primeira[4], carros: primeira[5].trim() });
    eventos.push(ultimo);
  }
  return {
    temporada: temporada && { nome: temporada[1], inicio: iso(temporada[2], temporada[3], temporada[4]), fim: iso(temporada[5], temporada[6], temporada[7]) },
    eventos: eventos.flatMap(e => e.partes.length >= 2 ? separarPartes(e) : [e]),
  };
}

function carrosNovos(linhas) {
  const a = linhas.indexOf('NEW CARS'), b = linhas.indexOf('SEASON EVENTS CALENDAR');
  return a < 0 || b < a ? [] : linhas.slice(a + 1, b).filter(l => l.length < 60 && !/:$|\bcars join\b/i.test(l));
}

async function lerSite() {
  const indice = await (await pedir(`${SITE}/news`)).text();
  const caminhos = [...new Set([...indice.matchAll(/href="(?:https:\/\/asphaltlegends\.com)?(\/news\/[a-z0-9-]+)"/g)].map(m => m[1]))];
  if (!caminhos.length) throw new Error('Nenhuma notícia encontrada; a página oficial pode ter mudado.');
  const artigos = [];
  for (const caminho of caminhos) {
    const html = await (await pedir(SITE + caminho)).text();
    const comImagens = linhasDe(marcarImagens(html));
    const linhas = comImagens.filter(l => !l.startsWith('§'));
    const i = linhas.findIndex(l => new RegExp(`^${DATA}$`).test(l));
    if (i < 2) { avisos.push(`Notícia sem data reconhecida: ${caminho}`); continue; }
    const [, mes, dia, ano] = linhas[i].match(new RegExp(`^${DATA}$`));
    artigos.push({ caminho, titulo: linhas[i - 2], data: iso(mes, dia, ano), resumo: linhas.slice(i + 1).find(l => l.length > 60) ?? '', corpo: linhas.slice(i + 1).join('\n').slice(0, 4000), linhas, artes: lerArtes(comImagens), capa: html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? '' });
  }
  artigos.sort((a, b) => b.data.localeCompare(a.data));
  const calendarios = artigos.filter(a => a.linhas.includes('SPECIAL EVENTS') && a.linhas.includes('CAR HUNTS'))
    .map(a => {
      const c = lerCalendario(a.linhas);
      c.eventos.forEach(e => { e.artes = a.artes; e.capa = a.capa; e.temporada = c.temporada?.nome; });
      return { ...c, novos: carrosNovos(a.linhas) };
    });
  const atual = calendarios[0];
  if (!atual?.temporada || !atual.eventos.length) throw new Error('Não consegui ler o calendário da temporada; a página oficial pode ter mudado.');
  /* Da temporada anterior, só o que ainda estava rolando quando a atual começou */
  const eventos = [...atual.eventos, ...calendarios.slice(1).flatMap(c => c.eventos.filter(e => e.fim >= atual.temporada.inicio))];
  return { temporada: atual.temporada, eventos, novos: atual.novos, artigos };
}

/* ---------- Wiki de fãs ---------- */

const consultar = async params => (await pedir(WIKI, { method: 'POST', body: new URLSearchParams({ format: 'json', formatversion: '2', ...params }) })).json();

const celulas = linha => linha.replace(/\|\||!!/g, '\n|').split(/\n\s*[|!]/).slice(1)
  .map(c => c.replace(/^\s*(?:(?:style|class|data-sort-value)="[^"]*"\s*)+\|/, '').trim());
/* A wiki mistura "1,066" (milhar), "338,0" (decimal) e anotações como "(formerly 67.78)" */
const numero = s => {
  let v = String(s ?? '').replace(/<[^>]*>|'''|\([^)]*\)/g, '').trim();
  v = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(v) ? v.replaceAll(',', '') : v.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null;
};

function lerLista(wikitexto) {
  const carros = [];
  for (const parte of wikitexto.split(/^==\s*Class /m).slice(1)) {
    const classe = parte[0];
    for (const linha of parte.split(/\n\|-[^\n]*/)) {
      const c = celulas('\n' + linha.replace(/^\n/, ''));
      const link = c[0]?.match(/^\s*\[\[(?!File:)([^\]|]+)/);
      if (!link) continue;
      const niveis = c.slice(1, 8).map(numero);
      /* A wiki às vezes deixa o rank de uma estrela em branco: vale a última coluna preenchida, de rank ou de blueprint */
      const estrelas = Math.max(niveis.slice(1).findLastIndex(n => n !== null), c.slice(12, 18).findLastIndex(x => /bp[ure]\s*\||keys/i.test(x))) + 1;
      const pecas = c[18]?.match(/(\d+)\s*\}\}[^}]*$/);
      /* Colunas 12 a 17: blueprints de cada estrela, ex.: {{A9bpr|20}} (u = incomum, r = raro, e = épico) */
      const porEstrela = Array.from({ length: estrelas }, (_, e) => ({
        rank: niveis[e + 1] ?? 0,
        cartas: Number(c[12 + e]?.match(/bp[ure]\s*\|\s*(\d+)/i)?.[1] ?? 0),
        chave: /keys/i.test(c[12 + e] ?? ''),
      }));
      const tipos = new Set([...c.slice(12, 18).join(' ').matchAll(/bp([ure])\s*\|/gi)].map(m => m[1].toLowerCase()));
      const custo = i => numero(c[i]) ?? 0;
      carros.push({
        nome: link[1].replace(/_/g, ' ').trim(), classe,
        rankInicial: niveis[0] ?? 0,
        rankMax: niveis.filter(n => n !== null).at(-1) ?? 0,
        estrelas,
        pecasTotal: pecas ? Number(pecas[1]) : 0,
        chave: /A9keys/.test(c[18] ?? ''),
        porEstrela,
        raridade: tipos.size === 1 ? [...tipos][0] : '',
        rankOverclock: custo(9),
        tanque: custo(10),
        recarga: c[11]?.match(/\d+:\d\d/)?.[0] ?? '',
        custos: { melhorias: custo(19), incomuns: custo(20), raras: custo(21), epicas: custo(22), total: custo(23) },
      });
    }
  }
  return carros;
}

/* Atributos no nível máximo e em cada estrela, tirados da tabela do jogo na subpágina "(stats)" */
function lerAtributos(wikitexto) {
  const partes = wikitexto.split(/^(?===[^=])/m);
  const secao = partes.find(p => /^==[^\n]*(\|\s*(a9|al|alu)\s*\||Asphalt Legends|Asphalt 9)/i.test(p) && !/^==[^\n]*(9c|China)/i.test(p));
  const tabela = secao?.match(/\{\|[\s\S]*?\n\|\}/g)?.find(t => /Top speed/i.test(t) && /Nitro/i.test(t));
  if (!tabela) return null;
  const [cabecalho, ...linhas] = tabela.split(/\n\|-[^\n]*/);
  const nomes = celulas('\n' + cabecalho.replace(/^\{\|[^\n]*\n/, '')).map(n => n.toLowerCase());
  const col = re => nomes.findIndex(n => re.test(n));
  const [v, a, c, n] = [col(/speed/), col(/accel/), col(/handl/), col(/nitro/)];
  if ([v, a, c, n].some(i => i < 0)) return null;
  const niveis = linhas.map(l => {
    const x = celulas('\n' + l.replace(/^\n/, ''));
    return { velocidade: numero(x[v]), aceleracao: numero(x[a]), controle: numero(x[c]), nitro: numero(x[n]) };
  });
  const plausivel = r => r.velocidade > 100 && r.velocidade < 700 && [r.aceleracao, r.controle, r.nitro].every(y => y > 5 && y < 200);
  const i = niveis.findLastIndex(plausivel);
  if (i < 0) return null;
  /* Só as linhas que a wiki identifica pela estrela, ex.: {{a9stars|3|5}} */
  const porEstrela = {};
  linhas.forEach((l, j) => {
    const estrela = celulas('\n' + l.replace(/^\n/, ''))[0]?.match(/a9stars\s*\|\s*(\d)/i)?.[1];
    if (estrela && plausivel(niveis[j])) porEstrela[estrela] = niveis[j];
  });
  return { valores: niveis[i], porEstrela, nivel: i === niveis.length - 1 ? 'máximo' : i === 0 ? 'inicial' : 'intermediário' };
}

/* Peças épicas por classe, raridade e estrelas; preço na Loja Lendária; valor de troca das repetidas.
   O que não for encontrado fica de fora (o app mostra em branco) */
async function lerRegras() {
  const pagina = async page => (await consultar({ action: 'parse', page, prop: 'wikitext', redirects: '1' })).parse?.wikitext ?? '';
  const [pecas, moedas] = await Promise.all([pagina('Import Part'), pagina('Trade Coins')]);
  const valor = s => Number(s.replaceAll(',', ''));

  const quantidade = {};
  const tabela = pecas.split(/==\s*Epic Import Part\s*==/i)[1]?.match(/\{\|[\s\S]*?\n\|\}/)?.[0] ?? '';
  let classe = '', raridade = ''; // valem para as linhas seguintes (rowspan)
  for (const linha of tabela.split(/\n\|-[^\n]*/)) {
    classe = linha.match(/Class ([DCBAS])\b/)?.[1] ?? classe;
    raridade = linha.match(/a9bp([ure])\s*\|/i)?.[1].toLowerCase() ?? raridade;
    const m = linha.match(/A9stars\|(\d)\}\}\s*\n\s*\|(?:[^|\n{]*\|)?\s*(\d+)/i);
    if (m && classe && raridade) quantidade[classe + raridade + m[1]] = Number(m[2]);
  }

  const preco = Object.fromEntries([...moedas.matchAll(/\{\{A9epic\|Class ([DCBAS])\}\}[\s\S]{0,60}?\{\{a9tc\|([\d,]+)\}\}/gi)]
    .map(m => [m[1], valor(m[2])]));
  /* A primeira tabela da página é a atual; as seguintes são o histórico */
  const troca = nome => valor(moedas.match(new RegExp(nome + String.raw`\}\}[\s\S]{0,60}?\{\{a9tc\|([\d,]+)\}\}`, 'i'))?.[1] ?? '0');
  const regras = {
    quantidade, preco,
    cartas: { u: troca('Uncommon Blueprint'), r: troca('Rare Blueprint'), e: troca('Epic Blueprint') },
    trocas: { incomum: troca('Uncommon Import Part'), rara: troca('Rare Import Part'), epica: troca('Epic Import Part'), chave: troca('Vehicle Key') },
  };
  if (!Object.keys(quantidade).length || !Object.keys(preco).length || !regras.trocas.incomum) {
    avisos.push('Não consegui ler todos os valores de peças na wiki; as páginas podem ter mudado.');
  }
  return regras;
}

const RARIDADES = { u: 'incomum', r: 'raro', e: 'épico' };

/* Reúne o que a ficha do carro mostra sobre estrelas e peças */
function evolucaoDe(c, regras) {
  return {
    porEstrela: c.porEstrela.map((e, i) => ({ ...e, ...c.atributos?.porEstrela[i + 1] })),
    raridade: RARIDADES[c.raridade] ?? '',
    rankOverclock: c.rankOverclock, tanque: c.tanque, recarga: c.recarga,
    custos: c.custos,
    epicas: { quantidade: regras.quantidade[c.classe + c.raridade + c.estrelas] ?? 0, preco: regras.preco[c.classe] ?? 0 },
    troca: { carta: regras.cartas[c.raridade] ?? 0, ...regras.trocas },
  };
}

async function lerWiki() {
  const lista = await consultar({ action: 'parse', page: 'Vehicle list (Asphalt Legends)', prop: 'wikitext' });
  const carros = lerLista(lista.parse.wikitext);
  if (carros.length < 100) throw new Error(`A lista da wiki veio com só ${carros.length} carros; o formato pode ter mudado.`);

  for (let i = 0; i < carros.length; i += 50) {
    const grupo = carros.slice(i, i + 50);
    const paginas = new Map();
    let continuar = {};
    do { // respostas grandes vêm em partes
      const r = await consultar({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: grupo.map(c => `${c.nome} (stats)`).join('|'), ...continuar });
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
    for (const c of grupo) c.atributos = lerAtributos(paginas.get(`${c.nome} (stats)`) ?? '');
  }
  await lerFotos(carros);
  return carros;
}

/* Foto principal de cada página de carro. Só o endereço: quem baixa a imagem é o aparelho */
async function lerFotos(carros) {
  for (let i = 0; i < carros.length; i += 50) {
    const grupo = carros.slice(i, i + 50);
    const paginas = new Map(), apelidos = new Map();
    let continuar = {};
    do {
      const r = await consultar({ action: 'query', prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '480', pilimit: '50', redirects: '1', titles: grupo.map(c => c.nome).join('|'), ...continuar });
      for (const x of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) apelidos.set(x.from, x.to);
      for (const p of r.query.pages) {
        if (p.thumbnail && !/logo|flag|icon|button|blueprint|placeholder|no.?image/i.test(p.pageimage)) paginas.set(p.title, p.thumbnail.source);
      }
      continuar = r.continue;
    } while (continuar);
    for (const c of grupo) {
      let titulo = c.nome;
      for (let n = 0; n < 5 && apelidos.has(titulo); n++) titulo = apelidos.get(titulo);
      c.foto = paginas.get(titulo) ?? '';
    }
  }
  await lerFotosDeGaleria(carros.filter(c => !c.foto));
}

/* Quando a página usa galeria, não há "imagem principal": pega o arquivo AL/ALU do próprio carro */
async function lerFotosDeGaleria(semFoto) {
  const arquivoDe = new Map();
  for (const c of semFoto) {
    const r = await consultar({ action: 'parse', page: c.nome, prop: 'images', redirects: '1' });
    const arquivo = r.parse?.images.find(f => /^ALU?[ _-]/.test(f) && !/stats|price|map|logo|icon/i.test(f));
    if (arquivo) arquivoDe.set(c, `File:${arquivo}`.replace(/_/g, ' '));
  }
  if (!arquivoDe.size) return;
  const r = await consultar({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '480', titles: [...arquivoDe.values()].slice(0, 50).join('|') });
  const urls = new Map(r.query.pages.map(p => [p.title, p.imageinfo?.[0]?.thumburl]));
  for (const [c, titulo] of arquivoDe) c.foto = urls.get(titulo) ?? '';
}

/* ---------- Imagem dos eventos ---------- */

const cercar = s => `-${slug(s)}-`;
/* Carros citados no texto, na ordem em que aparecem. Um nome que só é pedaço de outro maior não conta */
const citados = (texto, carros) => {
  const t = cercar(texto);
  const achados = carros.map(c => ({ c, i: t.indexOf(cercar(c.nome)), n: cercar(c.nome).length })).filter(x => x.i >= 0);
  return achados.filter(x => !achados.some(y => y.n > x.n && y.i <= x.i && y.i + y.n >= x.i + x.n))
    .sort((a, b) => a.i - b.i).map(x => x.c);
};

/* O título do evento costuma abreviar o carro ("Lykan Neon" = "Lykan HyperSport Neon Edition") */
const GENERICAS = new Set('special event tle tles weekend epic hunt star grand prix tour unleashed starway spotlight limited car'.split(' '));
function carroDoTitulo(nome, carros) {
  const exatos = citados(nome, carros);
  if (exatos.length) return exatos.sort((a, b) => b.nome.length - a.nome.length)[0];
  const palavras = slug(nome).split('-').filter(p => !GENERICAS.has(p))
    .map((p, i, todas) => p.startsWith(todas[0]) && p !== todas[0] ? p.slice(todas[0].length) : p.replace(/^(\d+)(st|nd|rd|th)$/, '$1'));
  if (palavras.length < 2) return null;
  return carros.filter(c => { const doCarro = slug(c.nome).split('-'); return palavras.every(p => doCarro.includes(p)); })
    .sort((a, b) => a.nome.length - b.nome.length)[0] ?? null;
}

/* 1) arte da seção do evento na notícia oficial; 2) foto do carro do evento; 3) imagem principal da notícia que lista o evento; 4) nada (o app usa a capa padrão) */
function fotoDoEvento(e, carros) {
  const nome = cercar(e.nome);
  const secoes = e.artes.filter(a => a.titulo === a.titulo.toUpperCase() && slug(a.titulo));
  const doEvento = citados(`${e.nome} ${e.texto}`, carros);
  const secao = secoes.find(a => nome.includes(cercar(a.titulo)) || nome.includes(cercar(a.titulo.split(':')[0])))
    ?? (e.tipo === 'spot' ? secoes.find(a => /spotlight/i.test(a.texto) && citados(a.texto, carros).some(c => doEvento.includes(c))) : null);
  if (secao) return secao.imagens[0];
  /* Se o título nomeia um carro sem foto, fica a capa padrão: foto de outro carro enganaria */
  const principal = carroDoTitulo(e.nome, carros);
  if (principal) return principal.foto || e.capa || '';
  return doEvento.find(c => c.foto)?.foto || e.capa || '';
}

/* ---------- Tradução ---------- */

async function gravar(arquivo, conteudo) {
  await writeFile(arquivo + '.tmp', conteudo);
  await rename(arquivo + '.tmp', arquivo); // só troca o arquivo se tudo deu certo
}

const chaveNoticia = a => a.caminho.split('/').pop();

/* Pede à IA só o que ainda não tem tradução e guarda em traducoes.json, para não pagar duas vezes */
async function completarTraducoes(traducoes, site) {
  traducoes.textos ??= {};
  const originais = [...new Set(site.eventos
    .filter(e => e.texto && !traducoes.eventos[slug(e.nome)] && !traducoes.textos[e.texto])
    .map(e => e.texto))];
  const itens = [
    ...originais.map((texto, i) => ({ id: `ev:${i}`, tipo: 'evento', titulo: '', texto })),
    ...site.artigos.filter(a => !traducoes.noticias[chaveNoticia(a)])
      .map(a => ({ id: `nt:${chaveNoticia(a)}`, tipo: 'noticia', titulo: a.titulo, texto: a.corpo })),
  ];
  if (!itens.length) return;
  try {
    await traduzir(itens, async prontos => {
      for (const p of prontos) {
        const chave = p.id.slice(3);
        if (p.id.startsWith('ev:')) traducoes.textos[originais[chave]] = p.texto;
        else if (p.titulo.trim()) traducoes.noticias[chave] = { titulo: p.titulo, resumo: p.texto };
      }
      await gravar(TRADUCOES, JSON.stringify(traducoes, null, 2) + '\n');
    });
  } catch (f) {
    avisos.push(`Tradução por IA falhou; o que faltou ficou em inglês: ${f.message}`);
  }
}

/* ---------- Montagem ---------- */

export async function atualizar() {
  avisos.length = 0;
  const traducoes = JSON.parse(await readFile(TRADUCOES, 'utf8'));
  const [site, wiki, regras] = await Promise.all([lerSite(), lerWiki(), lerRegras()]);
  if (traducaoLigada()) await completarTraducoes(traducoes, site);

  const usados = new Set();
  const id = base => {
    let r = base, n = 2;
    while (usados.has(r)) r = `${base}-${n++}`;
    usados.add(r);
    return r;
  };

  /* Arte oficial dos carros novos: de preferência a do nível máximo ("max" no nome do arquivo) */
  const arteDoCarro = new Map(site.artigos.flatMap(a => a.artes).filter(a => a.titulo.length < 60)
    .map(a => [slug(a.titulo), a.imagens.find(u => /max[^/]*$/i.test(u)) ?? a.imagens[0]]));

  const novos = new Map(site.novos.map(n => [slug(n), n]));
  const carros = wiki.map(bruto => {
    const { porEstrela, raridade, rankOverclock, tanque, recarga, custos, ...c } = bruto;
    const novo = novos.delete(slug(c.nome));
    return { id: id(`wk-${slug(c.nome)}`), ...c, evolucao: evolucaoDe(bruto, regras), foto: c.foto || arteDoCarro.get(slug(c.nome)) || '', rank: c.rankMax, atributos: c.atributos?.valores ?? {}, nivel: c.atributos?.nivel ?? '', novo, fonte: 'wiki' };
  });
  /* Carros da temporada que a wiki ainda não listou: só nome e arte, sem inventar classe nem atributos */
  for (const [chave, nome] of novos) carros.push({ id: id(`wk-${chave}`), nome, classe: '?', atributos: {}, foto: arteDoCarro.get(chave) ?? '', novo: true, fonte: 'site' });

  /* Eventos que a wiki lista e o site oficial não: o site vale, a wiki só completa (ver eventosdawiki.mjs) */
  const extras = await lerEventosDaWiki({ consultar, temporada: site.temporada, eventosDoSite: site.eventos, avisos });
  const capa = site.eventos[0]?.capa ?? '';
  const todos = [...site.eventos, ...extras.eventos.map(e => ({ ...e, artes: [], capa }))];

  const eventos = todos.map(e => {
    const nota = e.notaPt ?? (e.deWiki ? '' : traducoes.eventos[slug(e.nome)] ?? traducoes.textos?.[e.texto] ?? e.texto);
    const ajuste = e.ajuste ? ' O site traz o ano de início errado; ajustei.' : '';
    const origem = e.deWiki
      ? `Evento listado só pela Asphalt Wiki (fãs); o site oficial não o traz.${e.reprise ? ' Reprise.' : ''} Datas da wiki, que não informa o horário. Horário de Brasília (6h) pela mesma regra dos outros eventos.`
      : 'Datas do site oficial, que não informa o horário. Horário de Brasília (6h) segundo a Asphalt Wiki.';
    return {
      id: id(`of-${e.deWiki ? 'wk' : 'ev'}-${slug(e.nome)}-${e.deWiki ? e.inicio : e.inicio.slice(0, 7)}`), nome: e.nome, tipo: e.tipo,
      ...janelaDoEvento(e.nome, e.inicio, e.fim),
      notas: `${nota}${ajuste}\n${origem}`.trim(),
      foto: fotoDoEvento(e, carros),
      ...(e.pagina && { pagina: e.pagina }),
      temporada: e.temporada ?? site.temporada.nome,
    };
  });

  /* Carros principal e de suporte de cada evento, da página do evento na wiki. Sem página ou sem lista, o evento fica sem o campo */
  const carrosDosEventos = await lerCarrosDosEventos({ consultar, temporada: site.temporada.nome, eventos, carros, avisos });
  for (const e of eventos) { if (carrosDosEventos.has(e.id)) Object.assign(e, carrosDosEventos.get(e.id)); delete e.pagina; }
  /* Eventos que se repetem toda semana (não estão no site oficial); já trazem os próprios carros */
  eventos.push(...(await lerEventosSemanais({ consultar, temporada: site.temporada, carros, avisos, id })).map(e => ({ ...e, temporada: site.temporada.nome })));

  const noticias = site.artigos.map(a => {
    const t = traducoes.noticias[chaveNoticia(a)];
    return {
      id: `of-nt-${chaveNoticia(a)}`, titulo: t?.titulo ?? a.titulo, resumo: t?.resumo ?? a.resumo,
      fonte: 'Site oficial', url: SITE + a.caminho, data: `${a.data}T12:00`, foto: a.capa,
      categoria: /patch notes/i.test(a.titulo) ? 'Atualizações' : /buff|car/i.test(a.titulo) ? 'Carros' : 'Comunidade',
    };
  });

  const resultado = {
    gerado: new Date().toISOString(),
    temporada: { id: 'temporada', ...site.temporada },
    eventos, noticias, carros,
    resumo: {
      eventos: eventos.length, noticias: noticias.length, carros: carros.length,
      carrosComAtributos: carros.filter(c => c.atributos.velocidade).length,
      carrosComFoto: carros.filter(c => c.foto).length,
      eventosComFoto: eventos.filter(e => e.foto).length,
      eventosComCarros: eventos.filter(e => e.carros).length,
      eventosComRecompensas: eventos.filter(e => e.recompensas).length,
      eventosSoDaWiki: extras.eventos.length,
      divergenciasSiteWiki: extras.divergencias,
      avisos,
    },
  };

  await mkdir(new URL('./public/dados/', import.meta.url), { recursive: true });
  await gravar(SAIDA, JSON.stringify(resultado));
  return resultado;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { temporada, resumo } = await atualizar();
  console.log(`Temporada ${temporada.nome}: ${temporada.inicio} a ${temporada.fim}`);
  console.log(`${resumo.eventos} eventos, ${resumo.noticias} notícias, ${resumo.carros} carros (${resumo.carrosComAtributos} com atributos)`);
  console.log(`Com imagem: ${resumo.eventosComFoto} eventos e ${resumo.carrosComFoto} carros`);
  console.log(`Eventos só da wiki: ${resumo.eventosSoDaWiki}; datas que divergem entre site e wiki: ${resumo.divergenciasSiteWiki.length}`);
  resumo.divergenciasSiteWiki.forEach(d => console.log('  Diverge:', d));
  console.log(`Eventos com carros da wiki: ${resumo.eventosComCarros}; com recompensas por estágio: ${resumo.eventosComRecompensas}`);
  resumo.avisos.forEach(a => console.log('Aviso:', a));
}
