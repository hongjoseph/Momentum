/* Momentum caches only the application shell, never API responses or sign-in pages.
   The dashboard owns account-scoped, offline data and pending edits. */
const CACHE = "momentum-shell-v1";
const SHELL = "/";
const staticPath = p => p.startsWith("/_next/static/") || p.startsWith("/icons/") || ["/manifest.webmanifest","/favicon.svg"].includes(p);
function appHTML(response) {
  return response.ok && !response.redirected && (response.headers.get("content-type")||"").includes("text/html");
}
async function cacheShell(response) {
  if (!appHTML(response)) return;
  const html = await response.clone().text();
  if (!html.includes("Momentum") || !html.includes("Your productivity")) return;
  const cache = await caches.open(CACHE);
  await cache.put(SHELL,response.clone());
  const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(m=>new URL(m[1],self.location.origin)).filter(u=>u.origin===self.location.origin&&staticPath(u.pathname));
  await Promise.allSettled(assets.map(async u=>{
    const r=await fetch(u.href,{credentials:"same-origin"});
    if(r.ok&&!r.redirected)await cache.put(u.href,r);
  }));
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{await caches.open(CACHE);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("momentum-shell-")&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());
});
self.addEventListener("message",event=>{
  if(event.data?.type!=="WARM_SHELL") return;
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try{await cacheShell(await fetch(SHELL,{credentials:"same-origin",cache:"no-store"}))}catch{}
    const paths=Array.isArray(event.data.assets)?event.data.assets:[];
    await Promise.allSettled(paths.map(async p=>{
      const u=new URL(p,self.location.origin);
      if(u.origin!==self.location.origin||!staticPath(u.pathname))return;
      const r=await fetch(u.href,{credentials:"same-origin"});
      if(r.ok&&!r.redirected)await cache.put(u.href,r);
    }));
  })());
});
self.addEventListener("fetch",event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=="GET"||u.origin!==self.location.origin)return;
  if(req.mode==="navigate"&&u.pathname==="/"&&!u.search){
    event.respondWith((async()=>{
      try{const r=await fetch(req);if(appHTML(r))event.waitUntil(cacheShell(r.clone()).catch(()=>{}));return r}
      catch{return (await caches.match(SHELL))||new Response("Open Momentum online once to enable offline access.",{status:503,headers:{"Content-Type":"text/plain"}})}
    })());return;
  }
  if(!staticPath(u.pathname))return;
  event.respondWith((async()=>{
    const cached=await caches.match(req);
    if(cached)return cached;
    const r=await fetch(req);
    if(r.ok&&!r.redirected){const c=await caches.open(CACHE);event.waitUntil(c.put(req,r.clone()).catch(()=>{}))}
    return r;
  })());
});
