/* ===== Groceries, Adventure Map, Kitchen ===== */
function initPlan(){
  $('#groCat').innerHTML=opts(GRO_CATS,'Snacks and desserts');
  $('#groWhereAdd').innerHTML=opts(STORES,'','Where?');
  $('#groWhere').innerHTML=opts(STORES,'','Any store');
  S.ui.groF='all';S.ui.groWhere='';
  $('#groFilter').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.groF=b.dataset.f;$$('#groFilter button').forEach(function(x){x.classList.toggle('on',x===b);});mark('gro');});
  $('#groWhere').addEventListener('change',function(e){S.ui.groWhere=e.target.value;mark('gro');});
  $('#potCat').innerHTML=opts(POT_CATS,'Main dish');
  $('#mug').addEventListener('click',function(e){floaties(e.currentTarget,REACTS.heart,7);});
}
/* ---- groceries ---- */
FORMS.gro=function(f){
  var name=f.name.value.trim();if(!name)return;
  addDoc('groceries',{name:name,qty:f.qty.value.trim(),unit:f.unit.value.trim(),cat:f.cat.value,where:f.where.value,price:f.price.value?num(f.price.value):null,buyer:'',note:'',link:'',tag:'',done:false}).then(function(){f.name.value='';f.qty.value='';f.unit.value='';f.price.value='';f.name.focus();feed(nm(S.me)+' added '+name+' to the grocery list.');});
};
function gro(id){return list('gro').find(function(g){return g.id===id;})||{};}
R.gro=function(){
  var all=list('gro'),f=S.ui.groF,w=S.ui.groWhere,items=all.slice();
  if(f==='todo')items=items.filter(function(g){return !g.done;});
  if(f==='done')items=items.filter(function(g){return g.done;});
  if(f==='mine')items=items.filter(function(g){return S.me&&g.buyer===S.me;});
  if(w)items=items.filter(function(g){return g.where===w;});
  var done=all.filter(function(g){return g.done;}).length,est=all.reduce(function(s,g){return s+(+g.price||0);},0);
  $('#groBar').style.width=(all.length?done/all.length*100:0)+'%';
  $('#groTxt').textContent=all.length?done+' of '+all.length+' in the basket'+(est?' · est. '+money(est):''):'Nothing on the list yet';
  var cats=GRO_CATS.concat(Array.from(new Set(items.map(function(g){return g.cat;}).filter(function(c){return c&&GRO_CATS.indexOf(c)<0;}))));
  var jc=S.ui.justChecked&&Date.now()-S.ui.justChecked.t<1800?S.ui.justChecked:null;
  var html=cats.map(function(c){
    var rows=items.filter(function(g){return (g.cat||'Snacks and desserts')===c;}).sort(function(a,b){return (a.done?1:0)-(b.done?1:0)||(a.ts||0)-(b.ts||0);});
    if(!rows.length)return '';
    return '<div class="gcat">'+esc(c)+' <small>'+rows.filter(function(g){return g.done;}).length+'/'+rows.length+'</small></div>'+rows.map(function(g){
      var just=jc&&jc.id===g.id;
      return '<div class="gitem'+(g.done?' done':'')+(just?' just':'')+'" data-id="'+g.id+'"><button class="cb" data-act="groCheck" data-id="'+g.id+'" aria-label="'+(g.done?'Uncheck ':'Check off ')+esc(g.name)+'">'+CB+'</button>'+
        '<div><span class="gname">'+esc(g.name)+'<span class="strike"></span></span>'+((g.qty||g.unit)?' <span class="fine">'+esc(g.qty)+' '+esc(g.unit)+'</span>':'')+(g.tag?' <span class="pill sug">'+esc(g.tag)+'</span>':'')+
        '<div class="gmeta">'+(g.where?'<span class="pill">'+esc(g.where)+'</span>':'')+(g.price!=null&&g.price!==''?'<span>'+money(g.price)+'</span>':'')+
        (g.buyer&&!g.done?'<span>'+av(g.buyer)+' '+esc(nm(g.buyer))+' is getting it</span>':'')+(g.done?'<span>'+(g.doneBy?av(g.doneBy)+' ':'')+'bought'+(g.doneBy?' by '+esc(nm(g.doneBy)):'')+'</span>':'')+
        (g.by?'<span>added by '+esc(nm(g.by))+'</span>':'<span>suggestion</span>')+(g.note?'<span>“'+esc(g.note)+'”</span>':'')+(safeUrl(g.link)?'<a href="'+esc(g.link)+'" target="_blank" rel="noopener">link</a>':'')+'</div></div>'+
        '<div class="gside">'+(!g.done?'<button class="btn ghost sm" data-act="groClaim" data-id="'+g.id+'">'+(g.buyer===S.me&&S.me?'Unclaim':'I’ll get it')+'</button>':'')+'<button class="icon" data-act="groEdit" data-id="'+g.id+'" aria-label="Edit">✎</button><button class="icon" data-act="groDel" data-id="'+g.id+'" aria-label="Remove">✕</button></div>'+
        (just&&g.done&&g.doneBy?'<span class="carrier">'+av(g.doneBy)+'<img src="img/basket.png" alt="" style="width:30px;position:absolute;right:-18px;bottom:0"></span>':'')+
        (S.ui.editGro===g.id?groEditForm(g):'')+'</div>';}).join('');
  }).join('');
  paint('groList',html||'<div class="empty"><img src="img/basket.png" alt="">'+(all.length?'Nothing matches that filter.':EMPTY.gro)+'</div>');
  var allDone=all.length>0&&done===all.length;if(allDone&&S.ui.groAll===false)celebrate('The Pantry Is Full!');if(S.loaded.gro)S.ui.groAll=allDone;
};
function groEditForm(g){
  return '<form class="gedit" data-form="groEdit" data-id="'+g.id+'"><input name="name" value="'+esc(g.name)+'" maxlength="120" required aria-label="Item"><input name="qty" value="'+esc(g.qty)+'" placeholder="Qty" maxlength="12" class="xs"><input name="unit" value="'+esc(g.unit)+'" placeholder="Unit" maxlength="12" class="xs">'+
    '<select name="cat">'+opts(GRO_CATS,g.cat)+'</select><select name="where">'+opts(STORES,g.where,'Where?')+'</select><input name="price" value="'+esc(g.price==null?'':g.price)+'" placeholder="$" inputmode="decimal" class="xs">'+
    '<select name="buyer">'+crewOpts(g.buyer,'Who’s buying?')+'</select><input name="tag" value="'+esc(g.tag)+'" placeholder="Label (e.g. contains peanuts, vegetarian)" maxlength="40"><input name="note" value="'+esc(g.note)+'" placeholder="Notes" maxlength="120"><input name="link" type="url" value="'+esc(g.link)+'" placeholder="https://product link" maxlength="400">'+
    '<button class="btn sm">Save</button><button type="button" class="btn ghost sm" data-act="groEdit" data-id="">Cancel</button></form>';
}
on(['gro','crew','online','me'],'gro');
ACT.groCheck=function(t){
  var g=gro(t.dataset.id),nd=!g.done;S.ui.justChecked={id:g.id,t:Date.now()};
  updDoc('groceries/'+g.id,{done:nd,doneBy:nd?(S.me||null):null}).then(function(){if(nd){sparks(t,10);if(S.me)cheer(S.me);feed(nm(S.me)+' bought '+g.name+'.');}});
};
ACT.groClaim=function(t){var g=gro(t.dataset.id);if(!S.me){openEntrance();return;}var mine=g.buyer===S.me;updDoc('groceries/'+g.id,{buyer:mine?'':S.me}).then(function(){if(!mine)feed(nm(S.me)+' will pick up '+g.name+'.');});};
ACT.groEdit=function(t){S.ui.editGro=t.dataset.id||null;mark('gro');};
FORMS.groEdit=function(f){
  var link=f.link.value.trim();if(link&&!safeUrl(link)){toast('Links need to start with https://');return;}
  S.ui.editGro=null;updDoc('groceries/'+f.dataset.id,{name:f.name.value.trim(),qty:f.qty.value.trim(),unit:f.unit.value.trim(),cat:f.cat.value,where:f.where.value,price:f.price.value?num(f.price.value):null,buyer:f.buyer.value,tag:f.tag.value.trim(),note:f.note.value.trim(),link:link,editedBy:S.me||null});
};
ACT.groDel=function(t){delDoc('groceries',t.dataset.id,gro(t.dataset.id).name,{key:'gro'});};
R.diet=function(){
  var d=cfg('diet');
  paint('dietList','<p class="fine">Only share what you’re comfortable with. Your crew sees this.</p>'+CREW.map(function(c){var v=d[c.k]||'';return '<div class="diet-row">'+av(c.k)+'<b style="width:64px">'+esc(c.name)+'</b>'+(canEditChar(c.k)?'<input data-diet="'+c.k+'" value="'+esc(v)+'" placeholder="e.g. vegetarian, no shellfish" maxlength="120">':'<span class="hand">'+esc(v||'—')+'</span>')+'</div>';}).join(''));
};
on(['config','crew','me'],'diet');
document.addEventListener('change',function(e){var k=e.target.dataset&&e.target.dataset.diet;if(!k)return;var p={};p[k]=e.target.value.trim();mergeDoc('config/diet',p).then(function(){toast('Saved.');});});

