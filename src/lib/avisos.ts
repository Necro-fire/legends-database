/* Avisos no aparelho: eventos marcados que começam ou terminam em menos de 24 h, e que acabaram de começar ou de terminar,
   e novidades da sincronização (carro marcado atualizado, notícia nova de categoria escolhida).
   Usado pela tela e pelo service worker. */
import { pegar, config, salvar } from './dados';
import { interesses } from './interesses';
import { D, data, hora } from './util';

const H = 36e5;
import type { Banco } from './tipos';

export interface Aviso { chaves: string[]; tag: string; titulo: string; corpo: string; destino: string }

export function pendentes(banco: Banco, enviados: string[], agora = Date.now()): Aviso[] {
  const ja = new Set(enviados);
  const marcados = interesses(banco).eventos;
  const meus = banco.eventos.filter(e => marcados.includes(e.id));

  const comecam = meus
    .filter(e => { const a = data(e.inicio).getTime(); return a > agora && a - agora <= D && !ja.has(`inicio:${e.id}:${e.inicio}`); })
    .sort((x, y) => data(x.inicio).getTime() - data(y.inicio).getTime());
  const terminam = meus
    .filter(e => { const a = data(e.inicio).getTime(), b = data(e.fim).getTime(); return a <= agora && b > agora && b - agora <= D && !ja.has(`fim:${e.id}:${e.fim}`); })
    .sort((x, y) => data(x.fim).getTime() - data(y.fim).getTime());

  /* Já começou (há até 6 h) ou já terminou (há até 12 h). O Android não deixa o app agendar o minuto exato:
     com o app aberto o aviso sai na hora; fechado, sai quando o sistema o acordar ou quando for aberto. */
  const comecaram = meus
    .filter(e => { const a = data(e.inicio).getTime(); return a <= agora && agora - a <= 6 * H && !ja.has(`comecou:${e.id}:${e.inicio}`); })
    .sort((x, y) => data(x.inicio).getTime() - data(y.inicio).getTime());
  const acabaram = meus
    .filter(e => { const b = data(e.fim).getTime(); return b <= agora && agora - b <= 12 * H && !ja.has(`acabou:${e.id}:${e.fim}`); })
    .sort((x, y) => data(x.fim).getTime() - data(y.fim).getTime());

  const avisos: Aviso[] = [];
  if (comecam.length)
    avisos.push({
      chaves: comecam.map(e => `inicio:${e.id}:${e.inicio}`),
      tag: 'interesse-comecando',
      titulo: comecam.length === 1 ? 'Evento de interesse começa em menos de 24 h' : `${comecam.length} eventos de interesse começam em menos de 24 h`,
      corpo: comecam.map(e => `${e.nome} (${hora(data(e.inicio))})`).join('\n'),
      destino: './#eventos',
    });
  if (terminam.length)
    avisos.push({
      chaves: terminam.map(e => `fim:${e.id}:${e.fim}`),
      tag: 'interesse-terminando',
      titulo: terminam.length === 1 ? 'Evento de interesse termina em menos de 24 h' : `${terminam.length} eventos de interesse terminam em menos de 24 h`,
      corpo: terminam.map(e => `${e.nome} (até ${hora(data(e.fim))})`).join('\n'),
      destino: './#eventos',
    });
  if (comecaram.length)
    avisos.push({
      chaves: comecaram.map(e => `comecou:${e.id}:${e.inicio}`),
      tag: 'interesse-comecou',
      titulo: comecaram.length === 1 ? 'Evento de interesse começou' : `${comecaram.length} eventos de interesse começaram`,
      corpo: comecaram.map(e => `${e.nome} (desde ${hora(data(e.inicio))})`).join('\n'),
      destino: './#eventos',
    });
  if (acabaram.length)
    avisos.push({
      chaves: acabaram.map(e => `acabou:${e.id}:${e.fim}`),
      tag: 'interesse-acabou',
      titulo: acabaram.length === 1 ? 'Evento de interesse terminou' : `${acabaram.length} eventos de interesse terminaram`,
      corpo: acabaram.map(e => `${e.nome} (terminou às ${hora(data(e.fim))})`).join('\n'),
      destino: './#eventos',
    });
  return avisos;
}

export async function verificarAvisos(registro: ServiceWorkerRegistration) {
  const opcoes = config('avisos');
  if (!opcoes?.ativo) return 0;
  const enviados = opcoes.enviados ?? [];
  const novidades: Aviso[] = (opcoes.fila ?? [])
    .filter(f => !enviados.includes(f.chave))
    .map(f => ({ chaves: [f.chave], tag: f.chave, titulo: f.titulo, corpo: f.corpo, destino: f.destino }));
  const lista = [...pendentes(pegar(), enviados), ...novidades];
  for (const a of lista)
    await registro.showNotification(a.titulo, { body: a.corpo, tag: a.tag, icon: 'icones/icone-192.png', lang: 'pt-BR', data: a.destino });
  if (lista.length) await salvar('config', { ...opcoes, enviados: [...enviados, ...lista.flatMap(a => a.chaves)], fila: [] });
  return lista.length;
}
