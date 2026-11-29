// App shell cache only. API calls always go to the network.
const C='sadina-0-17-3',F=['/','/app.js','/voice.js','/voices.js','/logo.js','/style.css','/manifest.json','/icon.svg','/fonts/baloo-2-latin-400-normal.woff2','/fonts/baloo-2-latin-600-normal.woff2','/fonts/baloo-2-latin-700-normal.woff2','/fonts/baloo-2-latin-800-normal.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.pathname.startsWith('/api/'))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});
