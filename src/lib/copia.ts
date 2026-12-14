/* A "cópia": tudo o que é do dono e não pode se perder (marcas de interesse, carros que tem, avisos já enviados,
   volume da música e o histórico mínimo de temporadas passadas). Usada pelo arquivo de backup e pelo backup na nuvem.
   Nunca inclui nome, e-mail nem outros dados pessoais, nem os dados automáticos atuais (eventos e carros), que o coletor refaz. */
import { config, gravarLote, pegar, salvar } from './dados';
import { normalizar } from './modelos';
import { interesses } from './interesses';

export interface EventoPassado { id: string; nome: string; tipo: string; inicio: string; fim: string; temporada: string }
export interface Copia {
  versao: 1;
  interesses: { eventos: string[]; carros: string[]; noticias: string[]; categorias: string[]; tenho: string[] };
  historico: EventoPassado[];
  enviados: string[];
  musica: { ativa: boolean; volume: number } | null;
}

export const ordenar = (l: unknown): string[] => Array.isArray(l) ? [...new Set(l.map(String).filter(Boolean))].sort() : [];
export const uniao = (a: string[], b: string[]) => ordenar([...a, ...b]);
export const texto = (c: Copia) => JSON.stringify(c);
export const vazio = (c: Copia) => !Object.values(c.interesses).some(l => l.length);

const MAX_HISTORICO = 500;
const porId = (a: EventoPassado, b: EventoPassado) => a.id.localeCompare(b.id);

/* Eventos já encerrados de temporadas anteriores à atual, só com o essencial */
function passados(): EventoPassado[] {
  const atual = config('temporada')?.nome, agora = Date.now();
  return pegar().eventos
    .filter(e => e.temporada && e.temporada !== atual && new Date(e.fim).getTime() < agora)
    .map(e => ({ id: e.id, nome: e.nome, tipo: e.tipo, inicio: e.inicio, fim: e.fim, temporada: e.temporada! }))
    .sort(porId).slice(-MAX_HISTORICO);
}

export function doAparelho(): Copia {
  const i = interesses(), m = config('musica');
  return {
    versao: 1,
    interesses: { eventos: ordenar(i.eventos), carros: ordenar(i.carros), noticias: ordenar(i.noticias), categorias: ordenar(i.categorias), tenho: ordenar(i.tenho) },
    historico: passados(),
    enviados: ordenar(config('avisos')?.enviados).slice(-300),
    musica: m ? { ativa: m.ativa, volume: m.volume } : null,
  };
}

/* Lê o que veio da nuvem sem confiar no formato: o que não servir é descartado */
export function lerCopia(json: string): Copia {
  const o = JSON.parse(json);
  if (!o || typeof o !== 'object' || o.versao !== 1) throw new Error('A cópia está em formato desconhecido.');
  return copiaDeObjeto(o);
}

export function copiaDeObjeto(o: any): Copia {
  const m = o.musica;
  const texto1 = (v: unknown) => typeof v === 'string' ? v : '';
  return {
    versao: 1,
    interesses: { eventos: ordenar(o.interesses?.eventos), carros: ordenar(o.interesses?.carros), noticias: ordenar(o.interesses?.noticias), categorias: ordenar(o.interesses?.categorias), tenho: ordenar(o.interesses?.tenho) },
    historico: (Array.isArray(o.historico) ? o.historico : []).map((h: any) => ({ id: texto1(h?.id), nome: texto1(h?.nome), tipo: texto1(h?.tipo), inicio: texto1(h?.inicio), fim: texto1(h?.fim), temporada: texto1(h?.temporada) }))
      .filter((h: EventoPassado) => h.id && h.nome && h.inicio && h.fim && h.temporada).sort(porId).slice(-MAX_HISTORICO),
    enviados: ordenar(o.enviados).slice(-300),
    musica: m && typeof m === 'object' && typeof m.volume === 'number' ? { ativa: m.ativa !== false, volume: Math.min(1, Math.max(0, m.volume)) } : null,
  };
}

export function unir(a: Copia, b: Copia): Copia {
  return {
    versao: 1,
    interesses: {
      eventos: uniao(a.interesses.eventos, b.interesses.eventos), carros: uniao(a.interesses.carros, b.interesses.carros),
      noticias: uniao(a.interesses.noticias, b.interesses.noticias), categorias: uniao(a.interesses.categorias, b.interesses.categorias),
      tenho: uniao(a.interesses.tenho, b.interesses.tenho),
    },
    historico: [...new Map([...b.historico, ...a.historico].map(h => [h.id, h])).values()].sort(porId).slice(-MAX_HISTORICO),
    enviados: uniao(a.enviados, b.enviados).slice(-300),
    musica: a.musica ?? b.musica,
  };
}

/* Aplica a cópia no aparelho. Só acrescenta ou atualiza: o que já existe não é apagado fora das listas que ela traz. */
export async function aplicar(c: Copia) {
  await salvar('config', { id: 'interesses', ...c.interesses });
  /* Eventos de temporadas passadas que o aparelho não tem mais (ex.: app reinstalado) */
  const locais = new Set(pegar().eventos.map(e => e.id));
  const voltam = c.historico.filter(h => !locais.has(h.id))
    .map(h => normalizar('eventos', { ...h, notas: '', imagem: '', foto: '' }))
    .filter((e): e is NonNullable<typeof e> => Boolean(e)).map(gravar => ({ loja: 'eventos' as const, gravar }));
  if (voltam.length) await gravarLote(voltam);
  if (c.musica) await salvar('config', { id: 'musica', ...c.musica });
  const av = config('avisos');
  await salvar('config', { id: 'avisos', ativo: av?.ativo ?? false, fila: av?.fila ?? [], enviados: uniao(av?.enviados ?? [], c.enviados).slice(-300) });
}
