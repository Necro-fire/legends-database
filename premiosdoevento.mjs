// Recompensas de cada evento, lidas da página do evento na wiki de fãs (asphalt.fandom.com, CC BY-SA).
// A wiki NÃO publica porcentagem de sorteio por estágio. O que ela traz, e o que lemos aqui:
//   1) caçadas (Car, Star e Epic Hunt): recompensa fixa por condição, com quantas vezes se ganha (tabela "Condition / Repeats / Reward");
//   2) Riot (Car Hunt): recompensa por faixa de posição ("Top 1%", "Top 5%"...);
//   3) Starway: blueprints do carro principal por etapa ("Main rewards");
//   4) pacotes à venda de alguns eventos, com a taxa de drop que a wiki informa ("Drop Rate").
// Páginas de outro formato (Grand Prix, Special Event, Tour...) ficam sem o campo: nada é estimado nem somado às cegas.

const limpar = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/'{2,3}/g, '').replace(/&nbsp;/g, ' ').trim();
const milhar = n => n.toLocaleString('pt-BR');
const inteiro = s => Number(String(s).replace(/[.,]/g, ''));

/* Texto da wiki sem marcação: {{A9stars|5}} vira "5★", ligações viram o rótulo, outros modelos somem */
function simples(s) {
  return limpar(s)
    .replace(/\{\{\s*a9stars\s*\|\s*(\d+)[^}]*\}\}/gi, '$1★')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\s+/g, ' ').trim();
}

/* ---- tabelas ---- */
const ATRIBUTO = /^\s*(?:[a-z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s|]+)\s*)+\|(?!\|)/i;

/* Células de uma linha da tabela; linhas que não começam com ! ou | continuam a célula anterior */
function celulas(trecho) {
  const cels = [];
  for (const l of trecho.split('\n')) {
    if (/^[!|]/.test(l) && !/^\|[+}-]/.test(l)) cels.push({ t: l.slice(1).replace(ATRIBUTO, '') });
    else if (cels.length && l.trim()) cels.at(-1).t += '\n' + l;
  }
  return cels.map(c => c.t.trim());
}

/* Frase que a wiki escreve logo antes da tabela ("Solo Rewards:", "After 3 Conditions are complete:"), como rótulo */
const ROTULO = [
  [/^after (\d+) conditions? (?:are|is) complete$/i, 'Depois de $1 condições'],
  [/^after the player qualifies for the final rounds$/i, 'Depois de se classificar para as finais'],
  [/^solo( rewards?)?$/i, 'Solo'], [/^club( rewards?)?$/i, 'Clube'], [/^rank rewards?$/i, 'Ranking'],
];
function rotuloAntes(antes) {
  const linha = antes.split('\n').map(l => l.trim()).filter(Boolean).at(-1) ?? '';
  const t = simples(linha.replace(/^\|\}/, '').replace(/^\*+/, '').replace(/\{\{\s*clr\s*\}\}/gi, '')).replace(/:$/, '').trim();
  if (!t || /^rewards?$/i.test(t) || t.length > 70 || /^[=!|{[<]/.test(linha.replace(/^\|\}/, '').trim())) return '';
  return ROTULO.reduce((s, [de, para]) => s.replace(de, para), t);
}

/* Cada tabela vira { linhas, antes }: a primeira linha é o cabeçalho e `antes` é o rótulo da tabela */
const tabelas = texto =>
  [...texto.matchAll(/^\{\|[^\n]*\n([\s\S]*?)^\|\}/gm)].map(m => ({
    linhas: m[1].split(/^\|-[^\n]*$/m).map(celulas).filter(r => r.length),
    antes: rotuloAntes(texto.slice(0, m.index)),
  }));

