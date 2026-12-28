const CACHE = 'kinmarket-v2';
const FICHIERS = ['./', './index.html', './manifest.json', './icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(FICHIERS.map((f) => cache.add(f).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Internet d'abord, copie enregistrée si la connexion est coupée
self.addEventListener('fetch', (event) => {
  const requete = event.request;
  if (requete.method !== 'GET' || new URL(requete.url).origin !== location.origin) return;
  event.respondWith(
    fetch(requete)
      .then((reponse) => {
        if (reponse.ok) {
          const copie = reponse.clone();
          caches.open(CACHE).then((cache) => cache.put(requete, copie));
        }
        return reponse;
      })
      .catch(() => caches.match(requete).then((r) => r ||
        (requete.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
