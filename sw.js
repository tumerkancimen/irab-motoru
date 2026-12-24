// Aibic İ'râb Motoru - service worker
// Yalnızca aynı origin statik dosyaları önbelleğe alır; dış API ve doğrulama isteklerine dokunmaz.
const CACHE_VERSION = 'v5';
const SHELL_CACHE = 'irab-shell-' + CACHE_VERSION;
const RUNTIME_CACHE = 'irab-runtime-' + CACHE_VERSION;

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/fonts.css',
  './css/tc-walnut.css',
  './aibic-data.js',
  './aibic-ui.js',
  './aibic-theme.js',
  './aibic-tts.js',
  './aibic-sync.js',
  './i18n-core.js',
  './aruz.js',
  './img/aibic-logo.png',
  './icons/favicon-48.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Dış kaynakları (Workers API, Gemini, Anthropic, Turnstile, Supabase, GoatCounter) asla yakalama
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Yazı tipleri ve simgeler: önbellek öncelikli
  if (url.pathname.includes('/fonts/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // Diğer aynı-origin dosyalar: ağ öncelikli, çevrimdışıysa önbellek
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
