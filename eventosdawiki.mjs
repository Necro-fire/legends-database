// Eventos que o site oficial não lista, lidos da seção "Events" da página "<temporada> Update" da wiki de fãs
// (asphalt.fandom.com, CC BY-SA; autorizado pelo dono em 13/12/2026).
// Regra do dono: o site oficial vale. A wiki só acrescenta o que o site não traz (Showcases, Gauntlet, reprises, hunts
// que faltam) e as divergências de data ficam registradas, sem mudar o evento do site.
// Só entra evento com datas completas; "TBD" fica de fora. O Multiplayer (World League, Season Series, Team Pursuit)
// não entra: a wiki só traz uma tabela de semanas sem as datas.
import { ligacoes, slug } from './carrosdoevento.mjs';

const MESES = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const UM_DIA = 864e5;
const dia = (ano, mes, d) => `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const ms = iso => Date.parse(`${iso}T00:00:00Z`);

/* "December 10, 2026 – January 7, 2027", "December 10 - 15, 2026", "December 21, 2026 - January 1, 2027" */
export function datasDe(texto) {
  const t = texto.replace(/&ndash;|&mdash;/g, '–');
  const m = t.match(/([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(\d{4}))?\s*[–—-]\s*(?:([A-Z][a-z]+)\s+)?(\d{1,2}),\s*(\d{4})/);
  if (!m) return null;
  const mes1 = MESES[m[1].toLowerCase()], mes2 = m[4] ? MESES[m[4].toLowerCase()] : mes1;
  if (!mes1 || !mes2) return null;
  const a2 = Number(m[6]);
  let a1 = m[3] ? Number(m[3]) : a2;
  let inicio = dia(a1, mes1, m[2]);
  const fim = dia(a2, mes2, m[5]);
  if (inicio > fim && !m[3]) inicio = dia(--a1, mes1, m[2]);
  return inicio > fim ? null : { inicio, fim };
}

const limpar = s => s.replace(/'''?/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const rotuloDe = texto => {
  const sem = texto.replace(/\s*\([^()]*\d{4}[^()]*\)\s*$/, '');
  const [primeira] = ligacoes(sem);
  return limpar(primeira && sem.trim().startsWith('[[') ? primeira.rotulo : sem.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1'));
};

/* Entradas da seção "Events": nome, datas, página do evento (quando há) e se é reprise */
export function entradasDaAtualizacao(texto) {
  const secao = texto.split(/^==\s*Events\s*==/m)[1]?.split(/^==[^=]/m)[0] ?? '';
  const partes = secao.split(/^===\s*([^=\n]+?)\s*===\s*$/m);
  const sub = new Map();
  for (let i = 1; i < partes.length; i += 2) sub.set(partes[i].trim(), partes[i + 1] ?? '');

  /* Nomes das temporadas seguintes (da lista "Legend Pass"): seus eventos pertencem à atualização seguinte */
  const proximas = (sub.get('Legend Pass') ?? '').split('\n').filter(l => /^\*/.test(l)).slice(1).map(l => rotuloDe(l.replace(/^\*+/, '').trim()));

  const itens = [];
  for (const nomeSecao of ['Special Events', 'Limited-time Events']) {
    let grupo = '';
    for (const linha of (sub.get(nomeSecao) ?? '').split('\n')) {
      const m = linha.match(/^([*#]+)\s*(.+)$/);
      if (!m) continue;
      const profundidade = m[1].length, corpo = m[2].trim();
      const datas = datasDe(corpo);
      const ligacao = corpo.startsWith('[[') ? ligacoes(corpo)[0] : null;
      if (!datas) {
        if (profundidade === 1) {
          const nome = rotuloDe(corpo);
          grupo = nome;
          if (/\bTBD\b/.test(corpo)) itens.push({ nome, semDatas: true });
        } else if (/\bTBD\b/.test(corpo)) itens.push({ nome: rotuloDe(corpo), semDatas: true });
        continue;
      }
      const rotulo = /^[A-Z][a-z]+ \d/.test(corpo) ? '' : rotuloDe(corpo);
      const nome = profundidade > 1 && grupo ? (rotulo ? `${rotulo} ${grupo}` : grupo) : rotulo;
      if (profundidade === 1) grupo = '';
      if (proximas.some(p => p && nome.includes(p))) continue;
      itens.push({
        nome, ...datas, reprise: /\bRerun\b/i.test(corpo),
        pagina: ligacao && /\([^)]+\)$/.test(ligacao.alvo) ? ligacao.alvo : '',
      });
    }
  }
  return itens;
}

/* ---------- Comparação com os eventos do site ---------- */

const FRACAS = new Set('special event tle tles weekend limited time tour tours unleashed starway spotlight grand prix car hunt the of rerun edition ed update by and trial contest from away'.split(' '));
const sem_s = p => p.length > 3 ? p.replace(/s$/, '') : p;
const palavras = nome => new Set(slug(nome).split('-')
  .filter(p => p.length >= 3 && !FRACAS.has(p) && !/^20[2-3]\d$/.test(p) && p !== 'star' && p !== 'epic').map(sem_s));
const especie = nome => /\bstar hunt\b/i.test(nome) ? 'star' : /\bepic hunt\b/i.test(nome) ? 'epic' : '';

/* Site e wiki falam do mesmo evento? Nome parecido e começo com até 4 dias de diferença;
   ou, para Spotlight, Starway e Grand Prix, o mesmo tipo começando no mesmo dia (o nome pode mudar, como em reprises) */
function igual(w, e) {
  const dif = Math.abs(ms(w.inicio) - ms(e.inicio)) / UM_DIA;
  if (dif > 4 || especie(w.nome) !== especie(e.nome)) return 0;
  const a = palavras(w.nome), b = palavras(e.nome);
  const comuns = [...a].filter(p => b.has(p)).length;
  const nota = a.size && b.size ? comuns / Math.min(a.size, b.size) : 0;
  if (nota >= 0.5) return 1 + nota - dif / 100;
  const tipo = n => /spotlight/i.test(n) ? 'spot' : /starway/i.test(n) ? 'star' : /grand prix/i.test(n) ? 'gp' : '';
  const tw = tipo(`${w.nome} ${w.pagina}`), te = tipo(e.nome);
  return tw && tw === te && dif <= 1 ? 0.6 - dif / 100 : 0;
}

const br = iso => `${iso.slice(8)}/${iso.slice(5, 7)}`;

/* Devolve { novos, divergencias }: eventos da wiki que o site não tem, e as diferenças de data nos que os dois têm */
export function compararComOSite(entradas, eventosDoSite) {
  const novos = [], divergencias = [], semDatas = [];
  for (const w of entradas) {
    if (w.semDatas) { semDatas.push(w.nome); continue; }
    const achados = eventosDoSite.map(e => ({ e, nota: igual(w, e) })).filter(x => x.nota).sort((a, b) => b.nota - a.nota);
    if (!achados.length) { novos.push(w); continue; }
    const { e } = achados[0];
    if (!e.parte && (e.inicio !== w.inicio || e.fim !== w.fim)) {
      divergencias.push(`${e.nome}: site ${br(e.inicio)} a ${br(e.fim)}, wiki ${br(w.inicio)} a ${br(w.fim)}`);
    }
  }
  return { novos, divergencias, semDatas };
}

const tipoDeNome = nome => /\b(star|epic) hunt\b/i.test(nome) ? 'tle' : /\bcar hunt\b/i.test(nome) ? 'hunt' : /\bclub\b/i.test(nome) ? 'club'
  : /grand prix/i.test(nome) ? 'gp' : /spotlight/i.test(nome) ? 'spot' : /starway/i.test(nome) ? 'star' : 'esp';

/* Lê a página da atualização e devolve os eventos novos já no formato do coletor (datas ainda em UTC, como no site) */
export async function lerEventosDaWiki({ consultar, temporada, eventosDoSite, avisos }) {
  try {
    const texto = (await consultar({ action: 'parse', page: `${temporada.nome} Update`, prop: 'wikitext', redirects: '1' })).parse?.wikitext;
    if (!texto) throw new Error(`a página "${temporada.nome} Update" não foi encontrada`);
    const entradas = entradasDaAtualizacao(texto);
    if (!entradas.length) throw new Error('não achei a lista de eventos');
    const { novos, divergencias, semDatas } = compararComOSite(entradas, eventosDoSite);
    if (semDatas.length) avisos.push(`Eventos da wiki sem datas definidas (ficam de fora): ${semDatas.join(', ')}`);
    return {
      divergencias,
      eventos: novos.map(w => ({
        nome: w.nome, tipo: tipoDeNome(w.nome), inicio: w.inicio, fim: w.fim, pagina: w.pagina,
        texto: '', ajuste: false, deWiki: true, reprise: w.reprise,
      })),
    };
  } catch (f) {
    avisos.push(`Não consegui ler os eventos extras da wiki: ${f.message}`);
    return { eventos: [], divergencias: [] };
  }
}
