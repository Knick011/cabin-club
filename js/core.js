/* ===== Core: state, data layer, rendering, helpers ===== */
var S = {db:null,user:null,uid:null,isOwner:false,readOnly:false,assets:null,room:null,
  me:null,prof:{},claim:{},online:new Set(),open:new Set(),d:{},loaded:{},cfg:{},ui:{},started:false};
var R = {}, DEPS = {}, ACT = {}, FORMS = {}, CHG = {};
if(!window.blobSrc)window.blobSrc=function(id){return '/_blob/'+encodeURIComponent(id);};
if(!window.blobFetch)window.blobFetch=function(id){return fetch('/_blob/'+encodeURIComponent(id)).then(function(r){return r.blob();});};
var $ = function(s,r){return (r||document).querySelector(s);};
var $$ = function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function safeUrl(u){u=String(u||'').trim();return /^https:\/\/[^\s"'<>]+$/i.test(u)?u:'';}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function list(key){return S.d[key]||[];}
function cfg(id){return S.cfg[id]||{};}
function nm(k){return (CREW_BY[k]||{}).name||'Someone';}
function money(n){return '$'+(Math.round((+n||0)*100)/100).toFixed(2);}
function num(v){var n=parseFloat(String(v||'').replace(/[^0-9.\-]/g,''));return isFinite(n)?n:0;}
function ago(ts){if(!ts)return '';var s=(Date.now()-ts)/1000;if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';return new Date(ts).toLocaleDateString('en-CA',{month:'short',day:'numeric'});}
function rot(id,max){var h=0;String(id).split('').forEach(function(c){h=(h*31+c.charCodeAt(0))|0;});return ((Math.abs(h)%(max*20))/10-max).toFixed(1)+'deg';}
function opts(arr,sel,blank){return (blank!=null?'<option value="">'+esc(blank)+'</option>':'')+arr.map(function(o){var v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(l)+'</option>';}).join('');}
function crewOpts(sel,blank){return opts(CREW.map(function(c){return [c.k,c.name];}),sel,blank);}

/* ---- render scheduling ---- */
function on(keys,name){keys.forEach(function(k){(DEPS[k]=DEPS[k]||[]).push(name);});}
var dirty=new Set(),rafId=0;
function mark(n){dirty.add(n);if(!rafId)rafId=requestAnimationFrame(flush);}
function flush(){rafId=0;var l=Array.from(dirty);dirty.clear();l.forEach(function(n){try{R[n]();}catch(e){console.error('render '+n,e);}});}
function changed(key){(DEPS[key]||[]).forEach(mark);}
function renderAll(){Object.keys(R).forEach(mark);}
/* paint without clobbering an input someone is typing in */
function paint(el,html){
  if(typeof el==='string')el=document.getElementById(el);if(!el)return;
  var a=document.activeElement;
  if(a&&el.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){
    el._pending=html;
    if(!el._fo){el._fo=true;el.addEventListener('focusout',function(){setTimeout(function(){if(el._pending!=null&&!el.contains(document.activeElement)){var h=el._pending;el._pending=null;el.innerHTML=h;}},60);});}
    return;
  }
  el._pending=null;
  if(el._html===html&&el.firstChild===el._first&&el.childNodes.length===el._count)return; // nothing changed: leave it alone (no flicker, keeps scroll and animations)
  var old=el._ids;el._html=html;el.innerHTML=html;el._first=el.firstChild;el._count=el.childNodes.length;
  // things that just appeared ease in; first paint and big reloads don't animate
  var ids=new Set(),fresh=[];
  Array.prototype.forEach.call(el.querySelectorAll('[data-id]'),function(n){var id=n.getAttribute('data-id');if(old&&!old.has(id)&&!ids.has(id)&&!/BUTTON|INPUT|SELECT|OPTION|TEXTAREA|A/.test(n.tagName))fresh.push(n);ids.add(id);});
  el._ids=ids;
  if(fresh.length&&fresh.length<=6&&!reduced())fresh.forEach(function(n){n.classList.add('pop-in');});
}

/* ---- data layer ---- */
var SUBS={crew:{},seats:{},cars:{},posts:{order:['ts','desc'],limit:400},gro:{coll:'groceries'},itin:{},potluck:{},meals:{},
  resto:{coll:'restaurants'},songs:{},games:{},gear:{},points:{},awards:{},packing:{},gpack:{},expenses:{},settles:{},
  photos:{},guest:{},feed:{order:['ts','desc'],limit:30},config:{}};
if(window.CABIN_STANDALONE)SUBS.moves={};
var loadTimer=null;
function subscribe(key){
  var o=SUBS[key],q=S.db.collection(o.coll||key);
  if(o.order)q=q.orderBy(o.order[0],o.order[1]);if(o.limit)q=q.limit(o.limit);
  q.onSnapshot(function(snap){
    var prev=S.d[key];
    S.d[key]=snap.docs.map(function(d){return Object.assign({id:d.id},d.data());});
    if(!snap.metadata.fromCache)S.loaded[key]=true;
    if(key==='crew')rebuildCrew();
    if((key==='crew'||key==='moves')&&!S.me&&$('#modal .entrance'))openEntrance();
    if(key==='config'){S.cfg={};S.d.config.forEach(function(c){S.cfg[c.id]=c;});}
    if(key==='feed'&&prev)feedArrivals(prev,S.d.feed);
    if(Object.keys(SUBS).every(function(k){return S.loaded[k];})){clearTimeout(loadTimer);status('');}
    changed(key);
  },function(e){console.warn('db '+key,e);if(e&&e.code==='revoked')status('The cabin lost its connection. Reload the page to reconnect.');});
}
var chains={};
function serial(path,fn){var p=(chains[path]||Promise.resolve()).then(fn,fn);chains[path]=p.catch(function(){});return p;}
function wErr(e){
  console.warn(e);
  if(e&&e.code==='invalid_argument'&&!S.readOnly){toast('That change could not be saved. You may only have view access.');}
  else if(e&&e.code==='quota_exceeded')toast('The cabin storage is full. Delete a few old things first.');
  else if(e&&e.code==='resource_exhausted')toast('Whoa, slow down a little, critter!');
  else toast('Could not save that. Check your connection and try again.');
  throw e;
}
function ready2write(){if(!S.db){toast('Open this page signed in to claude.ai to make changes.');return false;}if(S.readOnly){toast('You have view-only access to the cabin.');return false;}return true;}
function stamp(o){o=o||{};o.by=S.me||null;o.ts=Date.now();return o;}
function setDoc(path,data){if(!ready2write())return Promise.reject();return serial(path,function(){return S.db.doc(path).set(data);}).catch(wErr);}
function updDoc(path,data){if(!ready2write())return Promise.reject();return serial(path,function(){return S.db.doc(path).update(data);}).catch(wErr);}
function mergeDoc(path,data){if(!ready2write())return Promise.reject();return serial(path,function(){return S.db.doc(path).update(data).catch(function(e){if(e&&e.code==='invalid_argument')return S.db.doc(path).set(data);throw e;});}).catch(wErr);}
function addDoc(coll,data){if(!ready2write())return Promise.reject();var ref=S.db.collection(coll).doc();var d=Object.assign(stamp({}),data);return serial(ref.path,function(){return ref.set(d);}).then(function(){return ref.id;}).catch(wErr);}
function delDoc(coll,id,label,opt){
  if(!ready2write())return Promise.resolve();
  var item=list(opt&&opt.key||coll).find(function(x){return x.id===id;});
  var go=function(){
    var copy=item?Object.assign({},item):null;if(copy)delete copy.id;
    return serial(coll+'/'+id,function(){return S.db.doc(coll+'/'+id).delete();}).then(function(){
      if(copy)toast((label||'Item')+' removed.',function(){setDoc(coll+'/'+id,copy);});
    }).catch(wErr);
  };
  if(opt&&opt.confirm)return ask('Remove '+(label||'this')+'?',opt.confirm).then(function(y){if(y)return go();});
  return go();
}
function feed(text){if(!S.db||S.readOnly)return;addDoc('feed',{text:text,k:S.me||null}).catch(function(){});}
function rebuildCrew(){
  S.prof={};S.claim={};var best={};
  list('crew').forEach(function(c){
    if(!CREW_BY[c.char])return;
    if(best[c.char]&&(best[c.char].since||0)<=(c.since||0))return;
    best[c.char]=c;
  });
  Object.keys(best).forEach(function(k){S.prof[k]=best[k];S.claim[best[k].id]=k;});
  var prevMe=S.me,mine=S.uid?(S.claim[S.uid]||null):null;
  if(window.CABIN_STANDALONE){
    if(mine==='nihith'&&!S.isOwner)mine=null;
    if(!mine&&S.isOwner)mine='nihith';
    if(S.isOwner&&best.nihith&&best.nihith.id!=='owner'&&!S.ui.migrating)moveNihithToOwner(best.nihith);
  }
  S.me=mine;
  if(S.me!==prevMe){renderAll();setPresence();if(!prevMe&&S.me&&$('#modal .entrance')){closeModal();toast('You\u2019re in, '+nm(S.me)+'!');}}
  if(S.loaded.crew&&S.uid&&!S.readOnly&&!S.ui.entranceShown){
    if(!S.me){S.ui.entranceShown=true;setTimeout(openEntrance,150);}
    else if(!lsGet('cc-device-ok',false)&&!window.CABIN_STANDALONE){S.ui.entranceShown=true;setTimeout(confirmDevice,150);}
  }
  changed('me');
}
function canEditChar(k){return !S.readOnly&&(S.me===k||S.isOwner);}

/* ---- profiles & avatars ---- */
function prof(k){
  var b=CREW_BY[k]||{k:k,name:'?',animal:'mouse',nick:'',scarf:'#B67555'},p=S.prof[k]||{};
  return {k:k,name:b.name,animal:ANIMALS[p.animal]?p.animal:b.animal,nick:p.nick||b.nick,scarf:p.scarf||b.scarf,hat:HATS[p.hat]?p.hat:'none',acc:ACCS[p.acc]?p.acc:'none',status:p.status||'',snack:p.snack||'',bio:p.bio||'',claimed:!!S.prof[k]};
}
function hatSvg(p){
  var c=esc(p.scarf),h=p.hat;if(h==='none')return '';
  var inner={
    beanie:'<path d="M8 34Q8 6 30 6T52 34Z" fill="'+c+'"/><path d="M8 34Q8 6 30 6" stroke="#fff5" stroke-width="3" fill="none"/><rect x="4" y="29" width="52" height="10" rx="5" fill="'+c+'" stroke="#0003" stroke-width="2"/>',
    bobble:'<path d="M8 34Q8 8 30 8T52 34Z" fill="'+c+'"/><rect x="4" y="29" width="52" height="10" rx="5" fill="#FBF7EE" stroke="#0003" stroke-width="2"/><circle cx="30" cy="7" r="7" fill="#FBF7EE" stroke="#0002" stroke-width="2"/>',
    earmuffs:'<path d="M4 34Q30-8 56 34" stroke="#654735" stroke-width="4" fill="none"/><circle cx="5" cy="34" r="8" fill="'+c+'" stroke="#0003" stroke-width="2"/><circle cx="55" cy="34" r="8" fill="'+c+'" stroke="#0003" stroke-width="2"/>',
    party:'<path d="M18 40L30 2 42 40Z" fill="'+c+'" stroke="#0003" stroke-width="2"/><circle cx="30" cy="3" r="4.5" fill="#E7C88E"/><circle cx="27" cy="22" r="2.4" fill="#fff"/><circle cx="34" cy="32" r="2.4" fill="#fff"/>',
    crown:'<path d="M8 38V14l11 12L30 6l11 20 11-12v24Z" fill="#f3c74f" stroke="#a6801e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="30" cy="28" r="3.5" fill="#c0392b"/>',
    flower:'<g transform="translate(46 22)"><circle r="6" cx="0" cy="-8" fill="'+c+'"/><circle r="6" cx="8" cy="0" fill="'+c+'"/><circle r="6" cx="0" cy="8" fill="'+c+'"/><circle r="6" cx="-8" cy="0" fill="'+c+'"/><circle r="5" fill="#E7C88E"/></g>'
  }[h]||'';
  return '<svg class="hat" viewBox="0 0 60 44" aria-hidden="true">'+inner+'</svg>';
}
function scarfSvg(p){var c=esc(p.scarf);return '<svg class="scarf" viewBox="0 0 100 100" aria-hidden="true"><path d="M23 70Q50 84 77 70L79 80Q50 95 21 80Z" fill="'+c+'" stroke="#00000038" stroke-width="1"/><path d="M27 75Q50 86 73 75" stroke="#ffffff70" stroke-width="1.6" fill="none" stroke-dasharray="1.8 2.6"/><path d="M62 81l-4 16h9l2-16z" fill="'+c+'" stroke="#00000038" stroke-width="1"/><path d="M59 89h8.6M58 93h8.8" stroke="#ffffff70" stroke-width="1.4"/><path d="M58.5 97v2.5M61 97v2.5M63.5 97v2.5M66 97v2.5" stroke="'+c+'" stroke-width="1.2" stroke-linecap="round"/><circle cx="65" cy="81" r="4.6" fill="'+c+'" stroke="#00000038" stroke-width="1"/></svg>';}
function bodySvg(p){var f=FUR[p.animal]||'#B8B6C4',b=BELLY[p.animal];return '<svg class="body" viewBox="0 0 100 100" aria-hidden="true"><path d="M17 100C17 80 31 70 50 70S83 80 83 100Z" fill="'+f+'"/>'+(b?'<path d="M37 100C37 86 43 78 50 78S63 86 63 100Z" fill="'+b+'" opacity=".9"/>':'')+'<path d="M17 100C17 80 31 70 50 70S83 80 83 100" fill="none" stroke="#00000022" stroke-width="1.2"/>'+'</svg>';}
function av(k,cls){
  if(!CREW_BY[k])return '<span class="av guest '+(cls||'')+'" title="Pick your critter"><span class="paw" aria-hidden="true">\ud83d\udc3e</span></span>';
  var p=prof(k);
  return '<span class="av an-'+p.animal+' '+(cls||'')+'" data-ch="'+k+'" title="'+esc(p.name)+'"><span class="bust">'+bodySvg(p)+'<img class="head" src="img/'+p.animal+'.png" alt="'+esc(p.name)+' the '+esc(ANIMALS[p.animal])+'" draggable="false">'+scarfSvg(p)+hatSvg(p)+'</span>'+(p.acc!=='none'?'<img class="acc" src="img/'+p.acc+'.png" alt="">':'')+(S.online.has(k)?'<i class="on" title="Online now"></i>':'')+'</span>';
}
function who(k){return k&&CREW_BY[k]?av(k)+' '+esc(nm(k)):'<span class="fine">nobody yet</span>';}

/* ---- toast, modal, confirm ---- */
function toast(msg,undo){
  var t=document.createElement('div');t.className='toast';t.textContent=msg;
  if(undo){var b=document.createElement('button');b.textContent='Undo';b.onclick=function(){undo();t.remove();};t.appendChild(b);}
  var box=$('#toasts');if(box.children.length>=3)box.firstChild.remove();
  box.appendChild(t);setTimeout(function(){t.classList.add('out');setTimeout(function(){t.remove();},260);},undo?7000:3800);
}
var modalClose=null;
function openModal(html,onClose){var o=$('#overlay'),m=$('#modal');m.innerHTML='<button class="icon x" data-act="closeModal" aria-label="Close">✕</button>'+html;o.hidden=false;modalClose=onClose||null;setTimeout(function(){var f=m.querySelector('input,select,textarea,button:not(.x)');if(f)f.focus();},50);}
function closeModal(){$('#overlay').hidden=true;$('#modal').innerHTML='';if(modalClose){var f=modalClose;modalClose=null;f();}}
function ask(msg,yes,note,no){return new Promise(function(res){openModal('<h2>'+esc(msg)+'</h2><p class="fine">'+esc(note==null?'You can undo for a few seconds afterwards.':note)+'</p><div class="row"><button class="btn" id="askY">'+esc(yes||'Yes')+'</button><button class="btn ghost" id="askN">'+esc(no||'Keep it')+'</button></div>',function(){res(false);});$('#askY').onclick=function(){modalClose=null;closeModal();res(true);};$('#askN').onclick=function(){closeModal();};});}
function status(msg){var s=$('#statusLine');s.textContent=msg||'';s.hidden=!msg;}

/* ---- effects ---- */
function reduced(){return document.documentElement.classList.contains('rm')||matchMedia('(prefers-reduced-motion: reduce)').matches;}
function rectOf(el){var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};}
function sparks(el,n,svg){
  if(reduced()||!el)return;var p=rectOf(el),fx=$('#fx');
  for(var i=0;i<(n||10);i++){var s=document.createElement('div');s.className='spark';s.innerHTML=svg||REACTS.star;var a=Math.random()*Math.PI*2,d=40+Math.random()*60;
    s.style.cssText='left:'+(p.x-9)+'px;top:'+(p.y-9)+'px;--dx:'+(Math.cos(a)*d)+'px;--dy:'+(Math.sin(a)*d)+'px';fx.appendChild(s);setTimeout(s.remove.bind(s),1100);}
}
function floaties(el,svg,n){
  if(reduced()||!el)return;var p=rectOf(el),fx=$('#fx');
  for(var i=0;i<(n||5);i++){var s=document.createElement('div');s.className='floaty';s.innerHTML=svg;s.style.cssText='left:'+(p.x-13+(Math.random()*30-15))+'px;top:'+(p.y-13)+'px;--dx:'+(Math.random()*60-30)+'px;animation-delay:'+(i*0.08)+'s';fx.appendChild(s);setTimeout(s.remove.bind(s),1700);}
}
function confetti(n){
  if(reduced())return;var fx=$('#fx'),cols=['#E7C88E','#B67555','#D7A5A0','#A9C7CE','#527766','#FBF7EE'];
  for(var i=0;i<(n||80);i++){var c=document.createElement('div');c.className='confetti';c.style.cssText='left:'+(Math.random()*100)+'vw;background:'+cols[i%cols.length]+';--t:'+(2.4+Math.random()*2)+'s;--dx:'+(Math.random()*120-60)+'px;animation-delay:'+(Math.random()*.6)+'s;border-radius:'+(i%3?'2px':'50%');fx.appendChild(c);setTimeout(c.remove.bind(c),5200);}
}
function celebrate(title){
  confetti(120);var d=document.createElement('div');d.className='celebrate';
  d.innerHTML='<div class="card"><h3>'+esc(title)+'</h3><div class="row wrap">'+CK.map(function(k){return av(k);}).join('')+'</div></div>';
  document.body.appendChild(d);setTimeout(function(){d.remove();},3600);
}
function cheer(k){ // little jump + stars on every avatar of a critter
  $$('.av[data-ch="'+k+'"]').forEach(function(a){a.classList.remove('yay');void a.offsetWidth;a.classList.add('yay');});
  var c=$('.crew-card[data-k="'+k+'"] .av');if(c)sparks(c,8);
}
function feedArrivals(prev,next){
  var seen={};prev.forEach(function(f){seen[f.id]=1;});
  next.forEach(function(f){if(!seen[f.id]&&f.k&&f.k!==S.me&&Date.now()-(f.ts||0)<20000){cheer(f.k);bubble(f.k,'!');}});
}
function bubble(k,txt){var c=$('.crew-card[data-k="'+k+'"]');if(!c)return;var b=document.createElement('span');b.className='bubble';b.textContent=txt;c.appendChild(b);setTimeout(function(){b.remove();},2500);}

/* ---- snow ---- */
function initSnow(){
  var cv=$('#snow'),cx=cv.getContext('2d'),fl=[],W=0,H=0,last=0,dpr=Math.min(2,window.devicePixelRatio||1);
  function make(n){fl=[];for(var i=0;i<n;i++)fl.push({x:Math.random()*W,y:Math.random()*H,r:1+Math.random()*2.4,s:18+Math.random()*42,w:Math.random()*6,a:.45+Math.random()*.4});}
  function size(){
    var nw=innerWidth,nh=Math.max(innerHeight,(window.screen&&screen.height)||0);
    if(nw===W&&nh<=H)return; // phones resize while scrolling (address bar): ignore that, keep the flakes
    var first=!W;W=nw;H=nh;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';cx.setTransform(dpr,0,0,dpr,0,0);
    var n=Math.min(70,Math.round(W/(W<600?14:18)));if(first||Math.abs(n-fl.length)>8)make(n);
  }
  size();addEventListener('resize',size);addEventListener('orientationchange',function(){setTimeout(size,300);});
  (function tick(t){
    var dt=last?Math.min(.05,(t-last)/1000):0;last=t;
    if(document.hidden||reduced()){cx.clearRect(0,0,W,H);last=0;setTimeout(function(){requestAnimationFrame(tick);},400);return;}
    cx.clearRect(0,0,W,H);
    for(var i=0;i<fl.length;i++){var f=fl[i];f.y+=f.s*dt;f.w+=dt*.8;f.x+=Math.sin(f.w)*12*dt;if(f.y>H+4){f.y=-6;f.x=Math.random()*W;}cx.globalAlpha=f.a;cx.beginPath();cx.arc(f.x,f.y,f.r,0,6.283);cx.fillStyle='#fff';cx.fill();}
    cx.globalAlpha=1;requestAnimationFrame(tick);
  })(0);
}

/* ---- ambient fireplace sound (generated, off by default) ---- */
var AC=null,acNodes=null;
function toggleSound(){
  var b=$('#soundBtn'),on=b.getAttribute('aria-pressed')!=='true';
  if(on){
    try{
      AC=AC||new (window.AudioContext||window.webkitAudioContext)();AC.resume();
      var len=AC.sampleRate*4,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0),last=0;
      for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+0.02*w)/1.02;d[i]=last*3.2;}
      var src=AC.createBufferSource();src.buffer=buf;src.loop=true;var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=520;var g=AC.createGain();g.gain.value=.35;
      src.connect(lp).connect(g).connect(AC.destination);src.start();
      var crackle=setInterval(function(){if(Math.random()<.55){var n=AC.createBufferSource(),b2=AC.createBuffer(1,AC.sampleRate*.03,AC.sampleRate),dd=b2.getChannelData(0);for(var j=0;j<dd.length;j++)dd[j]=(Math.random()*2-1)*Math.pow(1-j/dd.length,3);n.buffer=b2;var bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1200+Math.random()*2500;var gg=AC.createGain();gg.gain.value=.15+Math.random()*.35;n.connect(bp).connect(gg).connect(AC.destination);n.start();}},130);
      acNodes={src:src,crackle:crackle};
    }catch(e){toast('Sound is not available in this browser.');return;}
  }else if(acNodes){acNodes.src.stop();clearInterval(acNodes.crackle);acNodes=null;}
  b.setAttribute('aria-pressed',on);b.textContent='Fireplace sound: '+(on?'on':'off');lsSet('cc-sound',false);
}
function setMotion(on){document.documentElement.classList.toggle('rm',on);var b=$('#motionBtn');b.setAttribute('aria-pressed',on);b.textContent='Less motion: '+(on?'on':'off');lsSet('cc-rm',on);}

