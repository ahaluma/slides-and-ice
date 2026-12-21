// Offline support and reliable updates.
// - On install every file of the build is put into the cache, so the game works offline after
//   the first visit. The build writes the list into FILES (vite.config.js); as the list changes
//   with every build, so does this file, and the browser installs the new worker.
// - Page, manifest and other unversioned files: always ask the server first, bypassing the
//   browser's HTTP cache (GitHub Pages lets browsers keep files for 10 minutes), and fall back
//   to the cache when offline.
// - Files under assets/ have a content hash in their name and never change: cache first.
// - The files of older builds are removed when a page asks for it ('tidy', see main.js): it does
//   so only outside a game, so a round that still runs on an older build keeps its files.
// - On activate the caches of older workers are removed: only the game's own (`slides-and-ice-`,
//   or `piko-` from before the new name), as another site on the same origin (GitHub Pages) may
//   keep caches too.
const CACHE = 'slides-and-ice-v5';
const OURS = /^(slides-and-ice|piko)-/;
const FILES = [];
// A file is found by its address alone: a server's Vary header (the Origin of a script request,
// say) must not hide a file that is in the cache.
const ANY = { ignoreVary: true };

const fresh = (url) => fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
const isHashed = (url) => new URL(url).pathname.includes('/assets/');

/** Every file of the build that is not in the cache yet (a hashed file that is there is still good). */
async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    FILES.map(async (file) => {
      const url = new URL(file, self.location).href;
      if (isHashed(url) && (await cache.match(url, ANY))) return;
      const res = await fresh(url);
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      await cache.put(url, res);
    }),
  );
}

/** Removes the hashed files that the build of this worker no longer has. */
async function tidy() {
  if (!FILES.length) return;
  const keep = new Set(FILES.map((file) => new URL(file, self.location).href));
  const cache = await caches.open(CACHE);
  for (const req of await cache.keys()) if (isHashed(req.url) && !keep.has(req.url)) await cache.delete(req);
}

self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE && OURS.test(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (e) => {
  if (e.data === 'tidy') e.waitUntil(tidy());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const hashed = isHashed(req.url);
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      if (hashed) {
        const hit = await cache.match(req, ANY);
        if (hit) return hit;
      }
      try {
        const res = await fresh(req.url);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        const hit = await cache.match(req, { ...ANY, ignoreSearch: req.mode === 'navigate' });
        if (hit) return hit;
        throw new Error('offline and not cached');
      }
    }),
  );
});
