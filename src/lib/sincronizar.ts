/* Traz dados/oficial.json para o aparelho sem passar por cima do que já estiver lá:
   - campo que foi alterado no aparelho continua como ficou;
   - item que a fonte retira sai, salvo se tiver sido alterado no aparelho.
   Para isso guarda em config "sync" a última versão recebida de cada item.
   Também enfileira avisos para o que o dono marcou como interesse (ver avisos.ts). */
import { pegar, config, gravarLote, type Operacao } from './dados';
import { normalizar } from './modelos';
import type { Loja, Novidade, Registro, Sync } from './tipos';

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const mesclar = (atual: any, anterior: any, novo: any) => Object.fromEntries(Object.keys(novo)
  .map(k => [k, igual(atual[k], anterior[k]) ? novo[k] : atual[k]])) as unknown as Registro;
const nomeDe = (r: Registro) => ('nome' in r ? r.nome : '');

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
  const marcados = config('interesses');
  const avisosLigados = config('avisos')?.ativo === true;
  const primeira = !sync;
  const ops: Operacao[] = [];
  const fila: Novidade[] = [];
  const nova: Sync['base'] = {};
  let novos = 0, atualizados = 0;

  const interessa = (loja: Loja, id: string) =>
    loja === 'eventos' ? Boolean(marcados?.eventos.includes(id)) : loja === 'carros' ? Boolean(marcados?.carros.includes(id)) : false;

  const aplicar = (loja: Loja, bruto: unknown) => {
    const novo = normalizar(loja, bruto);
    if (!novo) return;
    const atual = (pegar()[loja] as Registro[]).find(x => x.id === novo.id);
    const anterior = base[loja]?.[novo.id];
    (nova[loja] ??= {})[novo.id] = novo;
    if (!atual) {
      if (!anterior) {
        ops.push({ loja, gravar: novo });
        novos++;
        /* Notícia nova numa categoria escolhida pelo dono. A primeira coleta não avisa nada. */
        if (avisosLigados && !primeira && 'categoria' in novo && marcados?.categorias.includes(novo.categoria))
          fila.push({ chave: `nova:${novo.id}`, titulo: `Notícia nova: ${novo.categoria}`, corpo: novo.titulo, destino: './#noticias' });
      }
    } else if (anterior) {
      const final = mesclar(atual, anterior, novo);
      if (!igual(final, atual)) {
        ops.push({ loja, gravar: final });
        atualizados++;
        if (avisosLigados && interessa(loja, novo.id))
          fila.push({
            chave: `mudou:${novo.id}:${fonte.gerado}`,
            titulo: loja === 'carros' ? 'Carro de interesse foi atualizado' : 'Evento de interesse foi atualizado',
            corpo: nomeDe(final),
            destino: loja === 'carros' ? './#carros' : './#eventos',
          });
      }
    }
  };

  for (const loja of ['eventos', 'noticias', 'carros'] as const) for (const item of fonte[loja] ?? []) aplicar(loja, item);
  if (fonte.temporada) aplicar('config', fonte.temporada);

  /* Histórico: guarda cada temporada vista (o site só publica a atual) */
  if (fonte.temporada?.nome) {
    const antes = config('temporadas')?.lista ?? [];
    const { nome, inicio, fim } = fonte.temporada;
    const lista = normalizar('config', { id: 'temporadas', lista: [...antes.filter(t => t.nome !== nome), { nome, inicio, fim }] });
    if (lista && !igual(lista, config('temporadas'))) ops.push({ loja: 'config', gravar: lista });
  }

  /* Evento que a fonte renomeou ou cancelou: sai, se o dono não mexeu nele e ainda não acabou */
  for (const [id, anterior] of Object.entries(base.eventos ?? {})) {
    const atual = pegar().eventos.find(x => x.id === id);
    if (!nova.eventos?.[id] && atual && igual(atual, anterior) && new Date(atual.fim) > new Date()) ops.push({ loja: 'eventos', apagar: id });
  }

  ops.push({ loja: 'config', gravar: { id: 'sync', gerado: String(fonte.gerado), base: nova } });
  const av = config('avisos');
  if (fila.length && av?.ativo) ops.push({ loja: 'config', gravar: { ...av, fila: [...(av.fila ?? []), ...fila].slice(-50) } });
  await gravarLote(ops);
  return { novos, atualizados };
}
