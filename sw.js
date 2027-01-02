const C='swimming-stats-v6',F=['./','index.html','pdf-reader.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all(['swimming-stats','swimming-stats-v2','swimming-stats-v3','swimming-stats-v4','swimming-stats-v5'].map(key=>caches.delete(key))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='SWIM_SYNC_SAFE')e.ports[0]?.postMessage('SWIM_SYNC_SAFE_V1')});
// Never intercept or cache API or other cross-origin requests, nor credentials.
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||r.headers.has('authorization')||r.cache==='no-store'||!u.href.startsWith(self.registration.scope))return;
 const p=new URL(u.href);p.search='';p.hash='';
 if(!F.some(f=>new URL(f,self.registration.scope).href===p.href))return;
 // Revalidate the app shell even when the browser has a fresh HTTP cache entry.
 const html=['./','index.html'].some(f=>new URL(f,self.registration.scope).href===p.href);
 const request=html?new Request(r.url,{cache:'reload',credentials:'same-origin'}):r;
 e.respondWith(fetch(request).then(async response=>{if(response.ok){try{const c=await caches.open(C);await c.put(html?p.href:r,response.clone())}catch{}}return response}).catch(async()=>await (await caches.open(C)).match(p.href)||Response.error()));
});
