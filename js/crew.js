/* ===== Cabin Crew + Field Guide + Woodland Parking Lot ===== */
R.crew=function(){
  paint('crewGrid',CK.map(function(k){var p=prof(k);
    return '<div class="crew-card" data-k="'+k+'">'+(S.me===k?'<span class="mine">you</span>':'')+
      '<button class="crit" data-act="special" data-k="'+k+'" aria-label="Make '+esc(p.name)+' do their thing">'+av(k,'idle')+'</button>'+
      '<button class="tagname" data-act="guide" data-k="'+k+'" aria-label="Open '+esc(p.name)+'\u2019s field guide"><span class="nm">'+esc(p.name)+'</span><span class="nk">'+esc(p.nick)+'</span></button>'+
      (p.status?'<span class="st">\u201c'+esc(p.status)+'\u201d</span>':(!p.claimed?'<span class="st">not checked in yet</span>':''))+'</div>';}).join(''));
};
on(['crew','online','me'],'crew');

/* ---- field guide ---- */
function openGuide(k){
  var p=prof(k),ed=canEditChar(k)&&p.claimed;S.ui.draft=Object.assign({},p);S.ui.guideK=k;S.ui.taps=0;
  var doc=S.prof[k];
  openModal('<div class="guide"><div class="left"><div id="gPrev">'+av(k,'idle')+'</div><h2>'+esc(p.name)+'</h2><div class="latin">'+esc(LATIN[p.animal]||'')+'</div>'+
    '<p class="hand">'+esc(p.nick)+'</p>'+(p.snack?'<p class="fine">Favourite snack: '+esc(p.snack)+'</p>':'')+(p.bio?'<p>'+esc(p.bio)+'</p>':'')+
    (!p.claimed?'<p class="fine">'+esc(p.name)+' hasn’t checked in yet. Once they open the cabin and pick this critter, they can dress it up here.</p>':'')+
    (S.isOwner&&doc&&doc.id!==S.uid&&k!=='nihith'?'<button class="btn ghost sm" data-act="release" data-k="'+k+'">Release this critter</button>':'')+
    (window.CABIN_STANDALONE&&k==='nihith'&&S.isOwner?'<button class="btn ghost sm" data-act="adminLogout">Log out on this device</button>':'')+
    (doc&&doc.id===S.uid&&(!window.CABIN_STANDALONE||S.isOwner)?'<button class="btn ghost sm" data-act="switchMe">Not me? Switch critter</button>':'')+
    (doc&&doc.id===S.uid&&window.CABIN_STANDALONE?'<button class="btn ghost sm" data-act="moveLink" style="margin-top:6px">Use me on another phone</button>':'')+'</div>'+
    '<div class="right">'+(ed?guideForm(p):'<p class="hand">Field notes</p><p>Status: '+esc(p.status||'(no status yet)')+'</p><p class="fine">Only '+esc(p.name)+' can change this page.</p>')+'</div></div>');
  var big=$('#gPrev');if(big)big.addEventListener('click',function(){S.ui.taps++;if(S.ui.taps>=3){S.ui.taps=0;var a=$('#gPrev .av');a.classList.remove('silly');void a.offsetWidth;a.classList.add('silly');sparks(a,14);}});
}
function guideForm(p){
  return '<form data-form="guide"><label>Animal</label><div class="animals">'+Object.keys(ANIMALS).map(function(a){return '<button type="button" data-act="pickAnimal" data-a="'+a+'" class="'+(a===p.animal?'on':'')+'"><img src="img/'+a+'.png" alt="">'+esc(ANIMALS[a])+'</button>';}).join('')+'</div>'+
    '<label>Nickname<input name="nick" maxlength="40" value="'+esc(p.nick)+'"></label>'+
    '<label>Scarf colour</label><div class="swatches">'+SCARVES.map(function(c){return '<button type="button" data-act="pickScarf" data-c="'+c+'" style="background:'+c+'" class="'+(c===p.scarf?'on':'')+'" aria-label="Scarf '+c+'"></button>';}).join('')+'</div>'+
    '<div class="row" style="margin-top:8px"><label>Hat<select name="hat">'+opts(Object.keys(HATS).map(function(h){return [h,HATS[h]];}),p.hat)+'</select></label>'+
    '<label>Accessory<select name="acc">'+opts(Object.keys(ACCS).map(function(h){return [h,ACCS[h]];}),p.acc)+'</select></label></div>'+
    '<label>Status<input name="status" maxlength="60" placeholder="e.g. already dreaming of hot pot" value="'+esc(p.status)+'"></label>'+
    '<label>Favourite snack<input name="snack" maxlength="40" value="'+esc(p.snack)+'"></label>'+
    '<label>Short bio<textarea name="bio" rows="2" maxlength="200">'+esc(p.bio)+'</textarea></label>'+
    '<button class="btn">Save my field guide page</button></form>';
}
function refreshPreview(){var d=S.ui.draft,k=S.ui.guideK;var keep=S.prof[k];S.prof[k]=Object.assign({},keep||{},{animal:d.animal,scarf:d.scarf,hat:d.hat,acc:d.acc,nick:d.nick});$('#gPrev').innerHTML=av(k,'idle');S.prof[k]=keep;}
FORMS.guide=function(f){
  var k=S.ui.guideK,doc=S.prof[k];if(!doc)return;var d=S.ui.draft;
  var data={animal:d.animal,scarf:d.scarf,nick:f.nick.value.trim()||CREW_BY[k].nick,hat:f.hat.value,acc:f.acc.value,status:f.status.value.trim(),snack:f.snack.value.trim(),bio:f.bio.value.trim()};
  updDoc('crew/'+doc.id,data).then(function(){closeModal();toast('Field guide updated!');cheer(k);if(data.status)feed(nm(k)+' is “'+data.status+'”');});
};
ACT.guide=function(t){openGuide(t.dataset.k);};
ACT.pickAnimal=function(t){S.ui.draft.animal=t.dataset.a;$$('.animals button').forEach(function(b){b.classList.toggle('on',b===t);});refreshPreview();};
ACT.pickScarf=function(t){S.ui.draft.scarf=t.dataset.c;$$('.swatches button').forEach(function(b){b.classList.toggle('on',b===t);});refreshPreview();};
CHG.guideSel=null;
document.addEventListener('change',function(e){var f=e.target.closest('form[data-form="guide"]');if(f&&(e.target.name==='hat'||e.target.name==='acc')){S.ui.draft[e.target.name]=e.target.value;refreshPreview();}});
ACT.release=function(t){var k=t.dataset.k,doc=S.prof[k],back=!!$('#ltCrit');if(!doc)return;ask('Release '+nm(k)+'?','Release',nm(k)+' goes back to the picker so they can pick again. Their outfit and status are cleared.','Cancel').then(function(y){if(!y){if(back)openLeaderTools();return;}if(back)openLeaderTools();serial('crew/'+doc.id,function(){return S.db.doc('crew/'+doc.id).delete();}).then(function(){toast(nm(k)+' released.');}).catch(wErr);});};
ACT.entrance=function(){openEntrance();};
ACT.moveLink=function(){
  var tok=Array.from(crypto.getRandomValues(new Uint8Array(9))).map(function(b){return 'abcdefghijkmnpqrstuvwxyz23456789'[b%32];}).join('');
  updDoc('crew/'+S.uid,{moveToken:tok}).then(function(){
    var link=location.origin+location.pathname+'?move='+S.me+'.'+tok;
    openModal('<h2>Use '+esc(nm(S.me))+' on another phone</h2><p>Open this link on the other phone (or in the home-screen app). Your critter moves there, and this browser goes back to the picker.</p><textarea rows="3" readonly style="font-size:14px">'+esc(link)+'</textarea><div class="row" style="margin-top:8px"><button class="btn" id="mvCopy">Copy link</button></div><p class="fine">The link works once. Make a new one any time.</p>');
    $('#mvCopy').onclick=function(){copyText(link,'Link copied. Open it on your other phone.');};
  });
};
ACT.switchMe=function(){if(!S.uid||!S.me)return;var was=S.me;ask('Leave '+nm(was)+' and pick a different critter?','Switch').then(function(y){if(!y)return;serial('crew/'+S.uid,function(){return S.db.doc('crew/'+S.uid).delete();}).then(function(){S.ui.entranceShown=true;setTimeout(openEntrance,300);}).catch(wErr);});};
ACT.claim=function(t){claim(t.dataset.k);};

