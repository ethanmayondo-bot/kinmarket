const CACHE = 'kinmarket-v13';

const PHOTOS = 'kinmarket-photos';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PHOTOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Réseau d'abord, cache si la connexion tombe. Les données Supabase ne sont pas mises en cache ici. */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  /* Les photos publiques déjà vues sont gardées sur le téléphone (150 maximum) */
  if (request.method === 'GET' && request.destination === 'image' && request.url.includes('.supabase.co/storage/v1/object/public/photos/')) {
    event.respondWith(caches.open(PHOTOS).then((cache) => cache.match(request.url).then((hit) => hit ||
      fetch(request.url, { mode: 'cors', credentials: 'omit' }).then((response) => {
        if (response.ok) {
          cache.put(request.url, response.clone())
            .then(() => cache.keys())
            .then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - 150)).map((k) => cache.delete(k))));
        }
        return response;
      }).catch(() => fetch(request)))));
    return;
  }
  if (request.method !== 'GET' || request.url.includes('.supabase.co/')) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || Response.error()))
  );
});

/* Notifications reçues même application fermée */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch (e) { /* message sans contenu */ }
  event.waitUntil(self.registration.showNotification(data.title || 'KinMarket', {
    body: data.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: data.url || './' }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    const open = list.find((c) => c.url.startsWith(self.registration.scope));
    return open ? open.navigate(url).then((c) => c && c.focus()) : self.clients.openWindow(url);
  }));
});
