/* The Cabin Club service worker: keeps the app shell on the phone so it still opens with a weak or no signal.
   Live data (Supabase) is never cached here. Bump VERSION when you change files. */
const VERSION='cabin-v11';
const SHELL=["./", "index.html", "manifest.webmanifest", "css/cabin.css", "data/starters.json", "js/admin.js", "js/backend.js", "js/chat.js", "js/core.js", "js/crew.js", "js/data.js", "js/fun.js", "js/main.js", "js/money.js", "js/plan.js", "js/ux.js", "js/v3.js", "img/backpack.png", "img/bagel.png", "img/ballot.png", "img/basket.png", "img/bear.png", "img/beaver.png", "img/cabin.png", "img/camera.png", "img/car.png", "img/cat.png", "img/controller.png", "img/cooking.png", "img/deer.png", "img/dice.png", "img/duck.png", "img/dumpling.png", "img/envelope.png", "img/fire.png", "img/fox.png", "img/frog.png", "img/goose.png", "img/hamster.png", "img/hedgehog.png", "img/hotpot.png", "img/house.png", "img/luggage.png", "img/map.png", "img/marsh.png", "img/moose.png", "img/mountain.png", "img/mouse.png", "img/mug.png", "img/otter.png", "img/owl.png", "img/pancakes.png", "img/panda.png", "img/party.png", "img/penguin.png", "img/pine.png", "img/pizza.png", "img/pushpin.png", "img/rabbit.png", "img/raccoon.png", "img/radio.png", "img/ramen.png", "img/receipt.png", "img/redpanda.png", "img/sandwich.png", "img/seal.png", "img/sheep.png", "img/signpost.png", "img/snowflake.png", "img/squirrel.png", "img/star.png", "img/stoat.png", "img/trophy.png", "img/vinyl.png", "img/wolf.png", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  // network first (so updates show straight away), cached copy when offline or slow
  e.respondWith(caches.open(VERSION).then(c=>{
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r;});
    const timeout=new Promise(res=>setTimeout(()=>res(null),4000));
    return Promise.race([net.catch(()=>null),timeout]).then(r=>r||c.match(e.request,{ignoreSearch:true})).then(r=>r||net);
  }));
});
