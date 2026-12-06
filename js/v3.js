/* ===== v3: special moves, aurora, parallax, snowballs, campfire, mobile nav, swipe ===== */
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms||12);}catch(e){}}

/* ---- every critter has a special move ---- */
var MOVES={
  fox:{c:'spin',say:'What’s for snacks?',fx:'star'},
  stoat:{c:'zoom',say:'Happy camper reporting!',fx:'snow'},
  rabbit:{c:'superhop',say:'Cuddle pile, anyone?',fx:'heart'},
  beaver:{c:'chomp',say:'LET’S GOOOO!',fx:'chip'},
  bear:{c:'hug',say:'Honey? Did someone say honey?',fx:'heart'},
  raccoon:{c:'sneak',say:'I didn’t take anything…',fx:'snack'},
  otter:{c:'backflip',say:'Just floatin’.',fx:'bubble'},
  _:{c:'wiggle',say:'Hi friend!',fx:'star'}
};
var FXSVG={
  star:REACTS.star,heart:REACTS.heart,
  snow:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff" stroke="#cfdde3"/></svg>',
  chip:'<svg viewBox="0 0 10 10"><rect x="2" y="3" width="6" height="4" rx="1" fill="#BD946C" transform="rotate(20 5 5)"/></svg>',
  bubble:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#A9C7CE66" stroke="#fff" stroke-width="1"/></svg>',
  snack:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#E7C88E" stroke="#a6801e"/><circle cx="4" cy="4" r="1" fill="#654735"/><circle cx="6.5" cy="6" r="1" fill="#654735"/></svg>'
};
function specialMove(k,el){
  var p=prof(k),m=MOVES[p.animal]||MOVES._,a=el.querySelector('.av')||el;
  ['spin','zoom','superhop','chomp','hug','sneak','backflip','wiggle'].forEach(function(c){a.classList.remove('sp-'+c);});void a.offsetWidth;a.classList.add('sp-'+m.c);
  setTimeout(function(){a.classList.remove('sp-'+m.c);},1500);
  if(m.fx==='heart'||m.fx==='bubble')floaties(a,FXSVG[m.fx],7);else sparks(a,12,FXSVG[m.fx]);
  var card=el.closest('.crew-card');if(card){var old=card.querySelector('.bubble');if(old)old.remove();var b=document.createElement('span');b.className='bubble big';b.textContent=(S.prof[k]&&S.prof[k].status&&Math.random()<.4)?S.prof[k].status:m.say;card.appendChild(b);setTimeout(function(){b.remove();},2500);}
  buzz(15);
}
ACT.special=function(t){specialMove(t.dataset.k,t);};

/* ---- northern lights + parallax ---- */
function initAurora(){
  var svg=$('.scene');if(!svg)return;var ns='http://www.w3.org/2000/svg';
  var defs=svg.querySelector('defs');defs.insertAdjacentHTML('beforeend','<filter id="aurBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter><linearGradient id="aurG" x1="0" x2="1"><stop offset="0" stop-color="#7CF2C2" stop-opacity="0"/><stop offset=".3" stop-color="#7CF2C2" stop-opacity=".55"/><stop offset=".6" stop-color="#9BD7FF" stop-opacity=".45"/><stop offset=".85" stop-color="#C8A6FF" stop-opacity=".4"/><stop offset="1" stop-color="#C8A6FF" stop-opacity="0"/></linearGradient>');
  var g=document.createElementNS(ns,'g');g.setAttribute('id','aurora');g.setAttribute('filter','url(#aurBlur)');
  g.innerHTML='<path class="aur a1" d="M-100 150 C150 60 350 200 600 110 S1000 40 1300 140" stroke="url(#aurG)" stroke-width="46" fill="none"/><path class="aur a2" d="M-100 200 C200 120 420 230 700 150 S1050 100 1300 190" stroke="url(#aurG)" stroke-width="30" fill="none"/><path class="aur a3" d="M-100 100 C250 40 500 140 800 70 S1100 30 1300 90" stroke="url(#aurG)" stroke-width="22" fill="none"/>';
  var stars=$('#stars');stars.parentNode.insertBefore(g,stars.nextSibling);
  var layers=[[$('#stars'),.35],[$('#aurora'),.28],[$('.trees-back'),.18]];
  var ticking=false;
  addEventListener('scroll',function(){if(ticking||reduced()||S.tab!=='home')return;ticking=true;requestAnimationFrame(function(){var y=Math.min(scrollY,700);layers.forEach(function(l){if(l[0])l[0].style.transform='translateY('+(y*l[1])+'px)';});ticking=false;});},{passive:true});
}

