/* ===== Tabs, badges, "your to-dos", welcome wave, wandering critters ===== */
S.tab=null;
function goTab(tab,focusSel){
  if(TABS.indexOf(tab)<0)tab='home';
  var prev=S.tab;S.tab=tab;document.body.dataset.tab=tab;lsSet('cc-tab',tab);
  var dir=prev?(TABS.indexOf(tab)>=TABS.indexOf(prev)?'fwd':'back'):'';
  $$('.tabpane').forEach(function(p){var on=p.dataset.pane===tab;p.hidden=!on;p.classList.remove('enter','fwd','back');if(on&&prev&&prev!==tab&&!reduced()){void p.offsetWidth;p.classList.add('enter',dir);}});
  $$('.tabtag').forEach(function(t){var on=t.dataset.tab===tab;t.classList.toggle('on',on);if(on)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');});
  ['#stars','#aurora','.trees-back'].forEach(function(q){var e=$(q);if(e)e.style.transform='';});
  var sc=$('.scene');if(sc)sc.setAttribute('preserveAspectRatio',tab==='home'?'xMidYMax slice':'xMaxYMax meet');
  if(location.hash.slice(1)!==tab){try{history.replaceState(null,'','#'+tab);}catch(e){location.hash=tab;}}
  movePerch(prev&&prev!==tab);
  var act=$('.tabtag.on');if(act&&act.scrollIntoView)act.scrollIntoView({block:'nearest',inline:'center',behavior:reduced()?'auto':'smooth'});
  if(prev&&prev!==tab){var top=$('#tabs').offsetTop;if(scrollY>top)scrollTo({top:top,behavior:'auto'});}
  if(tab==='chat'){setTimeout(function(){mark('chat');},50);}
  if(focusSel)setTimeout(function(){var f=$(focusSel);if(f){f.scrollIntoView({block:'center',behavior:reduced()?'auto':'smooth'});f.focus({preventScroll:true});}},350);
  if(typeof closeSheet==='function')closeSheet();
  renderAll();
}
function movePerch(hop){
  var p=$('#perch'),t=$('.tabtag.on');if(!p||!t)return;
  p.innerHTML=av(S.me||'');
  p.style.left=(t.offsetLeft+t.offsetWidth/2)+'px';
  if(hop){p.classList.remove('hop');void p.offsetWidth;p.classList.add('hop');}
}
addEventListener('hashchange',function(){var h=location.hash.slice(1);if(TABS.indexOf(h)>=0&&h!==S.tab)goTab(h);});
addEventListener('resize',function(){movePerch(false);});
ACT.sub=function(t){var el=document.getElementById(t.dataset.t);if(el)el.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});};
ACT.goto=function(t){goTab(t.dataset.tab,t.dataset.f||null);};

/* ---- badges on the tabs ---- */
function setBadge(tab,txt,kind){$$('.tabtag[data-tab="'+tab+'"] .badge,.bn[data-tab="'+tab+'"] .badge,.st-tile[data-tab="'+tab+'"] .badge').forEach(function(b){b.textContent=txt||'';b.className='badge'+(kind?' '+kind:'');});}
R.badges=function(){
  var seen=lsGet('cc-seen',0),unread=list('posts').filter(function(p){return p.ts>seen&&p.by!==S.me;}).length;
  setBadge('chat',unread?unread:'');
  var gro=list('gro'),left=gro.filter(function(g){return !g.done;}).length;setBadge('groceries',gro.length&&!left?'✓':left?left:'',gro.length&&!left?'ok':'soft');
  if(S.me){var it=packItems(S.me),d=it.filter(function(x){return x.done;}).length;setBadge('packing',it.length?(d===it.length?'✓':Math.round(d/it.length*100)+'%'):'',d===it.length&&it.length?'ok':'soft');
    var net=balances()[S.me]||0;setBadge('money',net<-0.004?'owe':'',net<-0.004?'':'soft');}
  var meals=list('meals'),dec=MEALS.filter(function(M){return meals.some(function(x){return x.meal===M.k&&x.final;});}).length;setBadge('kitchen',dec<3?(3-dec)+' to pick':'✓',dec<3?'soft':'ok');
  var m=seatMap(),need=CK.filter(function(k){return !m[k];}).length;setBadge('home',need?need+' no seat':'',need?'soft':'');
  movePerch(false);mark('bnav');
};
on(['posts','gro','packing','expenses','settles','meals','seats','cars','crew','me','online'],'badges');