/* ---- adventure map ---- */
function itin(id){return list('itin').find(function(x){return x.id===id;})||{};}
function dayItems(d){return list('itin').filter(function(x){return +x.day===d;}).sort(function(a,b){return (a.order||0)-(b.order||0)||(a.ts||0)-(b.ts||0);});}
R.trail=function(){
  var all=list('itin'),done=all.filter(function(x){return x.done;}).length,frac=all.length?done/all.length:0;
  var stops=[['car','Pick-ups'],['cabin','Cabin'],['hotpot','Hot pot'],['fire','Bonfire'],['mountain','Blue Mountain'],['house','Home']];
  paint('trail','<svg viewBox="0 0 1000 150" preserveAspectRatio="none"><path id="tmPath" d="M40 110 C160 30 260 130 380 80 S600 20 700 70 S880 130 960 60" fill="none" stroke="#9c7350" stroke-width="4" stroke-dasharray="3 12" stroke-linecap="round"/><path d="M40 110 C160 30 260 130 380 80 S600 20 700 70 S880 130 960 60" fill="none" stroke="#E7C88E" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="'+(frac*100)+' 100" opacity=".9"/></svg>'+
    stops.map(function(s,i){return '<img class="ic" data-i="'+i+'" src="img/'+s[0]+'.png" alt="'+s[1]+'" title="'+s[1]+'">';}).join('')+'<span class="tok">'+av(S.me||'nihith','idle')+'</span>');
  var p=$('#tmPath');if(!p||!p.getTotalLength)return;var L=p.getTotalLength();
  $$('#trail .ic').forEach(function(im,i){var pt=p.getPointAtLength(L*i/5);im.style.left=(pt.x/10)+'%';im.style.top=(pt.y/1.5)+'%';});
  var pt=p.getPointAtLength(L*frac),tk=$('#trail .tok'),nx=(pt.x/10)+'%',ny=(pt.y/1.5)+'%',fr=S.ui.tkPos;if(fr){tk.style.left=fr[0];tk.style.top=fr[1];void tk.offsetWidth;}tk.style.left=nx;tk.style.top=ny;S.ui.tkPos=[nx,ny];
};
on(['itin','crew','me'],'trail');
R.days=function(){
  paint('days',DAYS.map(function(D){
    var items=dayItems(D.d),allDone=items.length&&items.every(function(x){return x.done;});
    return '<div class="day"><h3>'+D.title+'</h3><p class="sub">'+D.sub+'</p>'+
      (allDone?'<div class="badge"><img src="img/'+D.icon+'.png" alt="">'+D.badge+'!</div>':'')+
      (items.length?items.map(function(x,i){
        if(S.ui.editItin===x.id)return itinEditForm(x);
        return '<div class="act'+(x.done?' done':'')+'"><button class="cb" data-act="itinCheck" data-id="'+x.id+'" aria-label="Mark '+esc(x.text)+' done">'+CB+'</button>'+
          '<div><div class="tx">'+esc(x.text)+'</div><div class="mini">'+(x.time?'<span class="t">'+esc(x.time)+'</span>':'')+(x.who?av(x.who)+esc(nm(x.who)):'')+(safeUrl(x.link)?'<a href="'+esc(x.link)+'" target="_blank" rel="noopener">map/link</a>':'')+(x.note?'<span>'+esc(x.note)+'</span>':'')+(x.alt?'<span>Alt idea: '+esc(x.alt)+'</span>':'')+'</div></div>'+
          '<div class="ctl"><button class="icon" data-act="itinMove" data-id="'+x.id+'" data-dir="-1" aria-label="Move up" '+(i?'':'disabled')+'>↑</button><button class="icon" data-act="itinMove" data-id="'+x.id+'" data-dir="1" aria-label="Move down" '+(i<items.length-1?'':'disabled')+'>↓</button><button class="icon" data-act="itinEdit" data-id="'+x.id+'" aria-label="Edit">✎</button><button class="icon" data-act="itinDel" data-id="'+x.id+'" aria-label="Remove">✕</button></div>'+
          (x.done?'<img class="gold" src="img/star.png" alt="">':'')+'</div>';}).join(''):'<p class="hand">Nothing planned yet. Add the first adventure!</p>')+
      '<form data-form="itinAdd" data-day="'+D.d+'"><div class="row"><input name="text" placeholder="Add an activity" maxlength="100" required><input name="time" placeholder="Time" maxlength="12" class="xs"></div><button class="btn sm green">Add to '+D.title.split(',')[0]+'</button></form></div>';
  }).join(''));
  DAYS.forEach(function(D){var items=dayItems(D.d),d=items.length>0&&items.every(function(x){return x.done;});S.ui['day'+D.d]===false&&d&&celebrate(D.badge+'!');if(S.loaded.itin)S.ui['day'+D.d]=d;});
};
function itinEditForm(x){return '<form class="gedit" data-form="itinEdit" data-id="'+x.id+'"><input name="text" value="'+esc(x.text)+'" maxlength="100" required aria-label="Activity"><input name="time" value="'+esc(x.time)+'" placeholder="Time" maxlength="12" class="xs"><select name="who">'+crewOpts(x.who,'Who’s in charge?')+'</select><input name="link" type="url" value="'+esc(x.link)+'" placeholder="https://location link" maxlength="400"><input name="note" value="'+esc(x.note)+'" placeholder="Notes" maxlength="140"><input name="alt" value="'+esc(x.alt)+'" placeholder="Alternative idea" maxlength="100"><button class="btn sm">Save</button><button type="button" class="btn ghost sm" data-act="itinEdit" data-id="">Cancel</button></form>';}
on(['itin','crew','online','me'],'days');
FORMS.itinAdd=function(f){var d=+f.dataset.day,items=dayItems(d),o=items.length?(items[items.length-1].order||0)+10:10;addDoc('itin',{day:d,text:f.text.value.trim(),time:f.time.value.trim(),order:o,who:'',link:'',note:'',alt:'',done:false}).then(function(){feed(nm(S.me)+' added “'+f.text.value.trim()+'” to the map.');f.reset();});};
FORMS.itinEdit=function(f){var link=f.link.value.trim();if(link&&!safeUrl(link)){toast('Links need to start with https://');return;}S.ui.editItin=null;updDoc('itin/'+f.dataset.id,{text:f.text.value.trim(),time:f.time.value.trim(),who:f.who.value,link:link,note:f.note.value.trim(),alt:f.alt.value.trim()});};
ACT.itinEdit=function(t){S.ui.editItin=t.dataset.id||null;mark('days');};
ACT.itinDel=function(t){delDoc('itin',t.dataset.id,'Activity');};
ACT.itinCheck=function(t){var x=itin(t.dataset.id);updDoc('itin/'+x.id,{done:!x.done,doneBy:S.me||null}).then(function(){if(!x.done){sparks(t,8);if(S.me)cheer(S.me);feed(nm(S.me)+' ticked off “'+x.text+'”.');}});};
ACT.itinMove=function(t){
  var x=itin(t.dataset.id),items=dayItems(+x.day),i=items.findIndex(function(y){return y.id===x.id;}),j=i+(+t.dataset.dir),y=items[j];if(!y)return;
  var a=x.order||i*10,b=y.order||j*10;if(a===b)b=a+(+t.dataset.dir);
  updDoc('itin/'+x.id,{order:b});updDoc('itin/'+y.id,{order:a});
};

