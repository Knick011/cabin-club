/* ===== Receipt Book, Photos & Guestbook, Cabin Info ===== */
function todayStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function initMoney(){
  S.ui.split='equal';
  $('#expCat').innerHTML=opts(EXP_CATS,'Groceries');
  $('[data-form="expense"] [name=date]').value=todayStr();
  $('#expAmong').innerHTML=CREW.map(function(c){return '<label>'+'<input type="checkbox" name="among" value="'+c.k+'" checked>'+av(c.k)+esc(c.name)+'</label>';}).join('');
  $('#expSplit').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.split=b.dataset.s;$$('#expSplit button').forEach(function(x){x.classList.toggle('on',x===b);});customRows();});
  $('#expAmong').addEventListener('change',customRows);
  $('[data-form="expense"] [name=rcpt]').addEventListener('change',function(e){$('#rcptName').textContent=e.target.files[0]?e.target.files[0].name:'';});
  $('#photoForm [name=file]').addEventListener('change',function(e){$('#photoName').textContent=e.target.files[0]?e.target.files[0].name:'';});
  $('#quoteWho').innerHTML=crewOpts('','Who said it?');
}
function customRows(){
  var box=$('#expCustom'),on=S.ui.split==='custom';box.hidden=!on;if(!on)return;
  var ks=$$('#expAmong input:checked').map(function(i){return i.value;}),old={};$$('#expCustom input').forEach(function(i){old[i.dataset.k]=i.value;});
  box.innerHTML=ks.map(function(k){return '<div class="custom-row">'+av(k)+'<span style="width:60px">'+esc(nm(k))+'</span><input data-k="'+k+'" inputmode="decimal" placeholder="$0.00" value="'+esc(old[k]||'')+'" aria-label="'+esc(nm(k))+' owes"></div>';}).join('');
}
R.expForm=function(){var s=$('#expPaid');if(!s.options.length||s._me!==S.me){s.innerHTML=crewOpts(S.me||'');s._me=S.me;}};
on(['me'],'expForm');
FORMS.expense=function(f){
  var amt=num(f.amt.value),among=$$('#expAmong input:checked').map(function(i){return i.value;}),custom={};
  if(!(amt>0)){toast('Enter an amount above $0.');return;}
  if(!f.paid.value){toast('Who paid?');return;}
  if(!among.length){toast('Pick at least one critter to share it.');return;}
  if(S.ui.split==='custom'){var sum=0;$$('#expCustom input').forEach(function(i){var v=num(i.value);custom[i.dataset.k]=v;sum+=v;});if(Math.abs(sum-amt)>0.01){toast('Custom amounts add up to '+money(sum)+', not '+money(amt)+'.');return;}}
  var btn=f.querySelector('button:not([type=button])');btn.disabled=true;
  upload(f.rcpt.files[0]).then(function(id){return addDoc('expenses',{desc:f.desc.value.trim(),amt:Math.round(amt*100)/100,paid:f.paid.value,date:f.date.value,cat:f.cat.value,among:among,split:S.ui.split,custom:S.ui.split==='custom'?custom:{},receipt:id||''});})
  .then(function(){feed(nm(f.paid.value)+' paid '+money(amt)+' for '+f.desc.value.trim()+'.');f.desc.value='';f.amt.value='';f.rcpt.value='';$('#rcptName').textContent='';customRows();}).catch(function(){}).then(function(){btn.disabled=false;});
};
function balances(){
  var net={};CK.forEach(function(k){net[k]=0;});
  list('expenses').forEach(function(e){var a=+e.amt||0;if(net[e.paid]!=null)net[e.paid]+=a;var am=(e.among||[]).filter(function(k){return net[k]!=null;});
    if(e.split==='custom')am.forEach(function(k){net[k]-=(+((e.custom||{})[k])||0);});else am.forEach(function(k){net[k]-=a/am.length;});});
  list('settles').forEach(function(s){if(net[s.from]!=null)net[s.from]+=(+s.amt||0);if(net[s.to]!=null)net[s.to]-=(+s.amt||0);});
  return net;
}
R.money=function(){
  var net=balances(),ex=list('expenses').slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))||b.ts-a.ts;});
  var total=ex.reduce(function(s,e){return s+(+e.amt||0);},0);
  paint('balances','<p class="fine">Trip total so far: <b>'+money(total)+'</b></p>'+CREW.map(function(c){var v=Math.round(net[c.k]*100)/100;return '<div class="bal">'+av(c.k)+esc(c.name)+'<b class="'+(v>0.004?'pos':v<-0.004?'neg':'')+'">'+(v>0.004?'is owed '+money(v):v<-0.004?'owes '+money(-v):'all square')+'</b></div>';}).join(''));
  var cr=[],db=[];CK.forEach(function(k){var v=Math.round(net[k]*100)/100;if(v>0.004)cr.push([k,v]);else if(v<-0.004)db.push([k,-v]);});
  cr.sort(function(a,b){return b[1]-a[1];});db.sort(function(a,b){return b[1]-a[1];});var tr=[],i=0,j=0;
  while(i<db.length&&j<cr.length){var x=Math.min(db[i][1],cr[j][1]);tr.push([db[i][0],cr[j][0],Math.round(x*100)/100]);db[i][1]-=x;cr[j][1]-=x;if(db[i][1]<0.005)i++;if(cr[j][1]<0.005)j++;}
  S.ui.settleTr=tr;
  paint('settle',tr.length?tr.map(function(t){return '<div class="settle-row">'+av(t[0])+esc(nm(t[0]))+' pays '+av(t[1])+esc(nm(t[1]))+' <b>'+money(t[2])+'</b><span class="settle-acts"><button class="btn sm ghost" data-act="copyPay" data-f="'+t[0]+'" data-t="'+t[1]+'" data-a="'+t[2]+'">Copy</button><button class="btn sm ghost" data-act="settle" data-f="'+t[0]+'" data-t="'+t[1]+'" data-a="'+t[2]+'">Mark paid</button></span></div>';}).join('')+'<button class="btn sm" data-act="copySettle" style="margin-top:8px">Copy the whole list</button>':'<p class="hand">Everyone’s square. Beautiful.</p>');
  paint('expList',ex.length?ex.map(function(e){var share=e.split==='custom'?'custom split':'split '+(e.among||[]).length+' ways';
    return '<div class="rcpt" style="--r:'+rot(e.id,1.5)+'"><h5>'+esc(e.desc)+'</h5><div class="fine">'+esc(e.date||'')+' · '+esc(e.cat||'')+'</div><div class="amt">'+money(e.amt)+'</div><div>Paid by '+esc(nm(e.paid))+'</div><div class="fine">'+share+': '+(e.among||[]).map(nm).map(esc).join(', ')+'</div>'+
      (e.receipt?'<a href="'+esc(blobSrc(e.receipt))+'" target="_blank" rel="noopener"><img src="'+esc(blobSrc(e.receipt))+'" alt="Receipt photo" loading="lazy"></a>':'')+
      '<div class="row" style="justify-content:space-between"><span>added by '+esc(nm(e.by))+'</span>'+((e.by===S.me||S.isOwner)?'<button class="icon" data-act="expDel" data-id="'+e.id+'" aria-label="Delete receipt">✕</button>':'')+'</div></div>';}).join(''):'<div class="empty" style="grid-column:1/-1;color:#fbf7ee"><img src="img/receipt.png" alt="">'+EMPTY.exp+'</div>');
  var st=list('settles').slice().sort(function(a,b){return b.ts-a.ts;});
  paint('settleHist',st.length?st.map(function(s){return '<div class="settle-row">'+av(s.from)+esc(nm(s.from))+' paid '+av(s.to)+esc(nm(s.to))+' <b>'+money(s.amt)+'</b> <span class="fine">'+ago(s.ts)+' · logged by '+esc(nm(s.by))+'</span><button class="icon" data-act="setDel" data-id="'+s.id+'" aria-label="Remove">✕</button></div>';}).join(''):'<p class="fine">No payments recorded yet.</p>');
};
on(['expenses','settles','crew','me'],'money');
ACT.settle=function(t){var a=+t.dataset.a;ask(nm(t.dataset.f)+' paid '+nm(t.dataset.t)+' '+money(a)+'?','Yes, record it').then(function(y){if(y)addDoc('settles',{from:t.dataset.f,to:t.dataset.t,amt:a}).then(function(){feed(nm(t.dataset.f)+' settled up with '+nm(t.dataset.t)+'.');sparks(t,8);});});};
ACT.expDel=function(t){delDoc('expenses',t.dataset.id,'Receipt',{confirm:'Delete receipt'});};
ACT.setDel=function(t){delDoc('settles',t.dataset.id,'Payment',{confirm:'Remove payment'});};

