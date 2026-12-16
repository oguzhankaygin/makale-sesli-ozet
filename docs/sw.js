const surum='makale-sesli-ozet-v1'
const dosyalar=['./','./index.html','./stil.css','./app.js','./manifest.webmanifest','./ikon.svg',
  './lib/temizle.js','./lib/bolumler.js','./lib/analiz.js','./lib/cumle.js',
  './lib/claude.js','./lib/markdown.js','./lib/ornek.js']
const ikonlar=['./192.png','./512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(surum)
  await cache.addAll(dosyalar)
  await Promise.allSettled(ikonlar.map(s=>cache.add(s)))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for (const k of await caches.keys())
    if (k.startsWith('makale-sesli-ozet-v') && k!==surum) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if (e.request.method==='GET' && e.request.url.startsWith(self.registration.scope))
    e.respondWith(caches.open(surum).then(async c=>await c.match(e.request)||fetch(e.request)))
})
