const C='swimming-stats-v2',F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.delete('swimming-stats').then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='SWIM_SYNC_SAFE')e.ports[0]?.postMessage('SWIM_SYNC_SAFE_V1')});
// Never intercept or cache API or other cross-origin requests, nor credentials.
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||r.headers.has('authorization')||r.cache==='no-store'||!u.href.startsWith(self.registration.scope))return;
 const p=new URL(u.href);p.search='';p.hash='';
 if(!F.some(f=>new URL(f,self.registration.scope).href===p.href))return;
 e.respondWith(fetch(r).then(async response=>{if(response.ok){try{const c=await caches.open(C);await c.put(r,response.clone())}catch{}}return response}).catch(async()=>await caches.match(r)||await caches.match(p.href)||Response.error()));
});
