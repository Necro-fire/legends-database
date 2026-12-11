/* Notificações de lembretes e de eventos perto do fim. Usado pela tela e pelo service worker. */
import { pegar, config, salvar } from './dados';
import { D, data, hora } from './util';
import type { Banco } from './tipos';

export interface Aviso { chaves: string[]; tag: string; titulo: string; corpo: string; destino: string }

export function pendentes(banco: Banco, enviados: string[], agora = Date.now()): Aviso[] {
  const ja = new Set(enviados);
  const avisos: Aviso[] = [];

  for (const l of banco.lembretes) {
    if (l.feito || !l.quando) continue;
    const t = data(l.quando).getTime(), chave = `lembrete:${l.id}:${l.quando}`;
    /* lembrete muito antigo não vale mais a pena avisar */
    if (t <= agora && agora - t < 2 * D && !ja.has(chave))
      avisos.push({ chaves: [chave], tag: chave, titulo: 'Lembrete', corpo: l.texto, destino: './#planner' });
  }

  /* Eventos que acabam em menos de 24 h vão todos numa notificação só */
  const acabando = banco.eventos
    .filter(e => data(e.inicio).getTime() <= agora && data(e.fim).getTime() > agora && data(e.fim).getTime() - agora <= D && !ja.has(`fim:${e.id}:${e.fim}`))
    .sort((a, b) => data(a.fim).getTime() - data(b.fim).getTime());
  if (acabando.length)
    avisos.push({
      chaves: acabando.map(e => `fim:${e.id}:${e.fim}`),
      tag: 'eventos-acabando',
      titulo: acabando.length === 1 ? 'Um evento acaba em menos de 24 h' : `${acabando.length} eventos acabam em menos de 24 h`,
      corpo: acabando.map(e => `${e.nome} (até ${hora(data(e.fim))})`).join('\n'),
      destino: './#eventos',
    });
  return avisos;
}

export async function verificarAvisos(registro: ServiceWorkerRegistration) {
  const opcoes = config('avisos');
  if (!opcoes?.ativo) return 0;
  const lista = pendentes(pegar(), opcoes.enviados);
  for (const a of lista)
    await registro.showNotification(a.titulo, { body: a.corpo, tag: a.tag, icon: 'icones/icone-192.png', lang: 'pt-BR', data: a.destino });
  if (lista.length) await salvar('config', { ...opcoes, enviados: [...opcoes.enviados, ...lista.flatMap(a => a.chaves)] });
  return lista.length;
}
