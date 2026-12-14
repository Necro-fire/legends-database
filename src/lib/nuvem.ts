/* Backup na nuvem das marcas e configurações do dono: arquivo público no GitHub (github.ts) ou, se preferir, Firestore
   (firebase.ts, pela API REST: sem biblioteca extra). Vale o GitHub quando github.ts estiver preenchido.
   Guarda: interesses (eventos, carros, notícias, categorias), carros que ele tem, avisos já enviados, volume/estado da música
   e o histórico (só nome, tipo e datas dos eventos de temporadas passadas, que o site já não publica).
   Nunca guarda nome, e-mail nem outros dados pessoais, e os dados automáticos atuais (eventos, carros) não precisam de backup.

   Regra para nunca perder nada:
   - ao abrir, se o aparelho estiver vazio (app reinstalado), as marcas voltam da nuvem;
   - se os dois lados mudaram, vale a união das marcas (nada some);
   - só depois dessa conferência as mudanças novas passam a subir sozinhas. */
import { useSyncExternalStore } from 'react';
import { assinar, config, salvar } from './dados';
import { aplicar, doAparelho, lerCopia, texto, unir, vazio, type Copia } from './copia';
import { mensagem } from './util';
import { FIREBASE } from './firebase';
import { GITHUB, MENSAGEM_SEM_TOKEN, gravarNoGithub, lerDoGithub, lerToken } from './github';

export const destinoDaNuvem: 'github' | 'firebase' | '' =
  GITHUB.dono && GITHUB.repositorio ? 'github' : FIREBASE.projectId && FIREBASE.apiKey ? 'firebase' : '';
export const nuvemConfigurada = destinoDaNuvem !== '';
/* No GitHub, ler é aberto mas gravar precisa do token guardado no aparelho */
export const podeGravarNaNuvem = () => destinoDaNuvem !== 'github' || Boolean(lerToken());

const ENDERECO = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/backup/dono?key=${FIREBASE.apiKey}`;


/* ---------- Firestore (REST) ---------- */

async function pedir(opcoes?: RequestInit) {
  let r: Response;
  try { r = await fetch(ENDERECO, { ...opcoes, headers: { 'Content-Type': 'application/json' } }); }
  catch { throw new Error('Sem conexão com a nuvem.'); }
  if (r.status === 403) throw new Error('A nuvem recusou o acesso. Confira as regras do Firestore (arquivo firestore.rules).');
  return r;
}

async function lerDaNuvem(): Promise<{ json: string; atualizado: string } | null> {
  if (destinoDaNuvem === 'github') {
    const json = await lerDoGithub();
    return json === null ? null : { json, atualizado: new Date().toISOString() };
  }
  const r = await pedir();
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`A nuvem respondeu com erro ${r.status}.`);
  const d = await r.json();
  return { json: d.fields?.json?.stringValue ?? '', atualizado: d.fields?.atualizado?.stringValue ?? '' };
}

async function enviarParaNuvem(c: Copia) {
  const atualizado = new Date().toISOString();
  if (destinoDaNuvem === 'github') await gravarNoGithub(JSON.stringify(c, null, 2) + '\n');
  else {
    const r = await pedir({ method: 'PATCH', body: JSON.stringify({ fields: { json: { stringValue: texto(c) }, atualizado: { stringValue: atualizado } } }) });
    if (!r.ok) throw new Error(`Não consegui salvar na nuvem (erro ${r.status}).`);
  }
  await salvar('config', { id: 'nuvem', enviado: texto(doAparelho()), visto: atualizado });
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
      if (!vazio(local)) { if (!podeGravarNaNuvem()) throw new Error(MENSAGEM_SEM_TOKEN); await enviarParaNuvem(local); }
      r = vazio(local) ? 'igual' : 'enviado';
    } else {
      const nuvem = lerCopia(remoto.json);
      const base = config('nuvem')?.enviado;
      const lt = texto(local), nt = texto(nuvem);
      if (lt === nt) { await salvar('config', { id: 'nuvem', enviado: lt, visto: remoto.atualizado }); r = 'igual'; }
      else if (lt === base || (vazio(local) && !base)) { await aplicar(nuvem); await salvar('config', { id: 'nuvem', enviado: texto(doAparelho()), visto: remoto.atualizado }); r = 'restaurado'; }
      else if (nt === base) { if (!podeGravarNaNuvem()) throw new Error(MENSAGEM_SEM_TOKEN); await enviarParaNuvem(local); r = 'enviado'; }
      else { const junto = unir(local, nuvem); await aplicar(junto); if (!podeGravarNaNuvem()) throw new Error(MENSAGEM_SEM_TOKEN); await enviarParaNuvem(doAparelho()); r = 'unido'; }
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
  if (!podeGravarNaNuvem()) { definirErro(MENSAGEM_SEM_TOKEN); return; }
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
