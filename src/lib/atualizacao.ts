/* Atualização do próprio app. O sw.js novo se instala e assume sozinho (skipWaiting + claim),
   mas a tela já aberta continua com o código velho até recarregar. Aqui o app descobre isso,
   avisa o dono e recarrega quando ele tocar em "Atualizar". Não precisa apagar e instalar de novo. */
import { useSyncExternalStore } from 'react';

let pronta = false;
const ouvintes = new Set<() => void>();
const definir = (v: boolean) => { pronta = v; ouvintes.forEach(f => f()); };

/* true quando há uma versão nova já instalada, esperando o dono recarregar */
export const useNovaVersao = () =>
  useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => pronta);

let registro: ServiceWorkerRegistration | undefined;

export async function iniciarAtualizacoes() {
  if (!('serviceWorker' in navigator)) return;
  /* Na primeira instalação não havia controlador: o "controllerchange" dela não é atualização */
  let anterior = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (anterior) definir(true);
    anterior = navigator.serviceWorker.controller;
  });
  /* updateViaCache: o navegador sempre busca o sw.js na rede, sem usar o cache da hospedagem */
  registro = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const conferir = () => { registro?.update().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
  setInterval(conferir, 30 * 60 * 1000);
  conferir();
}

/* Conferência pedida pelo dono: espera a instalação terminar para dar uma resposta certa */
export async function verificarAgora(): Promise<'nova' | 'atual' | 'erro'> {
  if (!registro) return 'erro';
  try { await registro.update(); } catch { return 'erro'; }
  const novo = registro.installing ?? registro.waiting;
  if (novo && novo.state !== 'activated') {
    await new Promise<void>(ok => {
      novo.addEventListener('statechange', () => { if (novo.state === 'activated' || novo.state === 'redundant') ok(); });
      setTimeout(ok, 15000);
    });
  }
  return pronta ? 'nova' : 'atual';
}

export const aplicarAtualizacao = () => location.reload();
