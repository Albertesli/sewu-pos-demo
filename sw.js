// Build injects a unique version so an old shell is not mixed with new assets.
const CACHE='sewu-shell-1798174485215';
// The app may be served from the site root or from a folder such as /sewu-pos/.
const BASE=new URL('./',self.location).href;
// On a weak signal, open the stored shell instead of leaving the cashier on a blank page.
const NAVIGATION_TIMEOUT=3000;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const response=await fetch(BASE,{cache:'reload'});
    if(!response.ok)throw new Error('Shell unavailable');
    const html=await response.clone().text();
    const assets=[...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m=>new URL(m[1],BASE).href).filter(url=>url.startsWith(`${BASE}assets/`));
    await cache.put(BASE,response);
    await cache.addAll([...new Set([...assets,...['manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'].map(file=>BASE+file)])]);
    // A new worker waits for existing tabs to close; it never forcibly reloads a sale.
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('sewu-shell-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(request.mode==='navigate'){
      // Reach the Cloud access gate and current build when online. Never cache
      // a sign-in/error document over the offline application shell.
      try{
        const network=fetch(request);
        network.catch(()=>{});
        const shell=await cache.match(BASE);
        let timer;
        const response=await (shell?Promise.race([network,new Promise(resolve=>{timer=setTimeout(()=>resolve(shell),NAVIGATION_TIMEOUT);})]):network);
        clearTimeout(timer);
        return response.status<500?response:shell||response;
      }catch{return (await cache.match(BASE))||Response.error();}
    }
    const stored=await cache.match(request);if(stored)return stored;
    return fetch(request);
  })());
});
