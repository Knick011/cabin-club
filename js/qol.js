/* ===== Quality of life: staying in sync, saving feedback, updates, and smooth little touches ===== */
(function(){
  var SA=window.CABIN_STANDALONE;

  /* ---- the little pill at the top: offline / syncing / waiting to send / saved ---- */
  var pill=document.createElement('div');pill.className='syncpill';pill.setAttribute('role','status');pill.setAttribute('aria-live','polite');pill.hidden=true;
  document.body.appendChild(pill);
  var st={offline:!navigator.onLine,syncing:false,queue:SA&&window.cabinQueue?cabinQueue():0,saving:0,saved:0},pillT=0,savedT=0;
  function showPill(){
    var txt='',cls='';
    if(st.offline){txt=st.queue?'Offline · '+st.queue+' change'+(st.queue>1?'s':'')+' saved on your phone':'Offline · showing your saved copy';cls='off';}
    else if(st.queue){txt='Sending '+st.queue+' saved change'+(st.queue>1?'s':'')+'…';cls='busy';}
    else if(st.syncing){txt='Catching up…';cls='busy';}
    else if(st.saving){txt='Saving…';cls='busy';}
    else if(st.saved){txt='Saved';cls='ok';}
    clearTimeout(pillT);
    if(!txt){pill.classList.remove('in');pillT=setTimeout(function(){pill.hidden=true;},300);return;}
    pill.className='syncpill '+cls;pill.innerHTML='<i></i><span>'+esc(txt)+'</span>';
    if(pill.hidden){pill.hidden=false;void pill.offsetWidth;}pill.classList.add('in');
  }
  window.cabinPill=showPill;
  addEventListener('cabin:online',function(e){var was=st.offline;st.offline=!e.detail;showPill();if(was&&!st.offline&&!st.queue)toast('Back online. You’re all caught up.');});
  addEventListener('offline',function(){st.offline=true;showPill();});
  addEventListener('cabin:sync',function(e){st.syncing=e.detail;showPill();});
  addEventListener('cabin:queue',function(e){st.queue=e.detail;showPill();});
  var toldQueued=false;
  addEventListener('cabin:queued',function(){if(!toldQueued){toldQueued=true;toast('No signal right now. That’s saved on your phone and will send by itself.');}buzz(8);});
  addEventListener('cabin:synced',function(){if(toldQueued){toldQueued=false;toast('Everything you saved offline is in the cabin now.');}});
  addEventListener('cabin:dropped',function(){toast('One change couldn’t be saved, probably because someone changed the same thing. Please check it.');});
  addEventListener('cabin:role',function(e){S.isOwner=!!e.detail;if(typeof rebuildCrew==='function')rebuildCrew();renderAll();});

  /* "Saving… / Saved" for every change (all writes go through serial) */
  if(typeof serial==='function'){
    var _serial=serial;
    window.serial=serial=function(path,fn){
      st.saving++;var slow=setTimeout(showPill,450);
      var p=_serial(path,fn);
      function done(ok){clearTimeout(slow);st.saving=Math.max(0,st.saving-1);if(ok&&!st.saving){st.saved=1;clearTimeout(savedT);savedT=setTimeout(function(){st.saved=0;showPill();},1300);}showPill();}
      p.then(function(){done(true);},function(){done(false);});
      return p;
    };
  }

  /* ---- a fresh version of the app: refresh straight away while opening, otherwise offer it ---- */
  var interacted=false,swap=false;
  ['pointerdown','keydown'].forEach(function(ev){addEventListener(ev,function(){interacted=true;},{once:true,passive:true});});
  function applyUpdate(w){
    try{var last=+sessionStorage.getItem('cc-upd')||0;if(Date.now()-last<20000)return;sessionStorage.setItem('cc-upd',Date.now());}catch(e){}
    swap=true;
    if(typeof saveDrafts==='function')saveDrafts();
    w.postMessage('SKIP_WAITING');
    setTimeout(function(){location.reload();},2500);
  }
  function offer(w){
    if(!interacted&&performance.now()<7000){applyUpdate(w);return;}
    if($('#updBar'))return;
    var b=document.createElement('div');b.id='updBar';b.className='updbar';b.innerHTML='<span>A fresh version of the cabin is ready.</span><button class="btn sm">Refresh</button><button class="icon" aria-label="Later">✕</button>';
    b.querySelector('.btn').onclick=function(){b.querySelector('.btn').textContent='Refreshing…';applyUpdate(w);};
    b.querySelector('.icon').onclick=function(){b.remove();};
    document.body.appendChild(b);requestAnimationFrame(function(){b.classList.add('in');});
  }
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('controllerchange',function(){if(swap)location.reload();});
    var watch=function(reg){
      if(!reg)return;
      if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
      reg.addEventListener('updatefound',function(){var n=reg.installing;if(!n)return;n.addEventListener('statechange',function(){if(n.state==='installed'&&navigator.serviceWorker.controller)offer(n);});});
      document.addEventListener('visibilitychange',function(){if(!document.hidden)reg.update().catch(function(){});});
      setInterval(function(){reg.update().catch(function(){});},30*60000);
    };
    if(document.readyState==='complete')setTimeout(function(){navigator.serviceWorker.getRegistration().then(watch);},500);
    else addEventListener('load',function(){setTimeout(function(){navigator.serviceWorker.getRegistration().then(watch);},500);});
  }

  /* ---- tiny vibration on phones that support it (Android; iPhones simply skip it) ---- */
  window.buzz=function(ms){try{if(!reduced()&&navigator.vibrate)navigator.vibrate(ms||10);}catch(e){}};
})();