/* ---- seções ---- */
/* Um bloco por título (níveis 2 a 5). `nome` é o título de nível 2 ou, em páginas com subtítulos, o caminho deles ("Estágio 1 · Solo") */
const TITULO = [[/^stage (\d+)$/i, 'Estágio $1'], [/^club( rewards?)?$/i, 'Clube'], [/^solo( rewards?)?$/i, 'Solo'], [/^rank rewards?$/i, 'Ranking'], [/^round (\d+)$/i, 'Rodada $1']];
const traduzirTitulo = t => TITULO.reduce((s, [de, para]) => s.replace(de, para), t);
function secoes(texto) {
  const pilha = [];
  return texto.split(/^(?=(?:={2,5})[^=])/m).map(p => {
    const m = p.match(/^(={2,5})\s*([^=\n]*?)\s*\1[ \t]*\n?/);
    if (m) { const nivel = m[1].length - 2; pilha.length = nivel; pilha[nivel] = m[2]; }
    const fundos = pilha.slice(1).filter(t => t && !/^(rewards|stages)$/i.test(t)).map(traduzirTitulo);
    return { titulo: m?.[2] ?? '', nome: fundos.length ? fundos.join(' · ') : traduzirTitulo(pilha[0] ?? ''), corpo: m ? p.slice(m[0].length) : p };
  });
}

/* ---- traduções dos textos que se repetem ---- */
function condicao(bruto) {
  return bruto.split(/<br\s*\/?>/i).map(simples).filter(Boolean).map(p => {
    if (/^finish the race$/i.test(p)) return 'Terminar a corrida';
    if (/^win the race$/i.test(p)) return 'Vencer a corrida';
    const tempo = p.match(/^beat race time:?\s*(.*)$/i);
    if (tempo) return tempo[1] ? `Tempo abaixo de ${tempo[1]}` : 'Bater o tempo da corrida';
    return p;
  }).join(' · ');
}

function nota(bruto) {
  return bruto.split(/<br\s*\/?>/i).map(simples).filter(Boolean).map(p => {
    const classe = p.match(/^required class (\w) car$/i);
    if (classe) return `Exige carro de classe ${classe[1].toUpperCase()}`;
    const estrelas = p.match(/^required (\d)★ car$/i);
    if (estrelas) return `Exige carro de ${estrelas[1]}★`;
    return p;
  }).join(' · ');
}

