const VERSION = 'v10';
const CACHE = `ktt-${VERSION}`;

const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'src/app.js',
  'src/questions.js',
  'src/quiz.js',
  'src/bank/sources.js',
  'src/bank/regulatory.js',
  'src/bank/professional.js',
  'src/bank/safeguarding.js',
  'src/bank/equalities.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // cache: 'reload' bypasses the HTTP cache, so a new version never
        // picks up the previous deploy's files from GitHub Pages' 10 minute
        // cache headers.
        Promise.all(
          ASSETS.map((url) =>
            fetch(new Request(url, { cache: 'reload' })).then((res) => {
              if (!res.ok) throw new Error(`could not cache ${url}: ${res.status}`);
              return cache.put(url, res);
            }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // Pages: network first, so a new deploy is picked up, falling back to cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('index.html'))),
    );
    return;
  }

  // Everything else: serve the cached copy, and quietly fetch a fresh one so a
  // missed version bump heals itself on the next load.
  event.respondWith(
    caches.match(request).then((hit) => {
      const refresh = fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => hit || Response.error());

      return hit || refresh;
    }),
  );
});