/* ---- snowball fight on the hero ---- */
function initSnowballs(){
  var hero=$('.hero');
  hero.addEventListener('click',function(e){
    if(reduced()||e.target.closest('button,a,input,.tree,.win,#chimney,.countdown,.me-chip'))return;
    var r=hero.getBoundingClientRect(),sx=r.width/2+(Math.random()*200-100),sy=r.height+20,ex=e.clientX-r.left,ey=e.clientY-r.top;
    var b=document.createElement('div');b.className='snowball';hero.appendChild(b);
    var midY=Math.min(sy,ey)-120;
    var anim=b.animate([{transform:'translate('+sx+'px,'+sy+'px) scale(1.4)'},{transform:'translate('+((sx+ex)/2)+'px,'+midY+'px) scale(1)'},{transform:'translate('+ex+'px,'+ey+'px) scale(.7)'}],{duration:620,easing:'cubic-bezier(.3,.6,.6,1)'});
    anim.onfinish=function(){b.remove();var s=document.createElement('div');s.className='splat';s.style.left=ex+'px';s.style.top=ey+'px';hero.appendChild(s);setTimeout(function(){s.remove();},900);sparks(s,8,FXSVG.snow);buzz(8);
      S.ui.balls=(S.ui.balls||0)+1;if(S.ui.balls===10)toast('Snowball champion! 10 throws. The trees surrender.');};
  });
}

/* ---- campfire + marshmallow toasting (footer) ---- */
var TOAST=[['#FFFFFF','Raw. Bold choice.'],['#F6DFA8','Lightly golden. Respectable.'],['#D9A25E','Perfectly toasty!'],['#9A5A2A','Crispy and caramel-y.'],['#2B1E18','Oops. Charcoal. Here’s a fresh one.']];
function initCampfire(){
  var el=$('#campfire');if(!el)return;S.ui.mm=0;
  el.innerHTML='<svg viewBox="0 0 200 130" role="img" aria-label="Campfire with a marshmallow on a stick"><ellipse cx="100" cy="118" rx="70" ry="8" fill="#0003"/>'+
    '<g class="flames"><path class="fl f1" d="M100 112c-24 0-30-20-18-38 6 10 12 10 10-6 14 8 24 22 22 34 4-4 6-10 4-16 10 10 8 26-18 26z" fill="#F29F45"/><path class="fl f2" d="M100 112c-14 0-18-12-10-24 4 6 8 6 6-4 10 6 14 14 14 20 2-2 4-6 2-10 6 8 4 18-12 18z" fill="#FFD36B"/></g>'+
    '<rect x="60" y="106" width="80" height="10" rx="5" fill="#654735" transform="rotate(-10 100 111)"/><rect x="60" y="106" width="80" height="10" rx="5" fill="#7d5a40" transform="rotate(12 100 111)"/>'+
    '<line x1="190" y1="30" x2="118" y2="62" stroke="#8a6447" stroke-width="4" stroke-linecap="round"/><g id="mm" style="cursor:pointer"><rect x="100" y="56" width="22" height="18" rx="6" transform="rotate(-24 111 65)" fill="#FFFFFF" stroke="#d9cbb5" stroke-width="2"/></g>'+
    '<g class="embers"><circle cx="92" cy="70" r="2" fill="#FFD36B"/><circle cx="108" cy="64" r="1.6" fill="#F29F45"/><circle cx="100" cy="60" r="1.4" fill="#FFD36B"/></g></svg><p class="fine">Tap the marshmallow to toast it.</p>';
  $('#mm').addEventListener('click',function(e){S.ui.mm=(S.ui.mm+1)%TOAST.length;var t=TOAST[S.ui.mm];$('#mm rect').setAttribute('fill',t[0]);toast(t[1]);buzz(10);
    if(S.ui.mm===4){sparks(e.currentTarget,10,'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#777"/></svg>');setTimeout(function(){S.ui.mm=0;$('#mm rect').setAttribute('fill','#FFFFFF');},1600);}else sparks(e.currentTarget,5,REACTS.star);});
}

