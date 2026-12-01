// Service worker du gestionnaire de projets : garde l'interface disponible hors ligne.
// Les appels à l'API ne sont jamais mis en cache (données personnelles, toujours fraîches).
// Seuls les anciens caches de CE template sont supprimés : d'autres templates partagent le domaine.
const VERSION = 'projets-20261201e';
const COQUILLE = ['./', 'app.css?v=20261201e', 'donnees.js?v=20261201e', 'regles.js?v=20261201e', 'modeles.js?v=20261201e', 'app.js?v=20261201e', '/templates/gantt/regles.js?v=20261115t', '/templates/organigramme/regles.js?v=20261201f', '/assets/pdf-svg.js?v=20261201a', 'icone.svg', 'icone-180.png', 'manifest.webmanifest', '/assets/fonts/outfit.css?v=20261113f', '/assets/essai.js?v=20261119a', '/assets/mes-templates.js?v=20261123b'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== VERSION && k.slice(0, k.lastIndexOf('-')) === VERSION.slice(0, VERSION.lastIndexOf('-'))).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  // Réseau d'abord (versions à jour), cache en secours hors ligne.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && url.origin === location.origin) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match('./'))));
});
