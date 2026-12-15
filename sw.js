// Service worker do Focus Rei: torna o app instalável e utilizável offline.
const CACHE = 'focus-rei-v1';
const SHELL = ['./', './index.html', './manifest.json', './icone-192.png', './icone-512.png', './icone-180.png'];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(c => c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const requisicao = evento.request;
  if (requisicao.method !== 'GET' || !requisicao.url.startsWith(self.location.origin)) return;
  // Requisições à nuvem (Supabase) nunca passam pelo cache.
  if (!requisicao.url.startsWith('https://lucasfla97.github.io/')) return;

  // Navegação: rede primeiro (para receber atualizações), cache como reserva offline.
  if (requisicao.mode === 'navigate') {
    evento.respondWith(
      fetch(requisicao)
        .then(resposta => {
          const copia = resposta.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copia));
          return resposta;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Demais arquivos: cache primeiro, atualizando em segundo plano.
  evento.respondWith(
    caches.match(requisicao).then(emCache => {
      const daRede = fetch(requisicao).then(resposta => {
        if (resposta.ok) caches.open(CACHE).then(cache => cache.put(requisicao, resposta.clone()));
        return resposta;
      }).catch(() => emCache);
      return emCache || daRede;
    })
  );
});
