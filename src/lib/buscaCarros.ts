/* Busca e filtros da tela de Carros: tudo calculado no aparelho, só com o que a wiki e o site já trouxeram. */
import type { Carro, Classe, Evento } from './tipos';
import { marcaDe, slugDaMarca } from './marcas';
import { data } from './util';

export type Ordem =
  | 'rank' | 'indice' | 'velocidade' | 'aceleracao' | 'controle' | 'nitro' | 'estrelas' | 'classe'
  | 'custo' | 'blueprints' | 'novos' | 'nome' | 'marca';

export interface Filtros {
  busca: string;
  marcas: string[];          // slugs
  classes: Classe[];
  estrelas: number[];
  interesse: boolean; tenho: boolean; naoTenho: boolean; novos: boolean;
  naTemporada: boolean;      // aparece em evento da temporada atual
  principal: boolean;        // é o carro principal de algum evento da temporada
  soAtributos: boolean;      // a wiki publicou os atributos
  melhoresDaClasse: boolean; // entre os 10 de maior índice da própria classe
  rankMin: number; rankMax: number; // rankMax 0 = sem limite
  velMin: number;
  ordem: Ordem;
  crescente: boolean;
}

/* Ordens que começam do menor para o maior; as outras começam do maior para o menor */
export const COMECA_CRESCENTE: readonly Ordem[] = ['nome', 'marca', 'custo', 'blueprints'];

export const FILTROS_PADRAO: Filtros = {
  busca: '', marcas: [], classes: [], estrelas: [],
  interesse: false, tenho: false, naoTenho: false, novos: false,
  naTemporada: false, principal: false, soAtributos: false, melhoresDaClasse: false,
  rankMin: 0, rankMax: 0, velMin: 0,
  ordem: 'rank', crescente: false,
};

export const ROTULO_ORDEM: Record<Ordem, string> = {
  rank: 'Rank', indice: 'Índice de corrida', velocidade: 'Velocidade', aceleracao: 'Aceleração', controle: 'Controle', nitro: 'Nitro',
  estrelas: 'Estrelas', classe: 'Classe', custo: 'Custo até o máximo', blueprints: 'Blueprints até o máximo', novos: 'Novos primeiro',
  nome: 'Nome', marca: 'Marca',
};

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ORDEM_CLASSE: Record<Classe, number> = { '?': 0, D: 1, C: 2, B: 3, A: 4, S: 5 };

/* Índice de corrida: conta do app, não é opinião de jogador nem lista da comunidade.
   Junta os atributos que a wiki publica: aceleração 35%, controle 30%, nitro 20% e velocidade 15%
   (a velocidade entra em proporção à maior do jogo). Carro sem atributos publicados fica sem índice (0). */
export const PESOS_INDICE = { aceleracao: .35, controle: .3, nitro: .2, velocidade: .15 } as const;

export function calcularIndices(carros: readonly Carro[]): Map<string, number> {
  const maiorVelocidade = Math.max(1, ...carros.map(c => c.atributos.velocidade));
  const indices = new Map<string, number>();
  for (const c of carros) {
    const a = c.atributos;
    if (!a.aceleracao && !a.controle && !a.nitro && !a.velocidade) { indices.set(c.id, 0); continue; }
    const v = PESOS_INDICE.aceleracao * a.aceleracao + PESOS_INDICE.controle * a.controle + PESOS_INDICE.nitro * a.nitro
      + PESOS_INDICE.velocidade * (a.velocidade / maiorVelocidade * 100);
    indices.set(c.id, Math.round(v * 10) / 10);
  }
  return indices;
}

/* Os 10 de maior índice de cada classe (a disputa de corrida é por classe) */
export function melhoresPorClasse(carros: readonly Carro[], indices: Map<string, number>, quantos = 10): Set<string> {
  const escolhidos = new Set<string>();
  const porClasse = new Map<Classe, Carro[]>();
  for (const c of carros) if ((indices.get(c.id) ?? 0) > 0) porClasse.set(c.classe, [...(porClasse.get(c.classe) ?? []), c]);
  for (const lista of porClasse.values())
    lista.sort((x, y) => indices.get(y.id)! - indices.get(x.id)!).slice(0, quantos).forEach(c => escolhidos.add(c.id));
  return escolhidos;
}

/* Carros que aparecem em eventos da temporada atual (principal e suporte), como a wiki informa */
export function carrosDaTemporada(eventos: readonly Evento[], temporada: string | undefined): { todos: Set<string>; principais: Set<string> } {
  const todos = new Set<string>(), principais = new Set<string>();
  const agora = Date.now();
  for (const e of eventos) {
    if (!e.carros) continue;
    const daTemporada = temporada ? e.temporada === temporada : (data(e.fim).getTime() >= agora || Number.isNaN(data(e.fim).getTime()));
    if (!daTemporada) continue;
    if (e.carros.principal) { principais.add(e.carros.principal); todos.add(e.carros.principal); }
    e.carros.suporte.forEach(id => todos.add(id));
  }
  return { todos, principais };
}

export interface Contexto {
  indices: Map<string, number>;
  melhores: Set<string>;
  daTemporada: { todos: Set<string>; principais: Set<string> };
  interesses: Set<string>;
  garagem: Set<string>;
}

const custoDe = (c: Carro) => c.evolucao?.custos.total ?? 0;

