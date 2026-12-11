/* Traz dados/oficial.json para o aparelho sem passar por cima do que o dono fez:
   - campo que o dono mudou continua como ele deixou;
   - item que o dono apagou não volta.
   Para isso guarda em config "sync" a última versão recebida de cada item. */
import { pegar, config, gravarLote, type Operacao } from './dados';
import { normalizar } from './modelos';
import type { Loja, Registro, Sync } from './tipos';

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const mesclar = (atual: any, anterior: any, novo: any) => Object.fromEntries(Object.keys(novo)
  .map(k => [k, igual(atual[k], anterior[k]) ? novo[k] : atual[k]])) as unknown as Registro;

export async function sincronizar({ forcar = false } = {}) {
  let fonte: any;
  try {
    const r = await fetch('dados/oficial.json', { cache: 'no-store' });
    if (!r.ok) return null;
    fonte = await r.json();
  } catch { return null; } // sem rede: fica com o que já está no aparelho
  const sync = config('sync');
  if (!forcar && sync?.gerado === fonte.gerado) return { novos: 0, atualizados: 0 };

  const base = sync?.base ?? {};
  const ops: Operacao[] = [];
  const nova: Sync['base'] = {};
  let novos = 0, atualizados = 0;

  const aplicar = (loja: Loja, bruto: unknown) => {
    const novo = normalizar(loja, bruto);
    if (!novo) return;
    const atual = (pegar()[loja] as Registro[]).find(x => x.id === novo.id);
    const anterior = base[loja]?.[novo.id];
    (nova[loja] ??= {})[novo.id] = novo;
    if (!atual) {
      if (!anterior) { ops.push({ loja, gravar: novo }); novos++; }
    } else if (anterior) {
      const final = mesclar(atual, anterior, novo);
      if (!igual(final, atual)) { ops.push({ loja, gravar: final }); atualizados++; }
    }
  };

  for (const loja of ['eventos', 'noticias', 'carros'] as const) for (const item of fonte[loja] ?? []) aplicar(loja, item);
  if (fonte.temporada) aplicar('config', fonte.temporada);

  /* Evento que a fonte renomeou ou cancelou: sai, se o dono não mexeu nele e ainda não acabou */
  for (const [id, anterior] of Object.entries(base.eventos ?? {})) {
    const atual = pegar().eventos.find(x => x.id === id);
    if (!nova.eventos?.[id] && atual && igual(atual, anterior) && new Date(atual.fim) > new Date()) ops.push({ loja: 'eventos', apagar: id });
  }

  ops.push({ loja: 'config', gravar: { id: 'sync', gerado: String(fonte.gerado), base: nova } });
  await gravarLote(ops);
  return { novos, atualizados };
}
