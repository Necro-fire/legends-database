/* Som de toque nos botões. Gerado na hora com Web Audio (sem arquivo de som, sem licença): um "tique" curto e
   suave, com um timbre diferente para ligar, desligar e navegar. Volume baixo por padrão e sempre ajustável. */
import { useSyncExternalStore } from 'react';

export interface PreferenciaDeSons { ligado: boolean; volume: number } // volume 0 a 1
export const SONS_PADRAO: PreferenciaDeSons = { ligado: true, volume: 0.5 };
const CHAVE = 'ld.sons';

function ler(): PreferenciaDeSons {
  try {
    const o = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
    if (o && typeof o.ligado === 'boolean' && typeof o.volume === 'number') return { ligado: o.ligado, volume: Math.min(1, Math.max(0, o.volume)) };
  } catch { /* preferência ilegível: usa a padrão */ }
  return SONS_PADRAO;
}

let preferencia = ler();
const ouvintes = new Set<() => void>();
export const useSons = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => preferencia);

export function definirSons(parte: Partial<PreferenciaDeSons>) {
  preferencia = { ...preferencia, ...parte };
  try { localStorage.setItem(CHAVE, JSON.stringify(preferencia)); } catch { /* sem armazenamento: vale só nesta sessão */ }
  ouvintes.forEach(f => f());
}

export type TipoDeSom = 'toque' | 'ligar' | 'desligar' | 'navegar' | 'confirmar';

/* Cada som: notas [frequência em Hz, atraso em s] com onda suave; a segunda nota sobe (ligar) ou desce (desligar) */
const TIMBRES: Record<TipoDeSom, { notas: [number, number][]; onda: OscillatorType; duracao: number; forca: number }> = {
  toque: { notas: [[660, 0]], onda: 'sine', duracao: .07, forca: 1 },
  navegar: { notas: [[520, 0], [780, .045]], onda: 'sine', duracao: .08, forca: .9 },
  ligar: { notas: [[560, 0], [840, .05]], onda: 'triangle', duracao: .09, forca: .85 },
  desligar: { notas: [[620, 0], [410, .05]], onda: 'triangle', duracao: .09, forca: .8 },
  confirmar: { notas: [[523, 0], [784, .055]], onda: 'sine', duracao: .12, forca: 1 },
};

/* Ganho máximo do som mais forte. Com o volume padrão (50%) fica bem abaixo da música de fundo. */
const GANHO_MAXIMO = 0.16;
const INTERVALO_MINIMO_MS = 45; // dois toques quase juntos não empilham som

let contexto: AudioContext | null = null;
let ultimo = 0;

function obterContexto(): AudioContext | null {
  if (contexto) return contexto;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try { contexto = new Ctx({ latencyHint: 'interactive' }); } catch { return null; }
  return contexto;
}

export function tocarSom(tipo: TipoDeSom = 'toque') {
  if (!preferencia.ligado || preferencia.volume <= 0) return;
  const agora = performance.now();
  if (agora - ultimo < INTERVALO_MINIMO_MS) return;
  ultimo = agora;
  const ctx = obterContexto();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const t0 = ctx.currentTime + 0.005;
  const { notas, onda, duracao, forca } = TIMBRES[tipo];
  const pico = GANHO_MAXIMO * preferencia.volume * preferencia.volume * forca; // curva quadrática: o controle fica mais fino nos volumes baixos
  const saida = ctx.createGain();
  const suavizar = ctx.createBiquadFilter(); // corta o agudo áspero
  suavizar.type = 'lowpass';
  suavizar.frequency.value = 2400;
  saida.connect(suavizar).connect(ctx.destination);
  /* pequena variação de tom a cada toque, para não cansar de ouvir sempre idêntico */
  const variacao = 1 + (Math.random() - .5) * .03;
  for (const [freq, atraso] of notas) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = onda;
    osc.frequency.value = freq * variacao;
    const ini = t0 + atraso;
    env.gain.setValueAtTime(0.0001, ini);
    env.gain.exponentialRampToValueAtTime(pico, ini + .008);
    env.gain.exponentialRampToValueAtTime(0.0001, ini + duracao);
    osc.connect(env).connect(saida);
    osc.start(ini);
    osc.stop(ini + duracao + .02);
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
  }
  setTimeout(() => { saida.disconnect(); suavizar.disconnect(); }, (notas[notas.length - 1][1] + duracao + .1) * 1000);
}

/* O que conta como botão: tudo que o dono toca para fazer algo */
const ALVO = 'button, a[href], summary, [role=button], input[type=checkbox], input[type=radio], select';

function somDoAlvo(el: Element): TipoDeSom | null {
  if (el.matches(':disabled, [aria-disabled=true], [data-sem-som]')) return null;
  if (el instanceof HTMLInputElement) return el.checked ? 'ligar' : 'desligar';
  if (el instanceof HTMLSelectElement) return null; // o som sai quando o valor muda (veja "change")
  if (el.closest('nav')) return 'navegar';
  const pressionado = el.getAttribute('aria-pressed');
  if (pressionado !== null) return pressionado === 'true' ? 'desligar' : 'ligar'; // o clique vai inverter o estado atual
  if (el.matches('.btn:not(.sec), .cta')) return 'confirmar';
  return 'toque';
}

let iniciado = false;
/* Uma só escuta para o app inteiro: todo botão, atual ou futuro, ganha som sem mudar cada tela */
export function iniciarSons() {
  if (iniciado) return;
  iniciado = true;
  document.addEventListener('click', e => {
    if (!(e.target instanceof Element)) return;
    const alvo = e.target.closest(ALVO);
    if (!alvo) return;
    const tipo = somDoAlvo(alvo);
    if (tipo) tocarSom(tipo);
  }, true);
  document.addEventListener('change', e => {
    if (e.target instanceof HTMLSelectElement && !e.target.matches('[data-sem-som]')) tocarSom('toque');
  }, true);
  /* com o app fora da tela o navegador pode suspender o áudio; ao voltar, o próximo toque o retoma */
  document.addEventListener('visibilitychange', () => { if (document.hidden) contexto?.suspend().catch(() => {}); });
}
