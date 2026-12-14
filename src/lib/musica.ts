/* Música de fundo: a trilha livre toca sempre na mesma ordem, em ciclo, e o app sempre abre na primeira.
   O dono pode pausar, pular para a próxima e mudar o volume; não há barra de tempo nem como avançar ou voltar.
   As faixas ficam em public/trilha-livre/: Kevin MacLeod (incompetech.com), licença Creative Commons Atribuição 4.0. */
import { useSyncExternalStore } from 'react';
import { config, salvar } from './dados';
import { mensagem } from './util';

export interface Faixa { arquivo: string; titulo: string; artista: string }

/* Ordem fixa de reprodução. A licença pede o crédito, mostrado no painel de música. */
export const FAIXAS: readonly Faixa[] = [
  { arquivo: '01-volatile-reaction.mp3', titulo: 'Volatile Reaction', artista: 'Kevin MacLeod' },
  { arquivo: '02-aggressor.mp3', titulo: 'Aggressor', artista: 'Kevin MacLeod' },
  { arquivo: '03-metalmania.mp3', titulo: 'Metalmania', artista: 'Kevin MacLeod' },
  { arquivo: '04-rocket-power.mp3', titulo: 'Rocket Power', artista: 'Kevin MacLeod' },
  { arquivo: '05-hyperfun.mp3', titulo: 'Hyperfun', artista: 'Kevin MacLeod' },
  { arquivo: '06-dance-monster.mp3', titulo: 'Dance Monster', artista: 'Kevin MacLeod' },
  { arquivo: '07-danger-storm.mp3', titulo: 'Danger Storm', artista: 'Kevin MacLeod' },
];

export const VOLUME_PADRAO = 0.3;

export interface EstadoMusica {
  indice: number;        // faixa atual em FAIXAS
  tocando: boolean;
  ativa: boolean;        // o dono quer música; pode estar esperando o primeiro toque na tela
  volume: number;        // 0 a 1
  semArquivos: boolean;  // nenhuma faixa pôde ser carregada
}

let estado: EstadoMusica = { indice: 0, tocando: false, ativa: true, volume: VOLUME_PADRAO, semArquivos: false };
const ouvintes = new Set<() => void>();
const mudar = (parte: Partial<EstadoMusica>) => { estado = { ...estado, ...parte }; ouvintes.forEach(f => f()); };
export const useMusica = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);

const audio = new Audio();
audio.preload = 'auto';
const ausentes = new Set<number>(); // faixas cujo arquivo não existe ou não abre
let iniciada = false;
let esperandoToque = false;
let faixaSolta = false; // o arquivo foi solto ao sair do app; ao voltar, a faixa é carregada de novo
let relogioSalvar: ReturnType<typeof setTimeout>;

const gravar = () => {
  clearTimeout(relogioSalvar);
  relogioSalvar = setTimeout(() => {
    salvar('config', { id: 'musica', ativa: estado.ativa, volume: estado.volume }).catch(f => console.error(mensagem(f)));
  }, 400);
};

function carregar(indice: number) {
  audio.src = `./trilha-livre/${encodeURIComponent(FAIXAS[indice].arquivo)}`;
  mudar({ indice });
  atualizarSistema();
}

/* O navegador só deixa o som começar depois de um toque do dono: espera o primeiro e tenta de novo */
function esperarToque() {
  if (esperandoToque) return;
  esperandoToque = true;
  const eventos = ['pointerup', 'click', 'keydown'] as const;
  const tentar = () => {
    eventos.forEach(e => removeEventListener(e, tentar, true));
    esperandoToque = false;
    if (estado.ativa && audio.paused) tocar();
  };
  eventos.forEach(e => addEventListener(e, tentar, true));
}

function tocar() {
  if (estado.semArquivos) return;
  /* Fora da tela não toca nada: ao voltar, `voltarAoApp` retoma se o dono quer música. */
  if (document.hidden) return;
  audio.play().catch(f => {
    /* NotAllowedError: ainda sem toque do dono. AbortError: a faixa foi trocada no meio. */
    if (f?.name === 'NotAllowedError') esperarToque();
  });
}

