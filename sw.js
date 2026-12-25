const cacheName='cwb-bites-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','index.html','main.js','stores.js','style.css','starbucks.jpg','jsQR.js','qrcode.js','manifest.webmanifest','icon180.png','icon192.png','icon512.png'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(!e.request.url.startsWith(self.registration.scope)||e.request.method!=='GET')return;
 e.respondWith((async()=>{
  try{const r=await fetch(e.request);if(r.ok){const clone=r.clone();try{await (await caches.open(cacheName)).put(e.request,clone)}catch{}}return r}
  catch{return (await caches.match(e.request))||Response.error()}
 })());
});