/* ---- kitchen: potluck ---- */
var MAINS=['Main dish','Pizza','Ready-made Costco meal'];
R.potluck=function(){
  var p=list('potluck').slice().sort(function(a,b){return (a.ts||0)-(b.ts||0);});
  if(!$('#potWho').options.length||S.ui.potMe!==S.me){$('#potWho').innerHTML=crewOpts(S.me||'');S.ui.potMe=S.me;}
  paint('potTable',p.length?p.map(function(x){return '<div class="plate"><small>'+esc(x.cat)+'</small>'+esc(x.dish)+av(x.k)+'</div>';}).join(''):'<p class="hand" style="color:#fbf7ee">The table is bare. Claim a dish below!</p>');
  var mains=p.filter(function(x){return MAINS.indexOf(x.cat)>=0;}).length,des=p.filter(function(x){return x.cat==='Dessert';}).length;
  paint('potWarn',(p.length>=3&&!mains&&des)?'<div class="warn">Plot twist: '+des+' dessert'+(des>1?'s':'')+' and zero mains. Iconic, but maybe someone grabs a pizza?</div>':(des>=4&&mains<2?'<div class="warn">That’s a lot of sugar for '+mains+' main'+(mains===1?'':'s')+'. The raccoon approves. The stomachs might not.</div>':''));
  paint('nameTags',CREW.map(function(c){var mine=p.filter(function(x){return x.k===c.k;});return '<div class="ntag"><header>'+av(c.k)+esc(c.name)+'</header>'+(mine.length?'<ul>'+mine.map(function(x){return '<li><span>'+esc(x.dish)+'</span>'+((canEditChar(c.k)||x.by===S.me)?'<button class="icon" data-act="potDel" data-id="'+x.id+'" aria-label="Remove">✕</button>':'')+'</li>';}).join('')+'</ul>':'<span class="fine">nothing yet</span>')+'</div>';}).join(''));
};
on(['potluck','crew','online','me'],'potluck');
FORMS.potluck=function(f){var k=f.k.value||S.me;if(!k){toast('Pick who is bringing it.');return;}addDoc('potluck',{k:k,dish:f.dish.value.trim(),cat:f.cat.value}).then(function(){feed(nm(k)+' is bringing '+f.dish.value.trim()+' to the potluck.');cheer(k);f.dish.value='';});};
ACT.potDel=function(t){delDoc('potluck',t.dataset.id,'Dish');};