/* Carrega a primeira faixa disponível a partir de "primeiro", seguindo a ordem e voltando ao começo depois da última */
function irPara(primeiro: number) {
  for (let k = 0; k < FAIXAS.length; k++) {
    const indice = (primeiro + k) % FAIXAS.length;
    if (ausentes.has(indice)) continue;
    carregar(indice);
    if (estado.ativa) tocar();
    return;
  }
  mudar({ semArquivos: true, tocando: false });
}

export const proxima = () => irPara(estado.indice + 1);

export function alternar() {
  if (estado.semArquivos) return;
  if (estado.tocando) { mudar({ ativa: false }); audio.pause(); } else { mudar({ ativa: true }); tocar(); }
  gravar();
}

export function definirVolume(v: number) {
  const volume = Math.min(1, Math.max(0, v));
  audio.volume = volume;
  mudar({ volume });
  gravar();
}

/* Botões da tela de bloqueio do Android: só tocar, pausar e pular. Sem barra de tempo, sem voltar faixa. */
function atualizarSistema() {
  if (!('mediaSession' in navigator) || document.hidden) return;
  const f = FAIXAS[estado.indice];
  navigator.mediaSession.metadata = new MediaMetadata({ title: f.titulo, artist: f.artista, album: 'Legends Database' });
}

/* O dono saiu do app (trocou de app, bloqueou a tela, fechou ou o sistema congelou a página): a música para,
   o arquivo é solto e a notificação de mídia do Android some. A escolha dele (ligada ou não) não muda. */
function sairDoApp() {
  if (!iniciada) return;
  audio.pause();
  audio.removeAttribute('src');
  audio.load(); // solta o arquivo e a conexão; sem isso o Android pode manter o player na barra de notificações
  faixaSolta = true;
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.metadata = null;
  }
}

/* Ao voltar, a faixa em que estava recomeça se o dono quer música */
function voltarAoApp() {
  if (!iniciada || document.hidden) return;
  if (faixaSolta) { faixaSolta = false; carregar(estado.indice); }
  if (estado.ativa && audio.paused) tocar();
}
function ligarSistema() {
  if (!('mediaSession' in navigator)) return;
  const acao = (nome: MediaSessionAction, f: MediaSessionActionHandler | null) => { try { navigator.mediaSession.setActionHandler(nome, f); } catch { /* ação não existe neste navegador */ } };
  acao('play', () => { mudar({ ativa: true }); tocar(); gravar(); });
  acao('pause', () => { mudar({ ativa: false }); audio.pause(); gravar(); });
  acao('nexttrack', proxima);
  for (const nome of ['previoustrack', 'seekto', 'seekbackward', 'seekforward', 'stop'] as const) acao(nome, null);
}

/* Chamada uma vez, depois que o banco do aparelho foi lido */
export function iniciarMusica() {
  if (iniciada) return;
  iniciada = true;
  const salvo = config('musica');
  const volume = salvo ? salvo.volume : VOLUME_PADRAO;
  audio.volume = volume;
  mudar({ ativa: salvo ? salvo.ativa : true, volume });

  const sessao = (e: MediaSessionPlaybackState) => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = e; };
  audio.addEventListener('playing', () => { mudar({ tocando: true }); sessao('playing'); });
  audio.addEventListener('pause', () => { mudar({ tocando: false }); sessao(document.hidden ? 'none' : 'paused'); });
  audio.addEventListener('ended', proxima);
  audio.addEventListener('error', () => {
    ausentes.add(estado.indice);
    proxima();
  });
  ligarSistema();
  document.addEventListener('visibilitychange', () => document.hidden ? sairDoApp() : voltarAoApp());
  addEventListener('pagehide', sairDoApp);
  addEventListener('freeze', sairDoApp);
  addEventListener('pageshow', voltarAoApp);
  irPara(0); // sempre começa pela primeira faixa
}
