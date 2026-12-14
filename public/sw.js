// App shell cache only. API calls always go to the network.
// V0.21.9: the app's own files come from the phone straight away (they used to be fetched over the network every time, so SaDina only
// opened as fast as the connection). Change C with every release: the phone then fetches the new files once and uses them from then on.
const C='sadina-0-21-9',F=['/','/app.js','/voice.js','/voices.js','/logo.js','/style.css','/manifest.json','/icon.svg','/fonts/baloo-2-latin-400-normal.woff2','/fonts/baloo-2-latin-600-normal.woff2','/fonts/baloo-2-latin-700-normal.woff2','/fonts/baloo-2-latin-800-normal.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
  const shell=r.mode==='navigate'?'/':F.includes(u.pathname)?u.pathname:null;
  if(!shell){e.respondWith(fetch(r).catch(()=>caches.match(r)));return}
  e.respondWith(caches.open(C).then(c=>c.match(shell).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&r.mode!=='navigate')c.put(shell,res.clone());return res}))))});
// V0.21.3: phone alerts for chat messages. Shows who it is from and the first line; tapping it opens that chat.
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch{d={body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||'SaDina',{body:d.body||'',tag:d.tag||'sadina',renotify:true,icon:'/icon-192.png',badge:'/icon-192.png',data:{url:d.url||'/',thread:d.thread||null}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const {url,thread}=e.notification.data||{};
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{const w=list.find(c=>new URL(c.url).origin===self.location.origin);
    if(w){if(thread)w.postMessage({type:'open-chat',thread});return w.focus()}return self.clients.openWindow(url||'/')}))});