/* ---- chalkboard menus ---- */
function tally(n){var s='';for(var i=0;i<Math.floor(n/5);i++)s+='̸||||  ';for(var j=0;j<n%5;j++)s+='|';return s||'·';}
R.chalk=function(){
  var ms=list('meals');
  paint('chalk','<h3>Today’s Specials</h3><p class="fin" style="text-align:center;margin:0">Vote with tally marks. Star it to make it official.</p>'+MEALS.map(function(M){
    var os=ms.filter(function(x){return x.meal===M.k;}).sort(function(a,b){return cnt(b.votes)-cnt(a.votes);}),fin=os.filter(function(x){return x.final;});
    return '<h4>'+M.label+(fin.length?' ✓':'')+'</h4>'+(fin.length?'<div class="fin">On the menu: '+fin.map(function(x){return esc(x.text);}).join(', ')+'</div>':'')+
      os.map(function(x){var mine=x.votes&&x.votes[S.me];return '<div class="opt'+(x.final?' final':'')+'"><button class="'+(x.final?'on':'')+'" data-act="mealFinal" data-id="'+x.id+'" aria-label="Put on the menu" title="Put on the menu">'+(x.final?'★':'☆')+'</button><span>'+esc(x.text)+'</span><span class="tally">'+tally(cnt(x.votes))+'</span><button class="'+(mine?'on':'')+'" data-act="mealVote" data-id="'+x.id+'" aria-label="Vote">'+(mine?'voted':'vote')+'</button><button data-act="mealDel" data-id="'+x.id+'" aria-label="Erase">✕</button></div>';}).join('')+
      '<form class="row" data-form="mealAdd" data-meal="'+M.k+'"><input name="text" placeholder="Suggest something…" maxlength="60" required><button>+</button></form>';
  }).join(''));
};
on(['meals','me'],'chalk');
function meal(id){return list('meals').find(function(x){return x.id===id;})||{};}
FORMS.mealAdd=function(f){addDoc('meals',{meal:f.dataset.meal,text:f.text.value.trim(),votes:{},final:false}).then(function(){f.reset();});};
ACT.mealVote=function(t){if(!S.me){openEntrance();return;}var x=meal(t.dataset.id),v={};v[S.me]=!(x.votes&&x.votes[S.me]);updDoc('meals/'+x.id,{votes:v});};
ACT.mealFinal=function(t){var x=meal(t.dataset.id);updDoc('meals/'+x.id,{final:!x.final}).then(function(){if(!x.final){sparks(t,8);feed(nm(S.me)+' put '+x.text+' on the menu.');}});};
ACT.mealDel=function(t){delDoc('meals',t.dataset.id,meal(t.dataset.id).text);};

