/* Armazenamento no aparelho (IndexedDB) com cópia em memória que as telas observam.
   Mesmo banco e mesmas "lojas" da versão anterior, para não perder nada na troca. */
import { LOJAS, normalizar } from './modelos';
import type { Banco, Config, Loja, Registro } from './tipos';

const NOME = 'pit-wall-legends';
const VERSAO = 1;

let estado: Banco = { eventos: [], carros: [], noticias: [], metas: [], lembretes: [], config: [] };
let db: IDBDatabase | undefined;
const ouvintes = new Set<() => void>();

export const pegar = () => estado;
export const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const config = <I extends Config['id']>(id: I, banco: Banco = estado) =>
  banco.config.find(c => c.id === id) as Extract<Config, { id: I }> | undefined;

const mudar = (parte: Partial<Banco>) => {
  estado = { ...estado, ...parte };
  ouvintes.forEach(f => f());
};
const pedido = <T>(r: IDBRequest<T>) => new Promise<T>((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const concluir = (tx: IDBTransaction) => new Promise<void>((ok, erro) => {
  tx.oncomplete = () => ok();
  tx.onerror = tx.onabort = () => erro(tx.error ?? new Error('Não foi possível gravar.'));
});

export async function carregar() {
  if (!db) {
    const abrir = indexedDB.open(NOME, VERSAO);
    abrir.onupgradeneeded = () => {
      for (const loja of LOJAS) abrir.result.createObjectStore(loja, { keyPath: 'id' });
    };
    db = await pedido(abrir);
    db.onversionchange = () => { db?.close(); db = undefined; };
  }
  const listas = await Promise.all(LOJAS.map(loja => pedido(db!.transaction(loja).objectStore(loja).getAll())));
  mudar(Object.fromEntries(LOJAS.map((loja, i) => [loja, listas[i]])) as unknown as Banco);
}

export type Operacao = { loja: Loja; gravar: Registro } | { loja: Loja; apagar: string };

/* Várias gravações numa transação só: ou entram todas, ou nenhuma */
export async function gravarLote(ops: Operacao[]) {
  const tx = db!.transaction(LOJAS, 'readwrite');
  for (const op of ops) {
    const store = tx.objectStore(op.loja);
    if ('gravar' in op) store.put(op.gravar); else store.delete(op.apagar);
  }
  await concluir(tx);
  const parte: Record<string, Registro[]> = {};
  for (const loja of new Set(ops.map(o => o.loja))) {
    const mapa = new Map<string, Registro>(estado[loja].map(x => [x.id, x]));
    for (const op of ops) {
      if (op.loja !== loja) continue;
      if ('gravar' in op) mapa.set(op.gravar.id, op.gravar); else mapa.delete(op.apagar);
    }
    parte[loja] = [...mapa.values()];
  }
  mudar(parte as Partial<Banco>);
}

export async function salvar<L extends Loja>(loja: L, obj: object) {
  const limpo = normalizar(loja, obj);
  if (!limpo) throw new Error('Preencha os campos obrigatórios.');
  await gravarLote([{ loja, gravar: limpo }]);
  return limpo;
}

export const remover = (loja: Loja, id: string) => gravarLote([{ loja, apagar: id }]);

/* Apaga tudo e grava o backup numa única transação */
export async function substituirTudo(novo: Banco) {
  const tx = db!.transaction(LOJAS, 'readwrite');
  for (const loja of LOJAS) {
    const store = tx.objectStore(loja);
    store.clear();
    for (const item of novo[loja]) store.put(item);
  }
  await concluir(tx);
  mudar({ ...novo });
}
