/* The Cabin Club service worker.
   Keeps one complete, matching copy of the app on the phone, so it opens instantly and with no signal,
   and old and new files never get mixed. A new version downloads quietly in the background and the
   page offers a one-tap refresh. Live data (Supabase) is never cached here.
   Don't edit VERSION or SHELL by hand: run  python3 scripts/bump.py  after any change. */
const VERSION='cabin-v20';
const SHELL=["./", "index.html", "manifest.webmanifest", "css/cabin.css?v=20", "css/fonts.css?v=20", "css/polish.css?v=20", "js/admin.js?v=20", "js/backend.js?v=20", "js/chat.js?v=20", "js/config.js?v=20", "js/core.js?v=20", "js/crew.js?v=20", "js/data.js?v=20", "js/extras.js?v=20", "js/fun.js?v=20", "js/main.js?v=20", "js/money.js?v=20", "js/plan.js?v=20", "js/push.js?v=20", "js/qol.js?v=20", "js/ux.js?v=20", "js/v3.js?v=20", "js/vendor/supabase-2.120.0.js", "fonts/lilita-one-latin-400-normal.woff2", "fonts/nunito-latin-400-normal.woff2", "fonts/nunito-latin-600-normal.woff2", "fonts/nunito-latin-700-normal.woff2", "fonts/nunito-latin-800-normal.woff2", "fonts/nunito-latin-900-normal.woff2", "fonts/patrick-hand-latin-400-normal.woff2", "data/starters.json", "img/backpack.png", "img/bagel.png", "img/ballot.png", "img/basket.png", "img/bear.png", "img/beaver.png", "img/cabin.png", "img/camera.png", "img/car.png", "img/cat.png", "img/controller.png", "img/cooking.png", "img/deer.png", "img/dice.png", "img/duck.png", "img/dumpling.png", "img/envelope.png", "img/fire.png", "img/fox.png", "img/frog.png", "img/goose.png", "img/hamster.png", "img/hedgehog.png", "img/hotpot.png", "img/house.png", "img/luggage.png", "img/map.png", "img/marsh.png", "img/moose.png", "img/mountain.png", "img/mouse.png", "img/mug.png", "img/otter.png", "img/owl.png", "img/pancakes.png", "img/panda.png", "img/party.png", "img/penguin.png", "img/pine.png", "img/pizza.png", "img/pushpin.png", "img/rabbit.png", "img/raccoon.png", "img/radio.png", "img/ramen.png", "img/receipt.png", "img/redpanda.png", "img/sandwich.png", "img/seal.png", "img/sheep.png", "img/signpost.png", "img/snowflake.png", "img/squirrel.png", "img/star.png", "img/stoat.png", "img/trophy.png", "img/vinyl.png", "img/wolf.png", "icons/badge-72.png", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
const KEEP=['cabin-fonts','cabin-cdn'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return c.put(u,r);})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION&&KEEP.indexOf(k)<0).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting();});
function fromNet(req,cacheName){return fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque')){const cl=r.clone();caches.open(cacheName).then(c=>c.put(req,cl));}return r;});}
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  if(/supabase\.co$/.test(u.hostname))return;
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open('cabin-fonts').then(c=>c.match(req).then(hit=>{const net=fromNet(req,'cabin-fonts').catch(()=>hit);return hit||net;})));return;
  }
  if(u.origin!==location.origin){
    if(/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u.hostname))e.respondWith(fromNet(req,'cabin-cdn').catch(()=>caches.match(req)));
    return;
  }
  if(req.mode==='navigate'&&(/\/$/.test(u.pathname)||/\/index\.html$/.test(u.pathname))){
    e.respondWith(caches.open(VERSION).then(c=>c.match('index.html')).then(hit=>hit||fetch(req)).catch(()=>caches.match('index.html')));return;
  }
  e.respondWith(caches.open(VERSION).then(c=>c.match(req).then(hit=>hit||c.match(req,{ignoreSearch:true}).then(h2=>{
    // a file this version didn't list (rare): get it from the network, keep a copy
    if(h2&&!/\.(js|css)$/.test(u.pathname))return h2;
    return fetch(req).then(r=>{if(r.ok&&!/\/js\/|\/css\//.test(u.pathname))c.put(req,r.clone());return r;}).catch(()=>h2||Response.error());
  }))));
});

/* ---- phone notifications ---- */
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{};}catch(_){d={title:'The Cabin Club',body:e.data?e.data.text():''};}
  const title=d.title||'The Cabin Club';
  e.waitUntil(self.registration.showNotification(title,{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/badge-72.png',tag:d.tag||undefined,renotify:!!d.tag,data:{url:d.url||'./'},lang:'en'}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if(c.url.indexOf(self.registration.scope)===0&&'focus' in c){c.postMessage({type:'open',url});return c.focus();}}
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('pushsubscriptionchange',e=>{
  // the phone replaced its notification address: the app re-saves it the next time it opens
});
