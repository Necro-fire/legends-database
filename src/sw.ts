/// <reference lib="webworker" />
/* Modo offline e notificações. A lista de arquivos e a versão são preenchidas no build. */
import { carregar } from './lib/dados';
import { verificarAvisos } from './lib/avisos';
import { SERVIDORES_DE_FOTOS } from './lib/util';

declare const self: ServiceWorkerGlobalScope;
declare const __ARQUIVOS__: string[];
declare const __VERSAO__: string;

/* Fora do prefixo "pwl-" para sobreviver às atualizações do app */
const FOTOS = 'fotos-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(__VERSAO__)
    .then(c => c.addAll(__ARQUIVOS__.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n.startsWith('pwl-') && n !== __VERSAO__).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) {
    /* Foto de carro ou evento: guarda na primeira vez que aparece, para funcionar offline */
    if (SERVIDORES_DE_FOTOS.includes(url.hostname)) e.respondWith(caches.open(FOTOS).then(async c => {
      const guardada = await c.match(e.request);
      if (guardada) return guardada;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); // sem espaço: só não guarda
      return r;
    }));
    return;
  }
  if (url.pathname.includes('/dados/')) return; // os dados vão sempre à rede
  if (url.pathname.includes('/trilha-livre/')) return; // as músicas são grandes: o navegador cuida delas, sem guardar no cache do app
  if (url.pathname.includes('/abertura/')) return; // o vídeo de abertura também fica fora do cache do app
  e.respondWith(caches.open(__VERSAO__)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(guardado => guardado ?? fetch(e.request)));
});

/* O Android acorda o app instalado de tempos em tempos; o intervalo é decidido pelo sistema */
self.addEventListener('periodicsync' as any, (e: any) => {
  if (e.tag === 'avisos') e.waitUntil(carregar().then(() => verificarAvisos(self.registration)));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const destino = new URL(e.notification.data ?? './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async janelas => {
    const aberta = janelas[0];
    if (!aberta) return self.clients.openWindow(destino);
    await aberta.navigate(destino);
    return aberta.focus();
  }));
});
