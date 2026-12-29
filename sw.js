const RELEASE='2.2.0';
const CACHE='locus-shell-v'+RELEASE;
const SHELL=['./','./index.html','./styles.css?v=2.2.0','./manifest.webmanifest?v=2.2.0','./js/app.js?v=2.2.0','./js/views.js?v=2.2.0','./js/forms.js?v=2.2.0','./js/data.js?v=2.2.0','./js/icons.js?v=2.2.0','./js/bibimport.js?v=2.2.0','./js/demo.js?v=2.2.0','./js/vault.js?v=2.2.0','./js/privacy.js?v=2.2.0','./assets/fonts/CormorantGaramond_400Regular.ttf','./assets/fonts/CormorantGaramond_700Bold.ttf','./assets/fonts/Lora_400Regular.ttf','./assets/fonts/Lora_700Bold.ttf','./assets/fonts/Lora_400Regular_Italic.ttf','./assets/icons/icon-192.png','./assets/icons/icon-512.png','./assets/icons/maskable-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('locus-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
// Incoming public share payloads live only in service-worker memory and expire quickly.
const shares=new Map();
function purgeShares(){for(const [key,v] of shares)if(Date.now()-v.created>120000)shares.delete(key)}
function stashShare(payload){
 purgeShares();while(shares.size>=8)shares.delete(shares.keys().next().value);
 const token=crypto.randomUUID();shares.set(token,{payload,created:Date.now()});
 setTimeout(()=>shares.delete(token),120000);return token;
}
self.addEventListener('message',event=>{
 if(event.data?.type==='activate-update'){event.waitUntil(self.skipWaiting());return}
 if(event.data?.type!=='take-share'||!event.ports?.[0])return;
 purgeShares();const token=event.data.token,payload=shares.get(token)?.payload||null;
 shares.delete(token);event.ports[0].postMessage(payload);
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(req.method==='POST'&&url.pathname===new URL('share',scope).pathname){
  event.respondWith((async()=>{
   try{
    const p=await req.formData(),payload={title:String(p.get('title')||'').slice(0,500),text:String(p.get('text')||'').slice(0,10000),url:String(p.get('url')||'').slice(0,4000)};
    // Prefer an already open, exclusive-session owner. Acknowledge before redirecting.
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows.filter(c=>c.id!==event.clientId&&c.url.startsWith(scope.href))){
     const accepted=await new Promise(resolve=>{const channel=new MessageChannel(),timeout=setTimeout(()=>{channel.port1.close();resolve(false)},450);channel.port1.onmessage=ev=>{clearTimeout(timeout);channel.port1.close();resolve(Boolean(ev.data?.accepted))};try{client.postMessage({type:'locus-share-offer',payload},[channel.port2])}catch{clearTimeout(timeout);resolve(false)}});
     if(accepted){try{await client.focus()}catch{}return Response.redirect(new URL('index.html?shared-existing=1',scope).href,303)}
    }
    const token=stashShare(payload);return Response.redirect(new URL('index.html?shared='+encodeURIComponent(token),scope).href,303);
   }catch{return Response.redirect(new URL('index.html?shared=1',scope).href,303)}
  })());return;
 }
 if(req.method!=='GET')return;
 if(req.mode==='navigate'){
  event.respondWith((async()=>{try{const response=await fetch(req);if(response.ok){const html=await response.clone().text();if(html.includes('app.js?v='+RELEASE))return response;}}catch{}return (await caches.match(new URL('index.html',scope).href))||Response.error()})());return;
 }
 event.respondWith((async()=>{const cached=await caches.match(req);if(cached)return cached;return fetch(req)})());
});
