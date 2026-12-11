// Eventos semanais ("Exclusive Event": Lamborghini Egoista, Cadillac Cien Concept etc.), lidos da wiki de fãs
// (asphalt.fandom.com, CC BY-SA). O site oficial não os lista porque se repetem toda semana.
// A página "Exclusive Event" diz quais são; a página de cada um traz os dias, a pista e os carros exigidos.
// Cada semana vira um evento na temporada. Os dias da wiki são dias UTC; eventos "Exclusive" viram às 0:00 UTC
// (ver virada.mjs), que é 21h em Brasília: o evento vai das 21h da véspera do primeiro dia até as 21h do último dia.
import { ligacoes, lerPaginas, slug } from './carrosdoevento.mjs';
import { janelaDoEvento } from './virada.mjs';

const DIAS = { monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0 };
const NOME_DO_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const UM_DIA = 864e5;

const chave = ms => new Date(ms).toISOString().slice(0, 10);
const paraMs = dia => Date.parse(`${dia}T00:00:00Z`);

/* Dias da semana (0 = domingo) da linha "Every Wednesday and Thursday (Asphalt Legends Unite onwards)" ou "Every Friday to Sunday" */
function diasDaSemana(texto) {
  const linhas = texto.split('\n').filter(l => /^\*\s*Every\b/i.test(l) && !/9: Legends only/i.test(l));
  for (const l of linhas) {
    const m = l.match(/Every\s+([A-Za-z]+)(?:\s+(and|to|&)\s+([A-Za-z]+))?/i);
    const a = DIAS[m?.[1].toLowerCase()], b = DIAS[m?.[3]?.toLowerCase()];
    if (a === undefined) continue;
    if (b === undefined) return [a];
    if (m[2].toLowerCase() === 'to') { const r = [a]; for (let d = a; d !== b;) r.push(d = (d + 1) % 7); return r; }
    return [a, b];
  }
  return [];
}

/* Carros exigidos (todos), sem os que a wiki marca como "só" de outra versão do jogo */
function carrosExigidos(texto) {
  const secao = texto.split(/^(?===[^=])/m).find(p => /^==\s*Cars\s*==/i.test(p)) ?? '';
  return secao.split('\n').filter(l => l.startsWith('*') && !/\bonly\b/i.test(l)).map(l => ligacoes(l)[0]).filter(Boolean);
}

const pistaDe = texto => {
  const secao = texto.split(/^(?===[^=])/m).find(p => /^==\s*Track\s*==/i.test(p)) ?? '';
  return secao.split('\n').find(l => l.startsWith('*'))?.replace(/^\*\s*/, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').trim() ?? '';
};

/* Semanas em que o evento acontece dentro da temporada: grupos de dias seguidos (ex.: quarta e quinta) */
function janelas(dias, { inicio, fim }) {
  const de = paraMs(inicio) - 2 * UM_DIA, ate = paraMs(fim);
  const grupos = [];
  for (let t = de; t <= ate; t += UM_DIA) {
    if (!dias.includes(new Date(t).getUTCDay())) continue;
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.fim === t - UM_DIA) ultimo.fim = t; else grupos.push({ inicio: t, fim: t });
  }
  return grupos.filter(g => g.fim >= paraMs(inicio));
}

/* Devolve eventos prontos para o app (tipo "sem"), um por semana */
export async function lerEventosSemanais({ consultar, temporada, carros, avisos, id }) {
  const eventos = [];
  try {
    const lista = (await consultar({ action: 'parse', page: 'Exclusive Event', prop: 'wikitext', redirects: '1' })).parse?.wikitext;
    if (!lista) throw new Error('a página "Exclusive Event" não foi encontrada');
    /* Só a tabela do Asphalt Legends atual, não a do Asphalt 9 antigo */
    const atual = lista.split(/^==\s*Events\s*==/m)[1]?.split(/^===\{\{game\|a9\|heading\}\}/m)[0] ?? '';
    const alvos = [...new Set(ligacoes(atual).map(l => l.alvo).filter(a => /\(Exclusive Event\)$/.test(a)))];
    if (!alvos.length) throw new Error('não achei a lista de eventos semanais');

    const paginas = await lerPaginas(consultar, alvos);
    const porNome = new Map(carros.map(c => [slug(c.nome), c]));
    const acharCarro = l => [l?.alvo, l?.rotulo, l?.alvo?.replace(/\s*\([^)]*\)$/, '')].filter(Boolean).map(n => porNome.get(slug(n))).find(Boolean);

    for (const alvo of alvos) {
      const texto = paginas.get(alvo);
      const nomeDoCarro = alvo.replace(/\s*\(Exclusive Event\)$/, '');
      const dias = texto ? diasDaSemana(texto) : [];
      if (!dias.length) { avisos.push(`Evento semanal sem dias na wiki, ficou de fora: ${nomeDoCarro}`); continue; }

      const principal = porNome.get(slug(nomeDoCarro));
      const exigidos = carrosExigidos(texto).map(acharCarro).filter(c => c && c !== principal);
      const pista = pistaDe(texto);
      const nomesDosDias = dias.map(d => NOME_DO_DIA[d]);
      const notas = [
        `Evento semanal: toda ${nomesDosDias.join(' e ')}. ${pista ? `Pista: ${pista}. ` : ''}${exigidos.length ? 'São exigidos todos os carros de suporte.' : ''}`.trim(),
        'Dias segundo a Asphalt Wiki (dados de fãs). Horário de Brasília: o evento vira às 21h (0:00 UTC), segundo a página Timer da wiki.',
      ].join('\n');

      for (const j of janelas(dias, temporada)) {
        const nome = `Exclusive: ${principal?.nome ?? nomeDoCarro}`;
        eventos.push({
          id: id(`of-sem-${slug(nomeDoCarro)}-${chave(j.inicio)}`), nome, tipo: 'sem',
          ...janelaDoEvento(nome, chave(j.inicio), chave(j.fim + UM_DIA)), notas,
          foto: principal?.foto ?? '',
          carros: { principal: principal?.id ?? '', suporte: exigidos.map(c => c.id) },
        });
      }
    }
  } catch (f) {
    avisos.push(`Não consegui ler os eventos semanais na wiki; ficam de fora: ${f.message}`);
  }
  return eventos;
}