/* ===== Smoothness ===== */
(function(){
  var phone=function(){return innerWidth<=600;};
  /* animations rest while the app is in the background (saves battery, no pile-up when you come back) */
  document.addEventListener('visibilitychange',function(){document.documentElement.classList.toggle('paused',document.hidden);});

  /* pop-ups close smoothly: a snapshot slides away while the real one is already gone */
  if(typeof closeModal==='function'){
    var _close=closeModal;
    window.closeModal=closeModal=function(){
      var o=$('#overlay'),m=$('#modal'),ghost=null;
      if(!o.hidden&&m.firstChild&&!reduced()){
        var r=m.getBoundingClientRect();ghost=m.cloneNode(true);ghost.removeAttribute('id');
        Array.prototype.forEach.call(ghost.querySelectorAll('[id]'),function(n){n.removeAttribute('id');});
        ghost.classList.add('sheet-ghost');ghost.classList.remove('dragging','settle');
        ghost.style.left=r.left+'px';ghost.style.top=r.top+'px';ghost.style.width=r.width+'px';ghost.style.height=r.height+'px';ghost.style.transform=m.style.transform||'none';
        ghost.setAttribute('aria-hidden','true');
      }
      m.style.transform='';m.classList.remove('dragging','settle');
      _close();
      if(ghost)requestAnimationFrame(function(){
        if(!o.hidden)return; // another pop-up opened straight away: no exit animation needed
        var og=document.createElement('div');og.className='overlay-ghost';document.body.appendChild(og);document.body.appendChild(ghost);
        ghost.classList.add(phone()?'down':'fade');setTimeout(function(){ghost.remove();og.remove();},320);
      });
    };
    if(window.ACT)ACT.closeModal=closeModal;
  }

  /* drag a pop-up down to close it (phones) */
  var drag=null;
  document.addEventListener('touchstart',function(e){
    var m=$('#modal');if(!phone()||$('#overlay').hidden||!m.contains(e.target))return;
    if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.closest('input,textarea,select,[contenteditable]'))return;
    var r=m.getBoundingClientRect(),y=e.touches[0].clientY;
    if(m.scrollTop>0&&y-r.top>70)return;
    drag={y0:y,t0:Date.now(),dy:0,on:false};
  },{passive:true});
  document.addEventListener('touchmove',function(e){
    if(!drag)return;var m=$('#modal'),dy=e.touches[0].clientY-drag.y0;
    if(!drag.on){if(dy<6){if(dy<-4)drag=null;return;}if(m.scrollTop>0){drag=null;return;}drag.on=true;m.classList.add('dragging');}
    drag.dy=Math.max(0,dy);m.style.transform='translate3d(0,'+(drag.dy<40?drag.dy:40+(drag.dy-40)*.9)+'px,0)';
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  document.addEventListener('touchend',function(){
    if(!drag)return;var d=drag;drag=null;if(!d.on)return;
    var m=$('#modal'),v=d.dy/Math.max(1,Date.now()-d.t0);m.classList.remove('dragging');
    if(d.dy>110||v>.65){buzz(6);closeModal();}
    else{m.classList.add('settle');m.style.transform='';setTimeout(function(){m.classList.remove('settle');},320);}
  });

  /* bottom menu: the highlight glides to the room you're in */
  function navInd(){
    var nav=$('.bnav');if(!nav)return;var ind=nav.querySelector('.bn-ind');
    if(!ind){ind=document.createElement('span');ind.className='bn-ind';ind.setAttribute('aria-hidden','true');nav.insertBefore(ind,nav.firstChild);}
    var bs=$$('.bn',nav),i=bs.findIndex(function(b){return b.classList.contains('on');});
    nav.style.setProperty('--n',bs.length);if(i>=0)nav.style.setProperty('--i',i);ind.style.opacity=i<0?0:1;
  }
  if(R.bnav){var _bn=R.bnav;R.bnav=function(){_bn();navInd();};}

  /* pull down to refresh — only in the Home Screen app, where phones don't have their own */
  var standalone=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  if(standalone&&'ontouchstart' in window){
    var ptr=document.createElement('div');ptr.className='ptr';ptr.innerHTML='<img src="img/snowflake.png" alt="">';document.body.appendChild(ptr);
    var p=null;
    addEventListener('touchstart',function(e){if(scrollY>0||!$('#overlay').hidden||($('#moreSheet')&&!$('#moreSheet').hidden))return;p={y0:e.touches[0].clientY,d:0};},{passive:true});
    addEventListener('touchmove',function(e){if(!p)return;var d=e.touches[0].clientY-p.y0;if(d<0||scrollY>0){p=null;ptr.style.opacity=0;return;}p.d=Math.min(120,d*.5);ptr.classList.remove('back');ptr.style.opacity=Math.min(1,p.d/50);ptr.style.transform='translate3d(0,'+(p.d+10)+'px,0) rotate('+(p.d*3)+'deg)';ptr.classList.toggle('ready',p.d>60);},{passive:true});
    addEventListener('touchend',function(){
      if(!p)return;var d=p.d;p=null;ptr.classList.add('back');
      if(d>60&&window.cabinSync){buzz(10);ptr.classList.add('spin');ptr.style.transform='translate3d(0,64px,0)';
        Promise.race([cabinSync(true),new Promise(function(r){setTimeout(r,6000);})]).then(function(){ptr.classList.remove('spin','ready');ptr.style.transform='';ptr.style.opacity=0;toast('All up to date.');});}
      else{ptr.style.transform='';ptr.style.opacity=0;}
    });
  }
})();

/* ===== Half-typed notes survive interruptions (calls, app switches, refreshes) ===== */
(function(){
  var KEY='cc-drafts',drafts=lsGet(KEY,{})||{},t=0,DAY=864e5;
  Object.keys(drafts).forEach(function(k){if(!drafts[k]||Date.now()-drafts[k].at>3*DAY)delete drafts[k];});
  function keyOf(el){
    var f=el.form||el.closest('form');if(!f||!el.name)return null;
    if(el.type==='password'||el.type==='file'||el.type==='checkbox'||el.type==='radio'||el.type==='date'||el.type==='number'||el.tagName==='SELECT')return null;
    var id=f.dataset.form||f.id;if(!id||/adminPw|password/i.test(id))return null;
    return id+'|'+(f.dataset.k||f.dataset.id||f.dataset.l||'')+'|'+el.name;
  }
  window.saveDrafts=function(){lsSet(KEY,drafts);};
  document.addEventListener('input',function(e){var k=keyOf(e.target);if(!k)return;var v=e.target.value;if(v&&v.trim())drafts[k]={v:v,at:Date.now()};else delete drafts[k];clearTimeout(t);t=setTimeout(saveDrafts,400);},true);
  document.addEventListener('submit',function(e){var f=e.target;var pre=(f.dataset.form||f.id)+'|'+(f.dataset.k||f.dataset.id||f.dataset.l||'')+'|';Object.keys(drafts).forEach(function(k){if(k.indexOf(pre)===0)delete drafts[k];});saveDrafts();},true);
  function restore(){
    Object.keys(drafts).forEach(function(k){
      var parts=k.split('|'),f=null;
      $$('form').some(function(x){if((x.dataset.form||x.id)===parts[0]&&(x.dataset.k||x.dataset.id||x.dataset.l||'')===parts[1]){f=x;return true;}});
      if(!f)return;var el=f.elements[parts[2]];if(el&&!el.value&&document.activeElement!==el){el.value=drafts[k].v;el.dispatchEvent(new Event('input',{bubbles:true}));}
    });
  }
  if(typeof flush==='function'){var _flush=flush;window.flush=flush=function(){_flush();if(Object.keys(drafts).length)restore();};}
  setTimeout(restore,1200);
})();

/* ===== Opening screen and first load ===== */
(function(){
  var t0=Date.now(),done=false;
  function finish(){
    if(done)return;done=true;
    var s=$('#splash'),wait=Math.max(0,350-(Date.now()-t0));
    setTimeout(function(){if(s){s.classList.add('out');setTimeout(function(){s.remove();},600);}},wait);
  }
  function check(){
    var gate=$('#gate');
    if(gate&&!gate.hidden){finish();return;}
    if(window.__cabinBooted&&(!window.claude||(S.d&&S.d.crew)||(!S.db&&Date.now()-t0>2500)))finish();
    var keys=Object.keys(SUBS);
    if(S.d&&keys.every(function(k){return S.d[k];})&&document.body.classList.contains('booting')){document.body.classList.remove('booting');}
    if(!done||document.body.classList.contains('booting'))setTimeout(check,80);
  }
  check();
  setTimeout(function(){finish();document.body.classList.remove('booting');},8000);
})();

/* ===== Day and night at the cabin (follows your phone's clock) ===== */
(function(){
  var SKY={night:['#0f2420','#203E36','#2f5248'],dawn:['#3b3f63','#b9787a','#f0b58e'],day:['#7fb1cf','#b9d7e6','#e8f1f4'],dusk:['#2b2d52','#8a5a78','#e89a6a']};
  function part(h){return h>=6&&h<9?'dawn':h>=9&&h<16?'day':h>=16&&h<19?'dusk':'night';}
  function apply(){
    var h=new Date().getHours(),p=part(h),root=document.documentElement;
    root.dataset.day=p;root.classList.toggle('late',h>=23||h<6);
    var st=$$('#sky stop');SKY[p].forEach(function(c,i){if(st[i])st[i].setAttribute('stop-color',c);});
    var disc=$('#moonDisc'),shade=$('#moonShade');
    if(disc){disc.setAttribute('fill',p==='day'?'#fff4c9':p==='night'?'#f7ecc8':'#ffd9a0');disc.setAttribute('r',p==='day'?38:34);}
    if(shade)shade.setAttribute('opacity',p==='night'?'.18':'0');
  }
  apply();setInterval(apply,5*60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)apply();});
})();