/* ---- hero scene ---- */
function initHero(){
  var st='';for(var i=0;i<70;i++){var x=Math.random()*1200,y=Math.random()*260,r=Math.random()<.15?2.2:1+Math.random();st+='<circle class="star" cx="'+x.toFixed(0)+'" cy="'+y.toFixed(0)+'" r="'+r.toFixed(1)+'" fill="#fff" style="animation-delay:-'+(Math.random()*3).toFixed(1)+'s;animation-duration:'+(2+Math.random()*3).toFixed(1)+'s"/>';}
  $('#stars').innerHTML=st;
  var cols=['#E7C88E','#D7A5A0','#A9C7CE','#e57373','#a5d6a7'],lg='';
  for(var j=0;j<22;j++){var x2,y2;if(j<11){var u=j/10;x2=-152+152*u;y2=150-320*u;}else{var u2=(j-10)/11;x2=152*u2;y2=-170+320*u2;}
    lg+='<circle class="bulb" data-b="'+j+'" cx="'+x2.toFixed(0)+'" cy="'+(y2+8).toFixed(0)+'" r="5" fill="'+cols[j%5]+'" style="animation-delay:-'+(j*0.3).toFixed(1)+'s"/>';}
  $('#lights').innerHTML='<path d="M-152 158 L0 -162 L152 158" fill="none" stroke="#3e2a1e" stroke-width="1.5" stroke-dasharray="3 3"/>'+lg;
  // click surprises
  $('#chimney').addEventListener('click',function(){for(var k=0;k<3;k++){var c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',79);c.setAttribute('cy',-140);c.setAttribute('r',10+k*3);c.setAttribute('class','puff burst');c.style.animationDelay=(k*.15)+'s';$('#smoke').appendChild(c);setTimeout(c.remove.bind(c),1800);}});
  $$('.win').forEach(function(w){w.addEventListener('click',function(){w.classList.toggle('off');});});
  $$('.tree').forEach(function(t){t.addEventListener('click',function(){t.classList.remove('shake');void t.getBBox();t.classList.add('shake');sparks(t,10,'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff"/></svg>');});});
  // shooting stars + peeking critter
  setInterval(function(){if(reduced()||document.hidden)return;var s=$('.shoot');s.style.setProperty('--sx',(100+Math.random()*700)+'px');s.style.setProperty('--sy',(20+Math.random()*120)+'px');s.classList.remove('go');void s.getBBox();s.classList.add('go');},14000);
  var peekers=['raccoon','fox','squirrel','owl','stoat'];
  setInterval(function(){if(reduced()||document.hidden)return;var p=$('#peeker');p.setAttribute('href','img/'+peekers[Math.floor(Math.random()*peekers.length)]+'.png');p.style.opacity=1;p.style.transform='translateY(-26px)';setTimeout(function(){p.style.opacity=0;p.style.transform='none';},2600);},21000);
  setInterval(function(){if(reduced()||document.hidden)return;var r=$('#racPeek');r.classList.add('show');setTimeout(function(){r.classList.remove('show');},2200);},33000);
}
function litBulbs(frac,all){
  $$('#lights .bulb').forEach(function(b,i){b.style.opacity=(i/22<frac||all)?'':'.18';b.style.animationPlayState=(i/22<frac||all)?'':'paused';});
}

/* ---- countdown ---- */
function tickCountdown(){
  var t=new Date(2026,11,18,0,0,0).getTime(),end=new Date(2026,11,21,0,0,0).getTime(),n=Date.now(),el=$('#countdown');
  if(n>=end){el.innerHTML='<div class="cd"><b>♥</b><span>What a weekend</span></div>';return;}
  if(n>=t){el.innerHTML='<div class="cd"><b>Now!</b><span>It’s cabin time</span></div>';return;}
  var s=Math.floor((t-n)/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
  var parts=[[d,'days'],[h,'hours'],[m,'mins'],[x,'secs']];
  if(!el.children.length)el.innerHTML=parts.map(function(p){return '<div class="cd"><b></b><span>'+p[1]+'</span></div>';}).join('');
  $$('.cd b',el).forEach(function(b,i){b.textContent=parts[i][0];});
}

/* ---- identity: camp entrance ---- */
function openEntrance(){
  if(!S.uid){toast('Sign in to claude.ai to claim your critter.');return;}
  var req=window.CABIN_STANDALONE?list('moves').find(function(m){return m.uid===S.uid;}):null,tip=window.CABIN_STANDALONE&&!req?deviceTip():'';
  openModal('<div class="entrance"><img src="img/cabin.png" alt="" width="70"><h2>'+(req?'Almost there!':'Welcome to camp! Who just arrived?')+'</h2><p>'+(req?'Nihith just needs to okay moving '+esc(nm(req.id))+' to this phone. This opens by itself once he does.':window.CABIN_STANDALONE?'Tap your own critter. Once you pick, it\u2019s locked to this phone.':'Pick your own critter. It gets linked to your claude.ai account, so nobody else can sign in as you.')+'</p>'+(tip?'<p class="ent-tip">'+tip+'</p>':'')+'<div class="grid">'+
    CREW.map(function(c){var t=S.prof[c.k]&&S.prof[c.k].id!==S.uid&&!(window.CABIN_STANDALONE&&c.k==='nihith'),w=req&&req.id===c.k;return '<button data-act="claim" data-k="'+c.k+'"'+(t&&!window.CABIN_STANDALONE?' disabled':'')+(t?' class="taken"':'')+'>'+av(c.k)+'<br>'+esc(c.name)+'<small>'+(w?'waiting for Nihith':t?'already here':esc(prof(c.k).nick))+'</small></button>';}).join('')+
    '</div><p class="fine">'+(window.CABIN_STANDALONE?'Already picked on another phone? Tap your critter anyway and Nihith can move it here.':'Picked the wrong one? Ask Nihith to fix it.')+'</p></div>');
}
function confirmDevice(){
  openModal('<div class="entrance"><h2>Welcome to the cabin!</h2><p>On this account you\u2019re checked in as:</p><div style="margin:12px 0">'+av(S.me,'idle').replace('class="av ','style="--s:120px" class="av ')+'</div><h2>'+esc(nm(S.me))+'</h2><div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-act="deviceYes">Yes, that\u2019s me</button><button class="btn ghost" data-act="switchMe">Not me, switch</button></div></div>',function(){lsSet('cc-device-ok',true);});
}
ACT.deviceYes=function(){lsSet('cc-device-ok',true);closeModal();};
function moveNihithToOwner(doc){
  S.ui.migrating=true;var d=Object.assign({},doc);delete d.id;
  S.db.doc('crew/'+doc.id).delete().then(function(){return S.db.doc('crew/owner').set(d);}).catch(function(e){console.warn(e);}).then(function(){S.ui.migrating=false;});
}
function adminTakeNihith(){
  var doc=S.prof.nihith;
  var go=doc?(doc.id==='owner'?Promise.resolve():(S.ui.migrating=true,S.db.doc('crew/'+doc.id).delete().then(function(){var d=Object.assign({},doc);delete d.id;return S.db.doc('crew/owner').set(d);}).then(function(){S.ui.migrating=false;})))
    :S.db.doc('crew/owner').set({char:'nihith',since:Date.now(),animal:prof('nihith').animal,nick:prof('nihith').nick,scarf:prof('nihith').scarf,hat:'none',acc:'none',status:'',snack:'',bio:''});
  go.then(function(){rebuildCrew();renderAll();closeModal();toast('Welcome back, Nihith!');},function(e){S.ui.migrating=false;wErr(e);});
}
function deviceTip(){
  var ua=navigator.userAgent,st=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  if(/Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|musical_ly|TikTok/i.test(ua))return 'Open this link in Safari or Chrome first. In-app browsers like Instagram can forget who you are.';
  if(!st&&(/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)))return '<b>On iPhone?</b> Add the cabin to your Home Screen first (Share, then Add to Home Screen) and pick your critter there. Safari and the Home Screen app don\u2019t share memory.';
  return '';
}
function askMove(k){
  ask(nm(k)+' is already picked','That\u2019s me, move it here','If you picked '+nm(k)+' on another phone, or in Safari before adding the app, Nihith can move it to this one. Your outfit and status come along.','Go back').then(function(y){
    if(!y){openEntrance();return;}
    setDoc('moves/'+k,{uid:S.uid,at:Date.now()}).then(function(){openEntrance();toast('Asked Nihith. This opens by itself once he okays it.');},function(){openEntrance();});
  });
}
function claim(k,sure){
  if(window.CABIN_STANDALONE&&k!=='nihith'&&S.prof[k]&&S.prof[k].id!==S.uid){if(!S.me)askMove(k);else toast(nm(k)+' is already here!');return;}
  if(window.CABIN_STANDALONE&&k==='nihith'&&deviceOK()){adminTakeNihith();return;}
  if(typeof ADMIN_CHAR!=='undefined'&&k===ADMIN_CHAR&&!deviceOK()){askAdminPassword(function(){claim(k,true);});return;}
  if(window.CABIN_STANDALONE&&!sure&&k!==ADMIN_CHAR){ask('You\u2019re '+nm(k)+'?','Yes, I\u2019m '+nm(k),'Your critter is locked to this phone once you pick it.','Go back').then(function(y){if(y)claim(k,true);else openEntrance();});return;}
  if(!ready2write()||!S.uid)return;
  if(S.prof[k]&&S.prof[k].id!==S.uid){toast(nm(k)+' is already here!');return;}
  var old=S.prof[S.me]||{};
  var data={char:k,since:Date.now(),animal:prof(k).animal,nick:prof(k).nick,scarf:prof(k).scarf,hat:'none',acc:'none',status:'',snack:'',bio:''};
  setDoc('crew/'+S.uid,data).then(function(){lsSet('cc-device-ok',true);closeModal();toast('Welcome, '+nm(k)+'!');feed(nm(k)+' arrived at camp.');setTimeout(function(){cheer(k);},400);});
}
function setPresence(){if(S.room&&S.me)S.room.presence({k:S.me}).catch(function(){});}
function initRoom(room){
  S.room=room;setPresence();
  room.onPeers(function(ch){
    var set=new Set();ch.peers.forEach(function(p){var k=(p.by&&S.claim[p.by])||(window.CABIN_STANDALONE&&p.presence&&p.presence.k==='nihith'?'nihith':null)||(p.presence&&typeof p.presence.k==='string'&&CREW_BY[p.presence.k]&&!p.by?p.presence.k:null);if(k)set.add(k);});
    var same=set.size===S.online.size&&Array.from(set).every(function(k){return S.online.has(k);});
    if(!same){S.online=set;changed('online');}
  },function(){});
}

/* ---- readiness ---- */
function readiness(){
  var seats=seatMap(),used=CARS.filter(function(c){return carObj(c).enabled&&CK.some(function(k){return seats[k]===c;});});
  var pot=list('potluck'),meals=list('meals'),hp=cfg('hotpot').jobs||{},gro=list('gro'),gp=list('gpack');
  var fin=function(m){return meals.some(function(x){return x.meal===m&&x.final;});};
  var packed=CK.filter(function(k){return packDone(k);}).length;
  var potK=new Set(pot.map(function(p){return p.k;}));
  return [
    {t:'All seven critters have seats',d:CK.every(function(k){return seats[k];}),go:'home'},
    {t:'Drivers confirmed',d:used.length>0&&used.every(function(c){var dr=carObj(c).driver;return dr&&seats[dr]===c;}),go:'home'},
    {t:'Potluck contributions ('+potK.size+'/7)',d:potK.size>=7,go:'kitchen'},
    {t:'Saturday breakfast decided',d:fin('satbf'),go:'kitchen'},
    {t:'Saturday lunch decided',d:fin('satlunch'),go:'kitchen'},
    {t:'Sunday breakfast decided',d:fin('sunbf'),go:'kitchen'},
    {t:'Hot-pot cooker confirmed',d:!!hp.cooker,go:'kitchen'},
    {t:'Grocery shopping done',d:gro.length>0&&gro.every(function(g){return g.done;}),go:'groceries'},
    {t:'Personal packing ('+packed+'/7)',d:packed===7,go:'packing'},
    {t:'Group packing done',d:gp.length>0&&gp.every(function(g){return g.done;}),go:'packing'}
  ];
}
R.ready=function(){
  var r=readiness(),done=r.filter(function(x){return x.d;}).length,frac=done/r.length,all=done===r.length;
  var walker=S.me||'';
  paint('ready','<h2>Are We Ready?</h2><div class="fine">'+done+' of '+r.length+' camp jobs done. The little critter walks closer to the cabin with each one.</div>'+
    '<div class="trail" id="readyTrail"><svg viewBox="0 0 600 110" preserveAspectRatio="none"><path id="rtPath" d="M10 80 C120 20 200 100 300 60 S470 20 540 50" fill="none" stroke="#7d5a40" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/><path d="M10 80 C120 20 200 100 300 60 S470 20 540 50" fill="none" stroke="#527766" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="'+(frac*100)+' 100"/></svg><img class="home" src="img/cabin.png" alt="Cabin"><span class="walker">'+av(walker,'idle')+'</span></div>'+
    '<ul class="todo-list">'+r.map(function(x){return '<li class="'+(x.d?'done':'')+'"><a href="#'+x.go+'" style="color:inherit;text-decoration:none">'+esc(x.t)+'</a></li>';}).join('')+'</ul>'+
    (all?'<p class="ready-msg">THE CABIN CLUB IS READY FOR ADVENTURE!</p>':''));
  var rp=$('#rtPath'),wk=$('#readyTrail .walker');if(rp&&wk&&rp.getTotalLength){var L=rp.getTotalLength(),pt=rp.getPointAtLength(L*Math.min(frac,.96));var nx=(pt.x/6)+'%',ny=(pt.y/1.1)+'%',fr=S.ui.wkPos;if(fr){wk.style.left=fr[0];wk.style.top=fr[1];void wk.offsetWidth;}wk.style.left=nx;wk.style.top=ny;S.ui.wkPos=[nx,ny];}
  litBulbs(frac,all);
  if(all&&S.ui.wasReady===false)celebrate('THE CABIN CLUB IS READY FOR ADVENTURE!');
  S.ui.wasReady=all;
};
on(['seats','cars','potluck','meals','config','gro','packing','gpack','crew','me'],'ready');

/* ---- gazette (activity feed) ---- */
R.gazette=function(){
  var f=list('feed').slice(0,14);
  paint('gazette','<h3>The Pinecone Gazette</h3><div class="ed">Hot off the press · live from the woods</div>'+(f.length?'<ul>'+f.map(function(x){return '<li>'+(x.k?av(x.k):'')+'<span>'+esc(x.text)+'</span><time>'+ago(x.ts)+'</time></li>';}).join('')+'</ul>':'<p class="empty" style="font-size:18px">No news yet. Suspiciously peaceful.</p>'));
};
on(['feed','crew','online'],'gazette');
R.meChip=function(){
  var el=$('#meChip');if(!el)return;
  if(S.me)el.innerHTML=av(S.me)+'<span>You’re '+esc(nm(S.me))+'</span>';
  else if(S.uid&&!S.readOnly)el.innerHTML='<button class="tagbtn" data-act="entrance">Pick your critter</button>';
  else el.innerHTML='';
};
on(['crew','me','online'],'meChip');

ACT.pickMe=function(){openEntrance();};
