// Caches every game file on first visit so the installed app opens instantly and works offline.
const CACHE = 'jinji-v5';
const FILES = ['./', './index.html', './game.js', './manifest.json', './icon-192.png', './icon-512.png',
  './assets/soldier.glb', './assets/soldier_lo.glb', './assets/soldier_vlo.glb', './assets/m4.glb', './assets/ak.glb', './assets/abrams.glb', './assets/v07.glb', './assets/t90.glb', './assets/ar15.glb', './assets/m249.glb', './assets/amr.glb', './assets/magnum.glb', './assets/rpg.glb', './assets/grenade.glb', './assets/nk_emblem.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); });