/* ---- phone bottom bar + "More" sheet ---- */
var MAIN_TABS=['home','chat','groceries','kitchen'];
var TAB_META={home:['cabin','Home'],chat:['envelope','Chat'],groceries:['basket','Groceries'],kitchen:['hotpot','Kitchen'],plans:['map','Plans'],fun:['controller','Fun'],packing:['backpack','Packing'],money:['receipt','Money'],memories:['camera','Memories'],info:['signpost','Info']};
function initBottomNav(){
  var nav=document.createElement('nav');nav.className='bnav';nav.setAttribute('aria-label','Cabin rooms');
  nav.innerHTML=MAIN_TABS.map(function(t){return '<a href="#'+t+'" data-tab="'+t+'" class="bn"><span class="me"></span><img src="img/'+TAB_META[t][0]+'.png" alt=""><span class="lb">'+TAB_META[t][1]+'</span><b class="badge"></b></a>';}).join('')+
    '<button class="bn more" data-act="moreSheet" aria-haspopup="true"><span class="me"></span><span class="dots"><i></i><i></i><i></i></span><span class="lb">More</span><b class="badge"></b></button>';
  document.body.appendChild(nav);
  var sh=document.createElement('div');sh.className='more-sheet';sh.id='moreSheet';sh.hidden=true;
  sh.innerHTML='<div class="sheet-card"><div class="grab"></div><h3>Where to, critter?</h3><div class="sheet-grid">'+TABS.filter(function(t){return MAIN_TABS.indexOf(t)<0;}).map(function(t){return '<a href="#'+t+'" data-tab="'+t+'" class="st-tile"><img src="img/'+TAB_META[t][0]+'.png" alt=""><span>'+TAB_META[t][1]+'</span><b class="badge"></b></a>';}).join('')+'</div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click',function(e){if(e.target===sh||e.target.closest('a'))closeSheet();});
}
function closeSheet(){var s=$('#moreSheet');if(s&&!s.hidden){s.classList.remove('open');setTimeout(function(){s.hidden=true;},250);}}
ACT.moreSheet=function(){var s=$('#moreSheet');s.hidden=false;void s.offsetWidth;s.classList.add('open');buzz(8);};
R.bnav=function(){
  var t=S.tab,inMain=MAIN_TABS.indexOf(t)>=0;
  $$('.bnav .bn').forEach(function(b){var on=b.classList.contains('more')?!inMain:b.dataset.tab===t;b.classList.toggle('on',on);var me=b.querySelector('.me');me.innerHTML=on?av(S.me||'nihith'):'';});
  var mb=$('.bnav .more .badge');if(mb){var n=TABS.filter(function(x){return MAIN_TABS.indexOf(x)<0;}).map(function(x){var e=$('.tabtag[data-tab="'+x+'"] .badge');return e&&e.textContent&&!e.classList.contains('soft')&&!e.classList.contains('ok');}).filter(Boolean).length;mb.textContent=n?'!':'';}
};
on(['me','crew'],'bnav');

/* ---- swipe left/right between tabs on phones ---- */
function initSwipe(){
  var sx=0,sy=0,ok=false;
  document.addEventListener('touchstart',function(e){var t=e.target;ok=!t.closest('input,textarea,select,.string-scroll,.luggage-row,.tab-row,.chip,[data-drag],.modal,.more-sheet,.wheelwrap,.cork .notes .ballot');var p=e.touches[0];sx=p.clientX;sy=p.clientY;},{passive:true});
  document.addEventListener('touchend',function(e){if(!ok||innerWidth>760)return;var p=e.changedTouches[0],dx=p.clientX-sx,dy=p.clientY-sy;if(Math.abs(dx)>80&&Math.abs(dy)<45){var i=TABS.indexOf(S.tab)+(dx<0?1:-1);if(i>=0&&i<TABS.length){goTab(TABS[i]);buzz(8);}}},{passive:true});
}

/* ---- composer opens up when you start a note ---- */
function initComposer(){
  var c=$('#composer');c.classList.add('collapsed');
  c.addEventListener('focusin',function(){c.classList.remove('collapsed');});
  document.addEventListener('click',function(e){if(!c.contains(e.target)&&!$('#postText').value.trim()&&S.ui.postKind==='note')c.classList.add('collapsed');});
}
