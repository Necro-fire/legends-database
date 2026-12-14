/* Backup na nuvem das marcas e configurações do dono (Firestore, pela API REST: sem biblioteca extra).
   Guarda: interesses (eventos, carros, notícias, categorias), carros que ele tem, avisos já enviados, volume/estado da música
   e o histórico (só nome, tipo e datas dos eventos de temporadas passadas, que o site já não publica).
   Nunca guarda nome, e-mail nem outros dados pessoais, e os dados automáticos atuais (eventos, carros) não precisam de backup.

   Regra para nunca perder nada:
   - ao abrir, se o aparelho estiver vazio (app reinstalado), as marcas voltam da nuvem;
   - se os dois lados mudaram, vale a união das marcas (nada some);
   - só depois dessa conferência as mudanças novas passam a subir sozinhas. */
import { useSyncExternalStore } from 'react';
import { assinar, config, gravarLote, pegar, salvar } from './dados';
import { normalizar } from './modelos';
import { interesses } from './interesses';
import { mensagem } from './util';
import { FIREBASE } from './firebase';

export const nuvemConfigurada = Boolean(FIREBASE.projectId && FIREBASE.apiKey);

const ENDERECO = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/backup/dono?key=${FIREBASE.apiKey}`;

interface EventoPassado { id: string; nome: string; tipo: string; inicio: string; fim: string; temporada: string }
interface Copia {
  versao: 1;
  interesses: { eventos: string[]; carros: string[]; noticias: string[]; categorias: string[]; tenho: string[] };
  historico: EventoPassado[];
  enviados: string[];
  musica: { ativa: boolean; volume: number } | null;
}

const ordenar = (l: unknown): string[] => Array.isArray(l) ? [...new Set(l.map(String).filter(Boolean))].sort() : [];
const uniao = (a: string[], b: string[]) => ordenar([...a, ...b]);
const texto = (c: Copia) => JSON.stringify(c);
const vazio = (c: Copia) => !Object.values(c.interesses).some(l => l.length);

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

function doAparelho(): Copia {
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
function lerCopia(json: string): Copia {
  const o = JSON.parse(json);
  if (!o || typeof o !== 'object' || o.versao !== 1) throw new Error('A cópia na nuvem está em formato desconhecido.');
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

function unir(a: Copia, b: Copia): Copia {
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

/* ---------- Firestore (REST) ---------- */

async function pedir(opcoes?: RequestInit) {
  let r: Response;
  try { r = await fetch(ENDERECO, { ...opcoes, headers: { 'Content-Type': 'application/json' } }); }
  catch { throw new Error('Sem conexão com a nuvem.'); }
  if (r.status === 403) throw new Error('A nuvem recusou o acesso. Confira as regras do Firestore (arquivo firestore.rules).');
  return r;
}

async function lerDaNuvem(): Promise<{ json: string; atualizado: string } | null> {
  const r = await pedir();
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`A nuvem respondeu com erro ${r.status}.`);
  const d = await r.json();
  return { json: d.fields?.json?.stringValue ?? '', atualizado: d.fields?.atualizado?.stringValue ?? '' };
}

async function enviarParaNuvem(c: Copia) {
  const atualizado = new Date().toISOString();
  const r = await pedir({ method: 'PATCH', body: JSON.stringify({ fields: { json: { stringValue: texto(c) }, atualizado: { stringValue: atualizado } } }) });
  if (!r.ok) throw new Error(`Não consegui salvar na nuvem (erro ${r.status}).`);
  await salvar('config', { id: 'nuvem', enviado: texto(doAparelho()), visto: atualizado });
}

async function aplicar(c: Copia) {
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

/* ---------- Estado para a tela ---------- */

let erro = '', ocupado = false, pronto = false;
const ouvintes = new Set<() => void>();
const avisarTela = () => ouvintes.forEach(f => f());
const definirErro = (e: string) => { erro = e; avisarTela(); };
export const useNuvem = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => erro);

export type Resultado = 'desligado' | 'igual' | 'enviado' | 'restaurado' | 'unido' | 'ocupado';

/* Compara o aparelho com a nuvem e decide: nada, subir, descer ou unir */
export async function conciliar(): Promise<Resultado> {
  if (!nuvemConfigurada) return 'desligado';
  if (ocupado) return 'ocupado';
  ocupado = true;
  try {
    const local = doAparelho();
    const remoto = await lerDaNuvem();
    let r: Resultado;
    if (!remoto || !remoto.json) {
      if (!vazio(local)) await enviarParaNuvem(local);
      r = vazio(local) ? 'igual' : 'enviado';
    } else {
      const nuvem = lerCopia(remoto.json);
      const base = config('nuvem')?.enviado;
      const lt = texto(local), nt = texto(nuvem);
      if (lt === nt) { await salvar('config', { id: 'nuvem', enviado: lt, visto: remoto.atualizado }); r = 'igual'; }
      else if (lt === base || (vazio(local) && !base)) { await aplicar(nuvem); await salvar('config', { id: 'nuvem', enviado: texto(doAparelho()), visto: remoto.atualizado }); r = 'restaurado'; }
      else if (nt === base) { await enviarParaNuvem(local); r = 'enviado'; }
      else { const junto = unir(local, nuvem); await aplicar(junto); await enviarParaNuvem(doAparelho()); r = 'unido'; }
    }
    pronto = true;
    definirErro('');
    return r;
  } catch (f) {
    definirErro(mensagem(f));
    throw f;
  } finally { ocupado = false; }
}

let tempo: ReturnType<typeof setTimeout> | undefined;
function agendarEnvio() {
  if (!pronto || ocupado) return;
  if (texto(doAparelho()) === config('nuvem')?.enviado) return;
  clearTimeout(tempo);
  tempo = setTimeout(async () => {
    if (ocupado) return;
    ocupado = true;
    try { await enviarParaNuvem(doAparelho()); definirErro(''); }
    catch (f) { definirErro(mensagem(f)); }
    finally { ocupado = false; }
  }, 3000);
}

/* Chamada uma vez ao abrir o app */
export async function iniciarNuvem() {
  if (!nuvemConfigurada) return;
  assinar(agendarEnvio);
  const tentar = () => conciliar().catch(() => {}); // o erro aparece no Menu
  addEventListener('online', tentar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tentar(); });
  await tentar();
}
