const surum='makale-sesli-ozet-v4'
const dosyalar=['./','./index.html','./stil.css','./app.js','./manifest.webmanifest','./ikon.svg',
  './lib/makale-dosya.js','./lib/temizle.js','./lib/bolumler.js','./lib/analiz.js','./lib/cumle.js',
  './lib/sorular.js','./sinav.js','./lib/claude.js','./lib/markdown.js','./lib/ornek.js']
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
    e.respondWith(caches.open(surum).then(async c=>{
      const kayit=await c.match(e.request)
      if (kayit) return kayit
      const yanit=await fetch(e.request)
      const yol=e.request.url.slice(self.registration.scope.length)
      if (['lib/vendor/pdf.min.mjs','lib/vendor/pdf.worker.min.mjs'].includes(yol)
          && yanit.ok && !/text\/html/i.test(yanit.headers.get('content-type')))
        await c.put(e.request,yanit.clone()).catch(()=>{})
      return yanit
    }))
})