/* ===== Little celebrations for big moments (once per phone) ===== */
(function(){
  var seen=lsGet('cc-ms',{})||{};
  function once(id,ok,title){if(!ok||seen[id])return;seen[id]=Date.now();lsSet('cc-ms',seen);setTimeout(function(){celebrate(title);buzz([12,60,12]);},600);}
  R.milestones=function(){
    if(!S.loaded||!S.loaded.gro||!S.loaded.crew)return;
    var g=list('gro'),pk=list('packing'),picked=Object.keys(S.prof||{}).length;
    once('crew7',picked>=7,'The whole crew is here!');
    once('gro',g.length>=5&&g.every(function(x){return x.done;}),'Every grocery is bought!');
    once('pack',CK.every(function(k){return typeof packDone==='function'&&packDone(k);}),'Everyone is packed and ready!');
    var days=Math.ceil((new Date(2026,11,18)-new Date())/864e5);
    once('d1',days===1,'One sleep until the cabin!');
  };
  on(['gro','packing','crew'],'milestones');
})();

/* ===== A tiny tap of feedback when you tick things off (phones that can vibrate) ===== */
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-act]');if(!t||t.disabled)return;
  if(t.classList.contains('cb')||/Check|Done|Vote|Heart|claim|react|songVote|gameInt/i.test(t.dataset.act))buzz(8);
},true);