/* ---- parking ---- */
function carObj(c){var d=list('cars').find(function(x){return x.id===c;})||{};return Object.assign({id:c},CAR_DEF[c],d);}
function seatMap(){var m={};list('seats').forEach(function(s){if(CREW_BY[s.id]&&s.car&&carObj(s.car).enabled)m[s.id]=s.car;});return m;}
function occupants(c,m){m=m||seatMap();return CK.filter(function(k){return m[k]===c;});}
function mapsLink(car){
  var u='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(DEST)+'&travelmode=driving';
  if(car.start)u+='&origin='+encodeURIComponent(car.start);
  if(car.pickup)u+='&waypoints='+encodeURIComponent(car.pickup);
  return u;
}
function carSvg(car){
  var c=esc(car.color||'#B67555');
  return '<svg viewBox="0 0 320 150" aria-hidden="true"><ellipse cx="163" cy="138" rx="140" ry="9" fill="#203E36" opacity=".15"/>'+
  '<polygon class="hl" points="304,92 420,70 420,124" fill="#ffe7a8" opacity=".55"/>'+
  '<rect x="112" y="12" width="96" height="16" rx="5" fill="#8a6447"/><rect x="118" y="6" width="38" height="12" rx="3" fill="#D7A5A0"/><rect x="160" y="4" width="42" height="14" rx="3" fill="#A9C7CE"/>'+
  '<path d="M18 112Q18 80 50 76L92 38Q102 30 122 30H218Q238 30 252 42L284 76Q308 80 308 106V118Q308 124 302 124H24Q18 124 18 118Z" fill="'+c+'" stroke="#3e2a1e" stroke-width="3"/>'+
  '<path d="M104 30Q160 22 236 34" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>'+
  '<path d="M98 46L122 38H216L244 72H80Z" fill="#e6f1f2" stroke="#3e2a1e" stroke-width="2.5"/>'+
  '<rect class="door" x="160" y="74" width="56" height="44" rx="4" fill="none" stroke="#3e2a1e" stroke-width="2" opacity=".55"/>'+
  '<path d="M30 100H306" stroke="#0002" stroke-width="3"/><ellipse cx="300" cy="92" rx="7" ry="9" fill="#ffe7a8" stroke="#3e2a1e" stroke-width="2"/><rect x="18" y="88" width="10" height="12" rx="3" fill="#c0392b"/>'+
  '<g class="wheel"><circle cx="82" cy="122" r="21" fill="#2b2a26"/><circle cx="82" cy="122" r="9" fill="#cfcfcf"/><rect x="80" y="104" width="4" height="10" fill="#555"/></g>'+
  '<g class="wheel"><circle cx="248" cy="122" r="21" fill="#2b2a26"/><circle cx="248" cy="122" r="9" fill="#cfcfcf"/><rect x="246" y="104" width="4" height="10" fill="#555"/></g></svg>';
}
R.parking=function(){
  var m=seatMap(),unseated=CK.filter(function(k){return !m[k];}),picked=S.ui.picked,anim=S.ui.anim&&Date.now()-S.ui.anim.t<1500?S.ui.anim:null;
  document.body.classList.toggle('picking',!!picked);
  paint('waiting','<div class="lbl">Waiting area '+(unseated.length?'('+unseated.length+' need a ride)':'')+'</div>'+
    (unseated.length?unseated.map(function(k){return '<button class="chip '+(picked===k?'picked':'')+(anim&&anim.k===k&&anim.car===null?' hopout':'')+'" data-drag="'+k+'" aria-pressed="'+(picked===k)+'" aria-label="'+esc(nm(k))+', tap then choose a car">'+av(k)+esc(nm(k))+'</button>';}).join(''):'<span class="hand">Everyone has a seat!</span>'));
  var used=CARS.filter(function(c){return carObj(c).enabled&&occupants(c,m).length;}).length,all=!unseated.length;
  paint('lotSum','<div class="big">'+(all?'All critters accounted for!':unseated.length+' critter'+(unseated.length>1?'s':'')+' still need'+(unseated.length>1?'':'s')+' a ride')+'</div><div>Cars in use: '+used+' of '+CARS.filter(function(c){return carObj(c).enabled;}).length+' available</div><div class="fine">Two cars is the plan; switch on the Backup Buggy if needed.</div>');
  $('.lot').classList.toggle('ready',all);
  paint('cars',CARS.map(function(c){
    var car=carObj(c),occ=occupants(c,m),cap=+car.capacity||5,full=occ.length>=cap,bounce=anim&&anim.car===c;
    return '<div class="car '+(car.enabled?'':'off ')+(bounce?'bounce':'')+'" data-drop="'+c+'" data-car="'+c+'">'+
      '<div class="row" style="justify-content:space-between"><span class="sign">'+esc(car.name)+'</span><label class="chk"><input type="checkbox" data-carf="enabled" data-car="'+c+'" '+(car.enabled?'checked':'')+'> Use this car</label></div>'+
      '<div class="car-art">'+carSvg(car)+'<div class="seats">'+occ.map(function(k){return '<button class="pas '+(bounce&&anim.k===k?'hopin':'')+'" data-act="unseat" data-k="'+k+'" data-drag="'+k+'" title="'+esc(nm(k))+(car.driver===k?' (driver)':'')+' — tap to hop out">'+av(k)+'</button>';}).join('')+'</div></div>'+
      (!car.enabled?'<p class="fine">Parked for now. Tick “Use this car” to bring it along.</p>':
      '<div class="row wrap" style="justify-content:space-between"><span class="cnt">'+occ.length+'/'+cap+' critters</span>'+(full?'<span class="full">Full! Not even room for a snack.</span>':'')+
      '<button class="btn sm drop-here" data-act="seatHere" data-car="'+c+'">Seat '+esc(picked?nm(picked):'')+' here</button></div>'+
      (occ.length?'':'<p class="hand" style="margin:4px 0">'+EMPTY.car+'</p>')+
      '<label class="fine">Driver <select data-carf="driver" data-car="'+c+'">'+opts(occ.map(function(k){return [k,nm(k)];}),car.driver,occ.length?'Who’s driving?':'Seat someone first')+'</select></label>'+
      '<details data-keep="car-'+c+'" '+(S.open.has('car-'+c)?'open':'')+'><summary>Trip details</summary><div class="fields">'+
        fld(c,'name','Car name',car.name,'full-w')+fld(c,'capacity','Seats (incl. driver)',car.capacity,'','number')+fld(c,'color','Colour',car.color,'','color')+
        fld(c,'start','Starting from',car.start,'full-w')+fld(c,'pickup','Pickup stop(s)',car.pickup,'full-w')+
        fld(c,'depart','Leave at (estimate)',car.depart,'','time')+fld(c,'arrive','Arrive at (estimate)',car.arrive,'','time')+
        fld(c,'luggage','Luggage space notes',car.luggage,'full-w')+fld(c,'groceries','Grocery / cooler notes',car.groceries,'full-w')+fld(c,'navlink','Custom navigation link',car.navlink,'full-w','url')+
      '</div></details>'+
      '<p class="fine" style="margin:6px 0 0"><a href="'+esc(safeUrl(car.navlink)||mapsLink(car))+'" target="_blank" rel="noopener">Open route in Google Maps</a>'+(car.depart?' · leaving ~'+esc(car.depart):'')+(car.arrive?' · arriving ~'+esc(car.arrive):'')+'</p>')+
    '</div>';}).join('')+(all?'<p class="ready-banner" style="grid-column:1/-1">All critters accounted for! Ready for the road!</p>':''));
};
function fld(c,f,label,val,cls,type){
  if(type==='color')return '<label class="'+cls+'">'+label+'<select data-carf="color" data-car="'+c+'">'+opts(SCARVES.map(function(x){return [x,x];}),val)+'</select></label>';
  return '<label class="'+(cls||'')+'">'+label+'<input data-carf="'+f+'" data-car="'+c+'" type="'+(type||'text')+'" '+(type==='number'?'min="2" max="8"':'maxlength="120"')+' value="'+esc(val==null?'':val)+'"></label>';
}
on(['seats','cars','crew','online','me'],'parking');
document.addEventListener('change',function(e){
  var t=e.target;if(!t.dataset||!t.dataset.carf)return;var c=t.dataset.car,f=t.dataset.carf,v=t.type==='checkbox'?t.checked:t.value.trim();
  if(f==='capacity'){v=Math.max(2,Math.min(8,parseInt(v,10)||5));if(v<occupants(c).length){toast('Hop a critter out first: '+occupants(c).length+' are already inside.');R.parking();return;}}
  if(f==='navlink'&&v&&!safeUrl(v)){toast('Links need to start with https://');return;}
  if(f==='enabled'&&!v&&occupants(c).length){toast('Everyone in that car hops back to the waiting area.');occupants(c).forEach(function(k){setDoc('seats/'+k,{car:null,by:S.me,ts:Date.now()});});}
  var patch={};patch[f]=v;mergeDoc('cars/'+c,patch).then(function(){if(f==='driver'&&v)feed(nm(v)+' is driving '+carObj(c).name+'.');});
});
function assignSeat(k,c){
  if(!ready2write())return;var m=seatMap(),cur=m[k]||null;
  if(c===cur)return;
  if(c){var car=carObj(c);if(!car.enabled){toast('Switch on '+car.name+' first.');return;}
    if(occupants(c,m).length>=(+car.capacity||5)){toast(car.name+' is full! Not even room for a snack.');var el=$('.car[data-car="'+c+'"]');if(el){el.classList.remove('bounce');void el.offsetWidth;el.classList.add('bounce');}return;}}
  if(cur&&carObj(cur).driver===k)mergeDoc('cars/'+cur,{driver:''});
  S.ui.anim={k:k,car:c,t:Date.now()};S.ui.picked=null;
  setDoc('seats/'+k,{car:c,by:S.me,ts:Date.now()}).then(function(){
    if(c){feed(nm(k)+' hopped into '+carObj(c).name+'.');var el=$('.car[data-car="'+c+'"] .car-art');if(el)sparks(el,8,'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff" stroke="#cfdde3"/></svg>');}
    else feed(nm(k)+' hopped out to the waiting area.');
    var all=CK.every(function(x){return seatMap()[x];});if(all&&c)setTimeout(function(){celebrate('All critters accounted for! Ready for the road!');},500);
  });
  mark('parking');
}
ACT.unseat=function(t){if(S.ui.dragged){S.ui.dragged=false;return;}assignSeat(t.dataset.k,null);};
ACT.seatHere=function(t){if(S.ui.picked)assignSeat(S.ui.picked,t.dataset.car);};
/* pointer drag + tap-to-pick */
(function(){
  var st=null,ghost=null,overEl=null;
  document.addEventListener('pointerdown',function(e){var t=e.target.closest('[data-drag]');if(!t||e.button>0)return;st={k:t.dataset.drag,x:e.clientX,y:e.clientY,el:t,moved:false};});
  document.addEventListener('pointermove',function(e){
    if(!st)return;
    if(!st.moved&&Math.hypot(e.clientX-st.x,e.clientY-st.y)>8){st.moved=true;ghost=document.createElement('div');ghost.className='ghost-drag';ghost.innerHTML=av(st.k);document.body.appendChild(ghost);try{st.el.setPointerCapture(e.pointerId);}catch(_){}}
    if(st.moved){e.preventDefault();ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';var under=document.elementFromPoint(e.clientX,e.clientY),d=under&&under.closest('[data-drop]');if(d!==overEl){if(overEl)overEl.classList.remove('over');overEl=d;if(d)d.classList.add('over');}}
  });
  document.addEventListener('pointerup',function(e){
    if(!st)return;var s=st;st=null;
    if(overEl)overEl.classList.remove('over');
    if(s.moved){ghost.remove();ghost=null;S.ui.dragged=true;setTimeout(function(){S.ui.dragged=false;},50);var d=overEl;overEl=null;if(d)assignSeat(s.k,d.dataset.drop==='wait'?null:d.dataset.drop);return;}
    if(s.el.classList.contains('chip')){S.ui.picked=S.ui.picked===s.k?null:s.k;mark('parking');if(S.ui.picked)toast('Now tap “Seat '+nm(s.k)+' here” on a car.');}
  });
  document.addEventListener('pointercancel',function(){if(ghost)ghost.remove();ghost=null;st=null;if(overEl)overEl.classList.remove('over');overEl=null;});
  document.addEventListener('keydown',function(e){var t=e.target;if(t.classList&&t.classList.contains('chip')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();S.ui.picked=S.ui.picked===t.dataset.drag?null:t.dataset.drag;mark('parking');}});
})();