/* ---- hot pot ---- */
function initHotpotArt(){
  $('#hotpotArt').innerHTML='<svg viewBox="0 0 400 320" role="img" aria-label="A bubbling hot pot on the table"><ellipse cx="200" cy="250" rx="190" ry="55" fill="#8e6340"/><ellipse cx="200" cy="244" rx="190" ry="55" fill="#a8784f"/>'+
  '<g><circle cx="70" cy="232" r="34" fill="#fff"/><circle cx="70" cy="232" r="26" fill="#f0e9df"/><path d="M50 228q20-14 40 0q-20 12-40 0z" fill="#d9706b"/><path d="M52 238q18-10 36 0" stroke="#f3b6aa" stroke-width="4" fill="none"/></g>'+
  '<g><circle cx="330" cy="232" r="34" fill="#fff"/><circle cx="330" cy="232" r="26" fill="#f0e9df"/><circle cx="320" cy="226" r="8" fill="#7fa37a"/><circle cx="336" cy="236" r="8" fill="#6d9468"/><rect x="316" y="236" width="18" height="6" rx="3" fill="#f0e4c0"/></g>'+
  '<g><circle cx="120" cy="288" r="26" fill="#fff"/><circle cx="120" cy="288" r="19" fill="#f0e9df"/><path d="M108 290q12-14 24 0z" fill="#f3e3c5" stroke="#d9c39a"/><path d="M114 296q8-10 16 0z" fill="#f3e3c5" stroke="#d9c39a"/></g>'+
  '<g><circle cx="282" cy="288" r="26" fill="#fff"/><circle cx="282" cy="288" r="19" fill="#f0e9df"/><path d="M272 282v14M278 280v16M284 281v15M290 283v13" stroke="#e8dcc0" stroke-width="3" stroke-linecap="round"/><ellipse cx="282" cy="282" rx="10" ry="4" fill="#b88a5a"/></g>'+
  '<circle cx="176" cy="300" r="10" fill="#5a2e18"/><circle cx="224" cy="300" r="10" fill="#c0392b"/>'+
  '<path d="M90 214l60-28M96 220l60-28" stroke="#BD946C" stroke-width="5" stroke-linecap="round"/>'+
  '<path d="M110 140h180l-12 92q-2 14-16 14H138q-14 0-16-14z" fill="#9aa3a6"/><path d="M110 140h180l-4 30H114z" fill="#b8c0c2"/>'+
  '<ellipse cx="200" cy="140" rx="92" ry="22" fill="#6b7477"/><ellipse cx="200" cy="140" rx="84" ry="17" fill="#c45a2c"/><path d="M200 123v34" stroke="#6b7477" stroke-width="5"/><path d="M116 140q42 10 84 0" fill="#f2c27a" opacity=".6"/><path d="M200 140q42 10 84 0" fill="#e2cf9a" opacity=".55"/>'+
  '<g fill="#fff"><circle class="bub" cx="150" cy="140" r="4"/><circle class="bub" cx="172" cy="136" r="3" style="animation-delay:.5s"/><circle class="bub" cx="230" cy="142" r="4" style="animation-delay:.9s"/><circle class="bub" cx="255" cy="137" r="3" style="animation-delay:1.3s"/><circle class="bub" cx="135" cy="144" r="2.5" style="animation-delay:.2s"/></g>'+
  '<circle cx="160" cy="142" r="6" fill="#f3e3c5"/><circle cx="244" cy="140" r="6" fill="#f3e3c5"/><path d="M180 138q8-6 14 2" stroke="#6d9468" stroke-width="5" fill="none"/>'+
  '<path class="steam" d="M160 110q-12-20 0-40t0-40"/><path class="steam" d="M200 108q12-20 0-40t0-40" style="animation-delay:1.3s"/><path class="steam" d="M240 110q-12-20 0-40t0-40" style="animation-delay:2.6s"/></svg>';
}
R.hotpot=function(){
  var h=cfg('hotpot'),lists=[['broths','Broth flavours','e.g. mild mushroom, spicy mala'],['wants','Ingredient wishes','e.g. fish tofu, lotus root']];
  paint('hotpotLists',lists.map(function(L){var m=h[L[0]]||{};var items=Object.keys(m).filter(function(id){return m[id]&&m[id].text;});
    return '<h4>'+L[1]+'</h4><div class="chips">'+(items.length?items.map(function(id){var x=m[id];return '<span class="chipx">'+(x.k?av(x.k).replace('class="av ','style="--s:22px" class="av '):'')+esc(x.text)+'<button class="icon" data-act="hpDel" data-l="'+L[0]+'" data-id="'+id+'" aria-label="Remove">✕</button></span>';}).join(''):'<span class="fine">none yet</span>')+'</div>'+
    '<form class="row" data-form="hpAdd" data-l="'+L[0]+'"><input name="text" placeholder="'+L[2]+'" maxlength="40" required><button class="btn sm">Add</button></form>';}).join(''));
  var j=h.jobs||{};
  paint('hotpotJobs',HP_JOBS.map(function(x){return '<label>'+x[1]+'<select data-hpjob="'+x[0]+'">'+crewOpts(j[x[0]]||'','Unassigned')+'</select></label>';}).join(''));
};
on(['config','crew','me'],'hotpot');
FORMS.hpAdd=function(f){var l=f.dataset.l,id='h'+Date.now().toString(36),p={};p[l]={};p[l][id]={text:f.text.value.trim(),k:S.me||''};mergeDoc('config/hotpot',p).then(function(){f.reset();});};
ACT.hpDel=function(t){var p={};p[t.dataset.l]={};p[t.dataset.l][t.dataset.id]=null;mergeDoc('config/hotpot',p);};
document.addEventListener('change',function(e){var j=e.target.dataset&&e.target.dataset.hpjob;if(!j)return;var p={jobs:{}};p.jobs[j]=e.target.value;mergeDoc('config/hotpot',p).then(function(){if(e.target.value)feed(nm(e.target.value)+' is on hot-pot duty: '+HP_JOBS.find(function(x){return x[0]===j;})[1].toLowerCase()+'.');});});