/* ---- prêmios ---- */
const MODELO = /\{\{\s*(a9bpe|a9bp|a9epic|9e|a9keys|a9credits|a9tokens)\s*\|\s*([^}|]*)/i;

/* Um prêmio por linha ou <br>. Devolve o texto em português e quanto vale em blueprints e peças épicas. */
function premios(celula) {
  const saida = [];
  for (const bruto of celula.split(/<br\s*\/?>|\n/i)) {
    let p = limpar(bruto).replace(/^\*+\s*/, '').trim();
    if (!p) continue;
    const explicita = p.match(/^(\d[\d.,]*)\s*x\s*/i);
    const qtd = explicita ? inteiro(explicita[1]) : 1;
    if (explicita) p = p.slice(explicita[0].length);
    const m = p.match(MODELO);
    const tipo = m?.[1].toLowerCase();
    const nome = (m?.[2] ?? '').trim();
    if (tipo === 'a9bpe' || tipo === 'a9bp') saida.push({ texto: `${qtd}x Blueprint${nome ? ` (${nome.replace(/\s*Blueprint$/i, '')})` : ''}`, bp: qtd, epicas: 0 });
    else if (tipo === 'a9epic' || tipo === '9e') saida.push({ texto: `${qtd}x Peça importada épica${nome ? ` (${nome.replace(/\s*Epic Import Part$/i, '')})` : ''}`, bp: 0, epicas: qtd });
    else if (tipo === 'a9keys') saida.push({ texto: `${qtd}x Chave${nome ? ` (${nome.replace(/\s*Key$/i, '')})` : ''}`, bp: 0, epicas: 0 });
    else if (tipo === 'a9credits') saida.push({ texto: `${milhar(inteiro(nome))} créditos`, bp: 0, epicas: 0 });
    else if (tipo === 'a9tokens') saida.push({ texto: `${milhar(inteiro(nome))} tokens`, bp: 0, epicas: 0 });
    else {
      /* Modelo que não conhecemos, como {{A9styletokens|25}}: mantém o número e o nome, em vez de perder o prêmio */
      const outro = p.match(/\{\{\s*(?:a9)?([a-z]+)\s*\|\s*(\d[\d.,]*)\s*\}\}/i);
      const t = outro ? `${milhar(inteiro(outro[2]))} ${NOMES_DE_MODELO[outro[1].toLowerCase()] ?? outro[1].toLowerCase()}` : simples(p);
      if (t) saida.push({ texto: explicita ? `${qtd}x ${t}` : t, bp: 0, epicas: 0 });
    }
  }
  return saida;
}

const NOMES_DE_MODELO = { styletokens: 'Style Tokens', vippoints: 'VIP points' };
const soma = (itens, campo) => itens.reduce((s, i) => s + i[campo], 0);

/* ---- pista e ingressos ---- */
function detalheDe(corpo) {
  const ingressos = corpo.match(/\{\{\s*a9tickets\s*\|\s*(\d+)/i)?.[1];
  const pista = corpo.match(/^\*\s*Track:\s*(.*)$/im)?.[1] ?? corpo.match(/^\*\s*(-?\s*\([^)]*racers?[^)]*\).*)$/im)?.[1];
  const corredores = s => s.replace(/(\d+) racers?( only)?/gi, (_, n) => `${n} ${Number(n) === 1 ? 'corredor' : 'corredores'}`);
  const lugar = pista && corredores(simples(pista).replace(/^-\s*/, ''));
  /* Sem nome de pista, a wiki deixa só o modo entre parênteses */
  const pistaTexto = lugar && (lugar.startsWith('(') ? `Pista ainda não informada na wiki ${lugar}` : `Pista: ${lugar}`);
  return [ingressos && `${ingressos} ${Number(ingressos) === 1 ? 'ticket' : 'tickets'} por corrida`, pistaTexto].filter(Boolean).join(' · ');
}

const NOME_DA_FASE = { rewards: 'Recompensas', stages: 'Estágios' };
const GENERICAS = new Set(['Recompensas', 'Estágios']);

/* Caçadas e Riot: tabelas por condição ou por faixa de posição */
function fasesDeTabelas(texto, { semTabelaPorEtapa = false } = {}) {
  const fases = [];
  const pagina = secoes(texto);
  const geral = detalheDe(pagina.find(s => /^(track|tracks)$/i.test(s.titulo))?.corpo ?? '');
  for (const { nome, corpo } of pagina) {
    for (const { linhas, antes } of tabelas(corpo)) {
      const [cab, ...resto] = linhas;
      const nomes = cab.map(c => simples(c).toLowerCase());
      const base = NOME_DA_FASE[nome.toLowerCase()] ?? nome;
      const nomeFase = antes && antes !== base && !base.endsWith(antes) ? (base ? `${base} · ${antes}` : antes) : base;
      const detalhe = detalheDe(corpo) || geral;

      const [iCond, iPremio, iNota] = ['condition', 'reward', 'notes'].map(n => nomes.indexOf(n));
      /* "Repeats" (caçadas) ou "No. of repeats" (Tour, Starway); no Starway as tabelas por carro de suporte não entram */
      const iVezes = nomes.findIndex(n => /^(no\. of )?repeats$/.test(n));
      if (iCond >= 0 && iVezes >= 0 && iPremio >= 0) {
        if (semTabelaPorEtapa && nomes[iVezes].startsWith('no.')) continue;
        const lista = resto.map(r => {
          const itens = premios(r[iPremio] ?? '');
          const vezes = inteiro(simples(r[iVezes] ?? '').replace(/[^\d]/g, '') || 0);
          return { quando: condicao(r[iCond]), vezes, premio: itens.map(i => i.texto).join(' + '), nota: iNota > 0 ? nota(r[iNota] ?? '') : '', bp: soma(itens, 'bp') * (vezes || 1), epicas: soma(itens, 'epicas') * (vezes || 1) };
        }).filter(l => l.premio);
        if (lista.length) fases.push({ nome: nomeFase, detalhe, somar: true, linhas: lista });
      } else if (nomes[0] === 'position' && nomes[1]?.startsWith('reward')) {
        const lista = resto.map(r => {
          const itens = r.slice(1).flatMap(premios);
          return { quando: `${simples(r[0])} do ranking`, vezes: 0, premio: itens.map(i => i.texto).join(' + '), nota: '', bp: 0, epicas: 0 };
        }).filter(l => l.premio);
        if (lista.length) fases.push({ nome: GENERICAS.has(nomeFase) ? 'Recompensas por ranking' : nomeFase, detalhe, somar: false, linhas: lista });
      }
    }
  }
  return fases;
}

/* Starway: "Step 1 (required all support cars to be unlocked): 45x Blueprint" */
function fasesDoStarway(texto) {
  const secao = secoes(texto).find(s => /^main rewards$/i.test(s.titulo));
  if (!secao) return [];
  const linhas = [];
  for (const l of secao.corpo.split('\n')) {
    const m = l.match(/^\*\s*Step\s+(\d+)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/i);
    if (!m) continue;
    const exigencia = m[2] ?? '';
    const estrelas = exigencia.match(/starred-up to\s*\{\{\s*a9stars\s*\|\s*(\d)/i)?.[1];
    const itens = premios(m[3]);
    if (!itens.length) continue;
    linhas.push({
      quando: `Etapa ${m[1]}`, vezes: 0, premio: itens.map(i => i.texto).join(' + '),
      nota: estrelas ? `Todos os carros de suporte com ${estrelas}★` : /unlocked/i.test(exigencia) ? 'Todos os carros de suporte desbloqueados' : simples(exigencia),
      bp: soma(itens, 'bp'), epicas: soma(itens, 'epicas'),
    });
  }
  return linhas.length ? [{ nome: 'Blueprints por etapa', detalhe: '', somar: true, linhas }] : [];
}

/* Pacotes à venda com taxa de drop publicada */
const traduzirPacote = s => simples(s.replace(/^\s*\*+\s*/, '')
  .replace(/\{\{\s*a9bpe\s*\|\s*(\d+)\s*\}\}/gi, '$1 blueprints')
  .replace(/\{\{\s*a9tokens\s*\|\s*([\d.,]+)\s*\}\}/gi, '$1 tokens'))
  .replace(/\bhigh chance\b/i, 'chance alta').replace(/\blow chance\b/i, 'chance baixa')
  .replace(/(\d+) packs?\b/gi, (_, n) => `${n} ${Number(n) === 1 ? 'pacote' : 'pacotes'}`)
  .replace(/guaranteed Blueprints? of (?:1|the) featured cars?/i, 'blueprints garantidos de um carro destacado');

function pacotes(texto) {
  const saida = [];
  for (const { linhas } of tabelas(texto)) {
    const [cab, ...resto] = linhas;
    const nomes = cab.map(c => simples(c).toLowerCase());
    const iTaxa = nomes.findIndex(n => n.includes('drop rate'));
    if (iTaxa < 1) continue;
    const iCusto = nomes.findIndex(n => n === 'cost'), iBp = nomes.findIndex(n => n.startsWith('amount'));
    const iCarros = nomes.findIndex(n => n.startsWith('featured'));
    const lista = c => (c ?? '').split('\n').map(traduzirPacote).filter(Boolean);
    for (const r of resto) {
      const taxa = parseFloat(simples(r[iTaxa] ?? '').replace(',', '.'));
      const nome = simples(r[0] ?? '');
      if (nome && Number.isFinite(taxa)) saida.push({ nome, carros: iCarros > 0 ? simples(r[iCarros] ?? '').split(/\s*,\s*/).filter(c => c && c !== 'TBD').join(', ') : '', custo: iCusto > 0 ? lista(r[iCusto]) : [], blueprints: iBp > 0 ? lista(r[iBp]) : [], taxa });
    }
  }
  return saida;
}

/* { fases, pacotes } ou null quando a página não traz nada neste formato */
export function recompensasDaPagina(texto) {
  const starway = fasesDoStarway(texto);
  const fases = [...fasesDeTabelas(texto, { semTabelaPorEtapa: starway.length > 0 }), ...starway];
  const lista = pacotes(texto);
  return fases.length || lista.length ? { fases, pacotes: lista } : null;
}
