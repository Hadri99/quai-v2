// Ouvre l'app sans réseau ; prend la dernière version dès que le réseau répond
const C='photo-v44',F=['./','index.html','commun.js','heures.js','photo.js','releve.html','jsQR.js','commun.css','exploitation.html','qrcode.js','manifest.webmanifest','icone.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
 e.respondWith((async()=>{const c=await caches.open(C),garde=await c.match(q);
  const net=fetch(q,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(q,r.clone());return r});
  if(!garde)return net;net.catch(()=>{});
  return Promise.race([net.then(r=>r.ok?r:garde).catch(()=>garde),new Promise(r=>setTimeout(()=>r(garde),2500))])})())});
