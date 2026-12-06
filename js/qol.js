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
