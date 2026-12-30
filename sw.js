// Service worker: fa funzionare l'app senza internet.
// AUMENTA la versione a ogni pubblicazione (uguale a js/versione.js).
const VERSIONE = '0.1.0';
const CACHE = `melascanner-app-${VERSIONE}`;

const FILE_APP = [
  './',
  './index.html',
  './aiuto.html',
  './manifest.webmanifest',
  './css/stile.css',
  './js/versione.js',
  './js/app.js',
  './js/aiuto.js',
  './js/aggiornamento.js',
  './js/archivio.js',
  './js/avvisi.js',
  './js/impostazioni.js',
  './js/scansioni.js',
  './icone/logo.svg',
  './icone/icona-48.png',
  './icone/icona-192.png',
  './icone/icona-512.png',
  './icone/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  // 'reload' salta la cache del browser: si scaricano sempre i file nuovi.
  e.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(FILE_APP.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Solo le vecchie versioni dell'app: i file pesanti e gli altri siti restano.
    const nomi = await caches.keys();
    await Promise.all(nomi
      .filter((n) => n.startsWith('melascanner-app-') && n !== CACHE)
      .map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

// La nuova versione subentra solo quando l'utente tocca "aggiorna".
self.addEventListener('message', (e) => {
  if (e.data === 'AGGIORNA') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const salvato = await cache.match(request, { ignoreSearch: true });
    if (salvato) return salvato;
    try {
      return await fetch(request);
    } catch (errore) {
      if (request.mode === 'navigate') return cache.match('./index.html');
      throw errore;
    }
  })());
});