/* ---- your little to-do scroll ---- */
R.mine=function(){
  var el=$('#mine');if(!el)return;
  if(!S.me){paint(el,'<div class="scroll-paper"><h3>Your little to-do list</h3><p class="hand">Pick your critter first, then your jobs show up here.</p>'+(S.uid&&!S.readOnly?'<button class="btn" data-act="entrance">Pick my critter</button>':'')+'</div>');return;}
  var me=S.me,items=[],m=seatMap();
  if(!m[me])items.push(['home','Hop into a car','#parking']);
  CARS.forEach(function(c){var car=carObj(c);if(car.driver===me&&!car.depart)items.push(['home','Add a leaving time for '+car.name,'#parking']);});
  list('gro').filter(function(g){return g.buyer===me&&!g.done;}).forEach(function(g){items.push(['groceries','Buy '+g.name]);});
  list('posts').filter(function(p){return p.task&&p.task.who===me&&!p.task.done;}).forEach(function(p){items.push(['chat','Task: '+(p.text||'a request').slice(0,60)]);});
  if(!list('potluck').some(function(x){return x.k===me;}))items.push(['kitchen','Pick something for the Friday potluck']);
  var hp=cfg('hotpot').jobs||{};HP_JOBS.forEach(function(j){if(hp[j[0]]===me)items.push(['kitchen','Hot-pot duty: '+j[1].toLowerCase()]);});
  list('itin').filter(function(x){return x.who===me&&!x.done;}).forEach(function(x){items.push(['plans','In charge of: '+x.text]);});
  list('gpack').filter(function(x){return x.k===me&&!x.done;}).forEach(function(x){items.push(['packing','Bring the '+x.text]);});
  var it=packItems(me),left=it.filter(function(x){return !x.done;}).length;if(left)items.push(['packing','Pack your bag ('+left+' thing'+(left>1?'s':'')+' left)']);
  var net=balances()[me]||0;if(net<-0.004)items.push(['money','Settle up: you owe '+money(-net)]);
  var seen=lsGet('cc-seen',0),un=list('posts').filter(function(p){return p.ts>seen&&p.by!==me;}).length;if(un)items.push(['chat',un+' new note'+(un>1?'s':'')+' on the corkboard']);
  paint(el,'<div class="scroll-paper"><h3>'+av(me)+' '+esc(nm(me))+'’s to-do list</h3>'+(items.length?'<ul>'+items.slice(0,9).map(function(i){return '<li><button data-act="goto" data-tab="'+i[0]+'"'+(i[2]?' data-f="'+i[2]+'"':'')+'><span class="dot"></span>'+esc(i[1])+'<span class="arr">→</span></button></li>';}).join('')+'</ul>'+(items.length>9?'<p class="fine">+ '+(items.length-9)+' more</p>':''):'<p class="hand">All caught up! Go toast a marshmallow.</p>')+'</div>');
};
on(['gro','posts','potluck','config','itin','gpack','packing','expenses','settles','seats','cars','crew','me'],'mine');

/* ---- first-visit tips ---- */
R.tip=function(){
  var t=$('#tip');if(!t)return;var off=lsGet('cc-tip-off',false);t.hidden=off;if(off)return;
  paint(t,'<button class="icon x" data-act="tipOff" aria-label="Hide tips">✕</button><h3 class="hand-h">How the cabin works</h3><ol><li>Pick your critter (it’s linked to your account).</li><li>Hop into a car on this page.</li><li>Use the tabs to claim groceries, vote on meals, pack your bag.</li><li>Everything saves and shows up for everyone instantly.</li></ol><p class="fine">Tip: the pencil button (bottom right) adds things fast.</p>');
};
on(['me'],'tip');
ACT.tipOff=function(){lsSet('cc-tip-off',true);mark('tip');};

/* ---- welcome wave for returning visitors ---- */
function welcomeWave(){
  if(!S.me||S.ui.waved)return;S.ui.waved=true;
  var last=lsGet('cc-last',0);lsSet('cc-last',Date.now());
  var w=$('#wave');w.innerHTML=av(S.me)+'<span class="say">'+(last?'Welcome back, '+esc(nm(S.me))+'!':'Hi '+esc(nm(S.me))+'! Welcome to camp!')+'</span>';
  w.classList.add('show');setTimeout(function(){w.classList.remove('show');},4200);
}
on(['me'],'wave');R.wave=function(){if(S.me&&S.loaded.crew)welcomeWave();};

/* ---- a critter wanders along the bottom now and then, leaving paw prints ---- */
function wander(){
  if(reduced()||document.hidden||!$('#overlay').hidden)return;
  var lane=$('#lane'),k=CK[Math.floor(Math.random()*7)],dir=Math.random()<.5?1:-1,w=innerWidth,dur=9000;
  var c=document.createElement('div');c.className='wanderer';c.innerHTML=av(k);c.style.transform='scaleX('+(dir>0?1:-1)+')';lane.appendChild(c);
  var start=performance.now(),lastPrint=0;
  (function step(t){var f=(t-start)/dur;if(f>1){c.remove();return;}var x=dir>0?-60+f*(w+120):w+60-f*(w+120);c.style.left=x+'px';c.style.bottom=(4+Math.abs(Math.sin(f*40))*6)+'px';
    if(t-lastPrint>380){lastPrint=t;var pr=document.createElement('span');pr.className='paw';pr.innerHTML=REACTS.paw;pr.style.left=(x+20)+'px';pr.style.bottom=((Math.floor((t-start)/380)%2)?2:12)+'px';lane.appendChild(pr);setTimeout(pr.remove.bind(pr),2600);}
    requestAnimationFrame(step);})(start);
}
setInterval(wander,46000);setTimeout(wander,9000);

/* ---- "put the cabin on your home screen" (stand-alone site only) ---- */
R.install=function(){
  var el=$('#install');if(!el)return;
  var inApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(!window.CABIN_STANDALONE||inApp||lsGet('cc-install-off',false)){el.hidden=true;return;}
  el.hidden=false;var ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  paint(el,'<img src="icons/icon-192.png" alt="" class="inst-ic"><div><b>Make the Cabin an app on your phone</b><span>'+(window.cabinCanInstall&&cabinCanInstall()?'One tap and it lives on your home screen.':ios?'In Safari, tap the Share button, then \u201cAdd to Home Screen\u201d.':'In your browser menu (\u22ee), tap \u201cAdd to Home screen\u201d or \u201cInstall app\u201d.')+'</span></div>'+(window.cabinCanInstall&&cabinCanInstall()?'<button class="btn sm" onclick="cabinInstall()">Install</button>':'')+'<button class="icon" data-act="instOff" aria-label="Hide">\u2715</button>');
};
on(['me'],'install');
ACT.instOff=function(){lsSet('cc-install-off',true);mark('install');};
