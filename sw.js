// Offline cache. Bump VERSION whenever content changes so devices pick up the update.
const VERSION="ceswe-v1.6.0";
const FILES=["./","index.html","app.js","data/content.js","data/items.js","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","img/bk3-1.png","img/bk3-2.png","img/bk3-3.png","img/bk3-4.png","img/bk3-5.png","img/bk3-6.png","img/bk3-7.png","img/bk3-8.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Network first (so updates arrive when online), cache fallback (so it works offline).
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();if(r.ok&&new URL(e.request.url).origin===location.origin)caches.open(VERSION).then(c=>c.put(e.request,cp));return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("index.html"))));
});