/* Valor em que cada ordem se baseia; 0 = a fonte não traz (esses ficam por último, qualquer que seja o sentido) */
export function valorDaOrdem(c: Carro, ordem: Ordem, ctx: Pick<Contexto, 'indices'>): number {
  switch (ordem) {
    case 'rank': return c.rank;
    case 'indice': return ctx.indices.get(c.id) ?? 0;
    case 'velocidade': return c.atributos.velocidade;
    case 'aceleracao': return c.atributos.aceleracao;
    case 'controle': return c.atributos.controle;
    case 'nitro': return c.atributos.nitro;
    case 'estrelas': return c.estrelas;
    case 'classe': return ORDEM_CLASSE[c.classe];
    case 'custo': return custoDe(c);
    case 'blueprints': return c.pecasTotal;
    case 'novos': return Number(c.novo);
    default: return 0;
  }
}

/* Texto curto para o cartão mostrar o valor pelo qual a lista está ordenada */
export function textoDaOrdem(c: Carro, ordem: Ordem, ctx: Pick<Contexto, 'indices'>): string {
  const v = valorDaOrdem(c, ordem, ctx);
  const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  switch (ordem) {
    case 'indice': return v ? `Índice ${n(v)}` : 'Índice —';
    case 'velocidade': return v ? `${n(v)} km/h` : '— km/h';
    case 'aceleracao': return v ? `Acel. ${n(v)}` : 'Acel. —';
    case 'controle': return v ? `Contr. ${n(v)}` : 'Contr. —';
    case 'nitro': return v ? `Nitro ${n(v)}` : 'Nitro —';
    case 'custo': return v ? `${n(v / 1000)} mil cr.` : '— cr.';
    case 'blueprints': return v ? `${v} blueprints` : '— blueprints';
    default: return c.atributos.velocidade ? `${n(c.atributos.velocidade)} km/h` : '— km/h';
  }
}

export function filtrar(carros: readonly Carro[], f: Filtros, ctx: Contexto): Carro[] {
  const termos = semAcento(f.busca).split(/\s+/).filter(Boolean);
  const marcas = new Set(f.marcas), classes = new Set(f.classes), estrelas = new Set(f.estrelas);
  const lista = carros.filter(c => {
    if (termos.length) {
      const palheiro = semAcento(c.nome + ' ' + marcaDe(c.nome));
      if (!termos.every(t => palheiro.includes(t))) return false;
    }
    if (marcas.size && !marcas.has(slugDaMarca(marcaDe(c.nome)))) return false;
    if (classes.size && !classes.has(c.classe)) return false;
    if (estrelas.size && !estrelas.has(c.estrelas)) return false;
    if (f.interesse && !ctx.interesses.has(c.id)) return false;
    if (f.tenho && !ctx.garagem.has(c.id)) return false;
    if (f.naoTenho && ctx.garagem.has(c.id)) return false;
    if (f.novos && !c.novo) return false;
    if (f.naTemporada && !ctx.daTemporada.todos.has(c.id)) return false;
    if (f.principal && !ctx.daTemporada.principais.has(c.id)) return false;
    if (f.soAtributos && !(ctx.indices.get(c.id) ?? 0)) return false;
    if (f.melhoresDaClasse && !ctx.melhores.has(c.id)) return false;
    if ((f.rankMin > 0 || f.rankMax > 0) && !c.rank) return false;
    if (f.rankMin > 0 && c.rank < f.rankMin) return false;
    if (f.rankMax > 0 && c.rank > f.rankMax) return false;
    if (f.velMin > 0 && c.atributos.velocidade < f.velMin) return false;
    return true;
  });
  return ordenar(lista, f, ctx);
}

export function ordenar(lista: Carro[], f: Pick<Filtros, 'ordem' | 'crescente'>, ctx: Pick<Contexto, 'indices'>): Carro[] {
  const sentido = f.crescente ? 1 : -1;
  const porNome = (x: Carro, y: Carro) => x.nome.localeCompare(y.nome, 'pt-BR');
  return [...lista].sort((x, y) => {
    if (f.ordem === 'nome') return sentido * porNome(x, y);
    if (f.ordem === 'marca') return sentido * marcaDe(x.nome).localeCompare(marcaDe(y.nome), 'pt-BR') || porNome(x, y);
    const a = valorDaOrdem(x, f.ordem, ctx), b = valorDaOrdem(y, f.ordem, ctx);
    /* sem valor (a fonte não traz) vai para o fim nos dois sentidos, exceto em "novos", onde 0 é um valor de verdade */
    if (f.ordem !== 'novos' && f.ordem !== 'classe') { if (!a && b) return 1; if (a && !b) return -1; }
    return sentido * (a - b) || y.rank - x.rank || porNome(x, y);
  });
}

/* Quantos filtros estão ligados (sem contar busca e ordem) */
export function filtrosAtivos(f: Filtros): number {
  return f.marcas.length + f.classes.length + f.estrelas.length
    + [f.interesse, f.tenho, f.naoTenho, f.novos, f.naTemporada, f.principal, f.soAtributos, f.melhoresDaClasse].filter(Boolean).length
    + (f.rankMin > 0 || f.rankMax > 0 ? 1 : 0) + (f.velMin > 0 ? 1 : 0);
}