/* ---- photos & guestbook ---- */
FORMS.photo=function(f){
  var file=f.file.files[0];if(!file){toast('Choose a photo first.');return;}
  var btn=f.querySelector('button');btn.disabled=true;
  upload(file).then(function(id){return addDoc('photos',{asset:id,caption:f.caption.value.trim(),reacts:{}});}).then(function(){feed(nm(S.me)+' pinned a photo to the string.');f.reset();$('#photoName').textContent='';}).catch(function(){}).then(function(){btn.disabled=false;});
};
R.photos=function(){
  $('#photoForm').hidden=!S.assets&&!!S.db;
  var ps=list('photos').slice().sort(function(a,b){return b.ts-a.ts;});
  paint('polaroids',ps.length?ps.map(function(p){var hs=cnt((p.reacts||{}).heart),mine=p.reacts&&p.reacts.heart&&p.reacts.heart[S.me];
    return '<figure class="pola" style="--r:'+rot(p.id,4)+';animation-delay:-'+(Math.abs(parseFloat(rot(p.id,3))))+'s"><img src="'+esc(blobSrc(p.asset))+'" alt="'+esc(p.caption||'Photo')+'" loading="lazy"><p>'+esc(p.caption||'')+'</p><div class="row" style="justify-content:space-between"><span>'+esc(nm(p.by))+'</span><span><button class="rx'+(mine?' mine':'')+'" data-act="photoHeart" data-id="'+p.id+'">'+REACTS.heart+(hs||'')+'</button>'+'<button class="icon" data-act="savePhoto" data-id="'+p.id+'" aria-label="Save photo">Save</button>'+((p.by===S.me||S.isOwner)?'<button class="icon" data-act="photoDel" data-id="'+p.id+'" aria-label="Remove photo">✕</button>':'')+'</span></div></figure>';}).join(''):'<div class="empty" style="color:#fbf7ee;width:100%"><img src="img/camera.png" alt="">'+EMPTY.photos+(S.db&&!S.assets&&!window.CABIN_STANDALONE?' (Photo uploads need editor access.)':'')+'</div>');
};
on(['photos','me'],'photos');
ACT.photoHeart=function(t){if(!S.me){openEntrance();return;}var p=list('photos').find(function(x){return x.id===t.dataset.id;}),v={heart:{}};v.heart[S.me]=!(p.reacts&&p.reacts.heart&&p.reacts.heart[S.me]);updDoc('photos/'+p.id,{reacts:v});if(v.heart[S.me])floaties(t,REACTS.heart,5);};
ACT.photoDel=function(t){delDoc('photos',t.dataset.id,'Photo',{confirm:'Remove photo'});};
FORMS.guest=function(f){var kind=f.kind.value;addDoc('guest',{kind:kind,text:f.text.value.trim(),who:kind==='quote'?f.who.value:''}).then(function(){feed(nm(S.me)+(kind==='quote'?' saved a quote of the weekend.':kind==='memory'?' added a favourite memory.':' signed the guestbook.'));f.text.value='';});};
R.guest=function(){
  var g=list('guest').slice().sort(function(a,b){return b.ts-a.ts;}),q=g.find(function(x){return x.kind==='quote';});
  paint('quoteCard','<h3>Quote of the Weekend</h3>'+(q?'<blockquote>“'+esc(q.text)+'”</blockquote><div class="by">'+(q.who?av(q.who)+'— '+esc(nm(q.who)):'— a mysterious critter')+'</div>':'<blockquote>“Nobody has said anything ridiculous yet.”</blockquote><div class="by">— the cabin, for now</div>'));
  var lbl={msg:'Guestbook',quote:'Quote',memory:'Memory'};
  paint('guestList',g.length?g.map(function(x){return '<div class="gentry">'+(x.by?av(x.by):'')+'<div class="tx"><span class="k">'+lbl[x.kind]+'</span><br>'+(x.kind==='quote'?'“'+esc(x.text)+'”'+(x.who?' — '+esc(nm(x.who)):''):esc(x.text))+'</div>'+((x.by===S.me||S.isOwner)?'<button class="icon" data-act="guestDel" data-id="'+x.id+'" aria-label="Remove">✕</button>':'')+'</div>';}).join(''):'<p class="hand">'+EMPTY.guest+'</p>');
};
on(['guest','crew','me'],'guest');
ACT.guestDel=function(t){delDoc('guest',t.dataset.id,'Entry');};