/* ---- restaurants ---- */
FORMS.resto=function(f){var link=f.link.value.trim();if(link&&!safeUrl(link)){toast('Links need to start with https://');return;}addDoc('restaurants',{name:f.name.value.trim(),cuisine:f.cuisine.value.trim(),price:f.price.value.trim(),diet:f.diet.value.trim(),link:link,note:f.note.value.trim(),votes:{}}).then(function(){feed(nm(S.me)+' suggested '+f.name.value.trim()+' for Sunday.');f.reset();});};
R.resto=function(){
  var rs=list('resto').slice().sort(function(a,b){return cnt(b.votes)-cnt(a.votes);});
  paint('restoBoard',rs.length?rs.map(function(r,i){var mine=r.votes&&r.votes[S.me],voters=Object.keys(r.votes||{}).filter(function(k){return r.votes[k];});
    return '<div class="rcard" style="--r:'+rot(r.id,2)+'"><h4>'+(i===0&&voters.length?'★ ':'')+esc(r.name)+'</h4><div class="meta">'+[r.cuisine,r.price,r.diet].filter(Boolean).map(esc).join(' · ')+'</div>'+(r.note?'<p class="hand" style="font-size:17px;margin:4px 0">'+esc(r.note)+'</p>':'')+(safeUrl(r.link)?'<a href="'+esc(r.link)+'" target="_blank" rel="noopener" class="fine">website / menu</a>':'')+
      '<div class="row wrap" style="margin-top:6px"><button class="btn sm '+(mine?'green':'ghost')+'" data-act="restoVote" data-id="'+r.id+'">'+(mine?'Voted':'Vote')+' ('+voters.length+')</button><span>'+voters.map(function(k){return av(k).replace('class="av ','style="--s:22px" class="av ');}).join('')+'</span>'+((r.by===S.me||S.isOwner)?'<button class="icon" data-act="restoDel" data-id="'+r.id+'" aria-label="Remove">✕</button>':'')+'</div><div class="fine">from '+esc(nm(r.by))+'</div></div>';}).join(''):'<p class="hand" style="color:#3e2a1e">'+EMPTY.resto+'</p>');
};
on(['resto','crew','me'],'resto');
ACT.restoVote=function(t){if(!S.me){openEntrance();return;}var r=list('resto').find(function(x){return x.id===t.dataset.id;}),v={};v[S.me]=!(r.votes&&r.votes[S.me]);updDoc('restaurants/'+r.id,{votes:v});};
ACT.restoDel=function(t){delDoc('restaurants',t.dataset.id,'Restaurant',{key:'resto'});};
