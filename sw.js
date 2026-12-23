const cacheName='won-'+ '@@HASH@@', files=/*URLS*/;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('won-')&&key!==cacheName) await caches.delete(key);
  await clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==location.origin||event.request.method!=='GET'||!files.includes(url.pathname))return;
  event.respondWith((async()=>{
    try{return await fetch(event.request)}
    catch(error){return (await (await caches.open(cacheName)).match(url.pathname))||Response.error()}
  })());
});