/* ---- cabin info ---- */
var REMINDERS=['Confirm with the host whether December bonfires are allowed.','Check road and weather conditions before leaving.','Make sure every car has suitable winter tires.','Keep frozen hot-pot food chilled in a cooler with ice packs.','Follow the host’s fireplace and firepit instructions.','Double-check the cabin’s actual equipment and amenities (hot-pot burner? pots? board games?).'];
R.info=function(){
  var i=cfg('info');
  function inp(f,ph){return '<input data-info="'+f+'" value="'+esc(i[f]||'')+'" placeholder="'+esc(ph)+'" maxlength="200" aria-label="'+esc(ph)+'">';}
  paint('infoPost',
    '<div class="plank"><h4>The cabin</h4><p>Elderado A-Frame Chalet<br>'+esc(DEST)+', Canada</p><p><a href="https://www.airbnb.ca/rooms/1305779435940296198" target="_blank" rel="noopener">Airbnb listing</a> · <a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(DEST)+'" target="_blank" rel="noopener">Map</a></p></div>'+
    '<div class="plank"><h4>Dates</h4><p>Fri Dec 18 → Sun Dec 20, 2026</p>'+inp('checkin','Check-in time (not confirmed yet)')+inp('checkout','Checkout time (not confirmed yet)')+'</div>'+
    '<div class="plank"><h4>Parking</h4>'+inp('parking','Parking details (not confirmed yet)')+'</div>'+
    '<div class="plank"><h4>Wi-Fi</h4>'+inp('wifi','Network name, if the host shares it')+'<p class="fine">Please don’t post door or lockbox codes here.</p></div>'+
    '<div class="plank"><h4>Host rules</h4>'+inp('rules','e.g. quiet hours, garbage, firepit rules')+'</div>'+
    '<div class="plank"><h4>Nearby groceries</h4><p>Foodland (Markdale) · or shop before you leave: Costco, Nations Fresh Foods (Hamilton)</p></div>'+
    '<div class="plank"><h4>Roads &amp; weather</h4><p><a href="https://511on.ca/roadconditions" target="_blank" rel="noopener">Ontario 511 road conditions</a> · <a href="https://weather.gc.ca" target="_blank" rel="noopener">Environment Canada weather</a></p></div>'+
    '<div class="plank"><h4>Emergency</h4><p>Emergency: <b>911</b> · Health811 nurse line: <b>811</b> · <a href="https://www.google.com/maps/search/hospital+near+Berkeley+Ontario" target="_blank" rel="noopener">Nearest hospital</a></p></div>');
  var rooms=cfg('sleep').rooms||{},ids=Object.keys(rooms).filter(function(id){return rooms[id]&&rooms[id].name;}).sort(function(a,b){return (rooms[a].o||0)-(rooms[b].o||0);});
  var placed=new Set();ids.forEach(function(id){(rooms[id].who||[]).forEach(function(k){placed.add(k);});});
  paint('sleep','<p class="fine">Add the rooms once you know the cabin layout, then tuck critters in.</p>'+ids.map(function(id){var r=rooms[id],w=r.who||[];
    return '<div class="room"><header>'+esc(r.name)+(r.beds?' <span class="fine">· '+esc(r.beds)+'</span>':'')+'<button class="icon" data-act="roomDel" data-id="'+id+'" aria-label="Remove room" style="margin-left:auto">✕</button></header><div class="whos">'+w.map(function(k){return '<button class="icon" data-act="roomOut" data-id="'+id+'" data-k="'+k+'" title="Move '+esc(nm(k))+' out">'+av(k)+'</button>';}).join('')+
      '<select data-room="'+id+'" aria-label="Add critter to '+esc(r.name)+'"><option value="">+ critter</option>'+CREW.filter(function(c){return !placed.has(c.k);}).map(function(c){return '<option value="'+c.k+'">'+esc(c.name)+'</option>';}).join('')+'</select></div></div>';}).join('')+
    '<form class="row wrap" data-form="room"><input name="name" placeholder="Room (e.g. Loft)" maxlength="30" required><input name="beds" placeholder="Beds (e.g. 1 queen)" maxlength="30" class="sm"><button class="btn sm">Add room</button></form>'+
    (placed.size<7&&ids.length?'<p class="fine">Still need a bed: '+CREW.filter(function(c){return !placed.has(c.k);}).map(function(c){return esc(c.name);}).join(', ')+'</p>':''));
  paint('reminders',REMINDERS.map(function(r,n){return '<div class="rem"><span>'+esc(r)+'</span><button class="btn sm ghost" data-act="pinRem" data-n="'+n+'">Pin to chat</button></div>';}).join(''));
};
on(['config','crew','me'],'info');
document.addEventListener('change',function(e){
  var f=e.target.dataset&&e.target.dataset.info;if(f){var p={};p[f]=e.target.value.trim();mergeDoc('config/info',p).then(function(){toast('Saved to the signpost.');});return;}
  var rid=e.target.dataset&&e.target.dataset.room;if(rid&&e.target.value){var r=(cfg('sleep').rooms||{})[rid]||{},w=(r.who||[]).concat([e.target.value]),p2={rooms:{}};p2.rooms[rid]={who:w};mergeDoc('config/sleep',p2);}
});
FORMS.room=function(f){var id='rm'+Date.now().toString(36),p={rooms:{}};p.rooms[id]={name:f.name.value.trim(),beds:f.beds.value.trim(),who:[],o:Date.now()};mergeDoc('config/sleep',p).then(function(){f.reset();});};
ACT.roomOut=function(t){var r=(cfg('sleep').rooms||{})[t.dataset.id]||{},p={rooms:{}};p.rooms[t.dataset.id]={who:(r.who||[]).filter(function(k){return k!==t.dataset.k;})};mergeDoc('config/sleep',p);};
ACT.roomDel=function(t){var p={rooms:{}};p.rooms[t.dataset.id]=null;mergeDoc('config/sleep',p);};
ACT.pinRem=function(t){pinToChat(REMINDERS[+t.dataset.n]);};
