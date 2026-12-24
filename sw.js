// Caches every game file on first visit so the installed app opens instantly and works offline.
const CACHE = 'jinji-v28';
const FILES = ['./', './index.html', './game.js', './manifest.json', './icon-192.png', './icon-512.png',
  './assets/seoul.json', './assets/ruin_kit.glb', './assets/f16.glb', './assets/soldier_xlo.glb', './assets/soldier.glb', './assets/soldier_lo.glb', './assets/soldier_vlo.glb', './assets/m4.glb', './assets/ak.glb', './assets/abrams.glb', './assets/v07.glb', './assets/t90.glb', './assets/ar15.glb', './assets/m249.glb', './assets/amr.glb', './assets/magnum.glb', './assets/rpg.glb', './assets/grenade.glb', './assets/slingshot.glb', './assets/nk_emblem.png', './assets/t90_lo.glb', './assets/abrams_lo.glb', './assets/m4_lo.glb', './assets/ak_lo.glb', './assets/ar15_lo.glb', './assets/c17.glb', './assets/parachute.glb', './assets/nvg.glb'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); });
