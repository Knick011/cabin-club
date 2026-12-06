/* ===== Camp leader (admin): Nihith's password, leader tools, resets, photo backups ===== */
var DEFAULT_PW_HASH='5751a44782594819e4cb8aa27c2c9d87a420af82bc6a5a05bc7f19c3bb00452b';
var ADMIN_CHAR='nihith';
SUBS.admin={};
function adminHash(){var d=list('admin').find(function(x){return x.id==='settings';});return (d&&d.pwHash)||DEFAULT_PW_HASH;}
function sha256(txt){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt)).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0');}).join('');});}
function deviceOK(){return window.CABIN_STANDALONE?!!S.isOwner:lsGet('cc-admin-ok','')===adminHash();}
function isAdmin(){return S.me===ADMIN_CHAR&&deviceOK();}

/* password gate when someone picks Nihith (remembered on this device) */
function askAdminPassword(then){
  if(deviceOK()){then();return;}
  openModal('<h2>This critter is locked</h2><p>Enter the password to continue. You only need to do this once on this device.</p><form data-form="adminPw"><label class="sr" for="apw">Password</label><input id="apw" name="pw" type="password" autocomplete="current-password" placeholder="Password" required><p class="fine" id="apwErr"></p><button class="btn">Unlock</button></form>');
  S.ui.afterPw=then;
}
FORMS.adminPw=function(f){
  if(window.CABIN_STANDALONE){var b=f.querySelector('button');b.disabled=true;
    cabinRpc('become_admin',{pw:f.pw.value}).then(function(ok){b.disabled=false;
      if(!ok){$('#apwErr').textContent='That\u2019s not it. Try again!';f.pw.value='';f.pw.focus();return;}
      cabinSetOwner(true);S.isOwner=true;var t=S.ui.afterPw;S.ui.afterPw=null;closeModal();toast('Unlocked!');renderAll();if(t)t();
    },function(){b.disabled=false;$('#apwErr').textContent='Couldn\u2019t check right now. Try again.';});return;}
  sha256(f.pw.value).then(function(h){
    if(h!==adminHash()){$('#apwErr').textContent='That’s not it. Try again!';f.pw.value='';f.pw.focus();buzz&&buzz(30);return;}
    lsSet('cc-admin-ok',h);var t=S.ui.afterPw;S.ui.afterPw=null;closeModal();toast('Unlocked!');if(t)t();
  });
};

/* leader tools */
function bulk(label,jobs){
  if(!ready2write())return Promise.resolve();
  var n=jobs.length,i=0,fails=0;if(!n){toast('Nothing to do there.');return Promise.resolve();}
  status(label+'… 0/'+n);
  return jobs.reduce(function(p,job){return p.then(function(){return job().catch(function(e){fails++;console.warn(e);});}).then(function(){i++;if(i%3===0||i===n)status(label+'… '+i+'/'+n);return new Promise(function(r){setTimeout(r,45);});});},Promise.resolve())
    .then(function(){status('');toast(label+': done'+(fails?' ('+fails+' couldn’t be changed)':'')+'.');});
}
function delAll(coll,key){return list(key||coll).map(function(x){return function(){return S.db.doc(coll+'/'+x.id).delete();};});}
function updAll(coll,key,patch,filter){return list(key||coll).filter(filter||function(){return true;}).map(function(x){return function(){return S.db.doc(coll+'/'+x.id).update(typeof patch==='function'?patch(x):patch);};});}
var RESETS={
  cars:{t:'Everyone back to the waiting area',d:'Empties all cars and clears drivers and times.',run:function(){return bulk('Emptying the cars',list('seats').map(function(s){return function(){return S.db.doc('seats/'+s.id).set({car:null,by:S.me,ts:Date.now()});};}).concat(CARS.map(function(c){return function(){return S.db.doc('cars/'+c).update({driver:'',depart:'',arrive:''});};})));}},
  chat:{t:'Clear the corkboard',d:'Deletes every chat note, poll and task.',big:true,run:function(){return bulk('Clearing the corkboard',delAll('posts'));}},
  groUncheck:{t:'Uncheck all groceries',d:'Keeps the list, clears ticks and who’s buying.',run:function(){return bulk('Unchecking groceries',updAll('groceries','gro',{done:false,doneBy:null,buyer:''}));}},
  groDelete:{t:'Delete the whole grocery list',d:'Removes every item (you can restore the starter list after).',big:true,run:function(){return bulk('Deleting groceries',delAll('groceries','gro'));}},
  plans:{t:'Untick the adventure map',d:'Marks every activity as not done.',run:function(){return bulk('Unticking the map',updAll('itin',null,{done:false},function(x){return x.done;}));}},
  potluck:{t:'Clear the potluck table',d:'Removes everyone’s dishes.',run:function(){return bulk('Clearing the potluck',delAll('potluck'));}},
  meals:{t:'Reset meal votes',d:'Clears all votes and stars on the chalkboard.',run:function(){return bulk('Wiping the chalkboard',list('meals').map(function(x){return function(){var d=Object.assign({},x);delete d.id;d.votes={};d.final=false;return S.db.doc('meals/'+x.id).set(d);};}));}},
  hotpot:{t:'Reset hot-pot plans',d:'Clears broths, ingredient wishes and jobs.',run:function(){return bulk('Resetting hot pot',[function(){return S.db.doc('config/hotpot').set({broths:{},wants:{},jobs:{}});}]);}},
  packing:{t:'Unpack every bag',d:'Unticks everyone’s packing and the group gear.',run:function(){return bulk('Unpacking',list('packing').map(function(p){return function(){var items={};Object.keys(p.items||{}).forEach(function(i){if(p.items[i])items[i]=Object.assign({},p.items[i],{done:false});});return S.db.doc('packing/'+p.id).set({items:items});};}).concat(updAll('gpack',null,{done:false})));}},
  fun:{t:'Reset fun stuff',d:'Clears song votes, game interest, the wheel, teams and the DJ.',run:function(){return bulk('Resetting the fun',list('songs').map(function(x){return function(){var d=Object.assign({},x);delete d.id;d.votes={};return S.db.doc('songs/'+x.id).set(d);};}).concat(list('games').map(function(x){return function(){var d=Object.assign({},x);delete d.id;d.interested={};d.avail=false;return S.db.doc('games/'+x.id).set(d);};})).concat([function(){return S.db.doc('config/wheel').set({});},function(){return S.db.doc('config/teams').set({});},function(){return S.db.doc('config/radio').update({dj:''}).catch(function(){});}]));}},
  cup:{t:'Reset the Cabin Cup',d:'Deletes all points and achievements.',big:true,run:function(){return bulk('Resetting the Cup',delAll('points').concat(delAll('awards')));}},
  money:{t:'Clear the receipt book',d:'Deletes every receipt and payment record.',big:true,run:function(){return bulk('Clearing receipts',delAll('expenses').concat(delAll('settles')));}},
  guest:{t:'Clear the guestbook',d:'Deletes guestbook notes, quotes and memories.',big:true,run:function(){return bulk('Clearing the guestbook',delAll('guest'));}},
  photos:{t:'Delete all photos',d:'Removes every photo for everyone. Download a backup first!',big:true,run:function(){return bulk('Deleting photos',list('photos').map(function(p){return function(){return S.db.doc('photos/'+p.id).delete().then(function(){if(S.assets&&p.asset)return S.assets.delete(p.asset).catch(function(){});});};}));}},
  feed:{t:'Clear the Pinecone Gazette',d:'Wipes the activity feed.',run:function(){return S.db.collection('feed').get().then(function(snap){return bulk('Clearing the Gazette',snap.docs.map(function(d){return function(){return S.db.doc('feed/'+d.id).delete();};}));});}},
  critters:{t:'Release every critter (except Nihith)',d:'Everyone picks their critter again. Customizations are lost.',big:true,run:function(){return bulk('Releasing critters',list('crew').filter(function(c){return c.char!==ADMIN_CHAR;}).map(function(c){return function(){return S.db.doc('crew/'+c.id).delete();};}));}},
  starters:{t:'Restore the starter lists',d:'Adds back any missing starter groceries, activities, meals, songs, games and packing items. Nothing is removed.',run:function(){
    return fetch('data/starters.json').then(function(r){return r.json();}).then(function(ops){
      var have={};['gro','itin','meals','songs','games','packing','gpack'].forEach(function(k){list(k).forEach(function(x){have[(SUBS[k].coll||k)+'/'+x.id]=1;});});
      var jobs=ops.filter(function(o){return !have[o.path];}).map(function(o){return function(){var d=Object.assign({},o.data);if(o.path.indexOf('packing/')!==0){d.ts=Date.now();}return S.db.doc(o.path).set(d);};});
      return bulk('Restoring starters',jobs);});}}
};
var RESET_ORDER=['cars','groUncheck','plans','meals','packing','fun','potluck','hotpot','feed','starters','chat','groDelete','cup','money','guest','photos','critters'];
function openLeaderTools(){
  if(!isAdmin())return;
  openModal('<h2>Cabin settings</h2><p class="fine">Changes here happen for everyone. Red ones ask you to type RESET first.</p>'+
    '<div class="lt-sec"><h3 class="hand-h">Photo backup</h3><p class="fine">Photos already live in the cabin’s cloud storage, so refreshing never loses them. This saves a copy of all of them to your phone or computer as one zip file.</p><button class="btn" data-act="zipPhotos">Download all photos ('+list('photos').length+')</button></div>'+
    '<div class="lt-sec"><h3 class="hand-h">Critters</h3><div id="ltCrit">'+critBlock()+'</div></div>'+
    '<div class="lt-sec"><h3 class="hand-h">Tidy up</h3><div class="lt-grid">'+RESET_ORDER.map(function(k){var r=RESETS[k];return '<div class="lt-item'+(r.big?' big':'')+'"><b>'+esc(r.t)+'</b><span>'+esc(r.d)+'</span><button class="btn sm '+(r.big?'':'ghost')+'" data-act="doReset" data-k="'+k+'">'+(k==='starters'?'Restore':'Reset')+'</button></div>';}).join('')+
    '<div class="lt-item big"><b>Fresh start: everything</b><span>Runs every reset except photos and critters, then restores the starter lists.</span><button class="btn sm" data-act="doReset" data-k="_all">Reset all</button></div></div></div>'+
    '<div class="lt-sec"><h3 class="hand-h">Password</h3>'+(S.isOwner?'<form class="row wrap" data-form="adminNewPw"><input name="pw" type="password" minlength="6" placeholder="New password (6+ characters)" required autocomplete="new-password"><button class="btn sm">Change</button></form>':'<p class="fine">Only the cabin owner’s account can change the password.</p>')+
    (window.CABIN_STANDALONE?'<button class="btn sm ghost" data-act="adminLogout" style="margin-top:8px">Log out of Nihith on this device</button>':'<button class="btn sm ghost" data-act="forgetDevice" style="margin-top:8px">Lock settings on this device</button>')+'</div>');
}
ACT.leaderTools=openLeaderTools;
function moveReqs(){return list('moves').filter(function(m){return m.id!==ADMIN_CHAR&&CREW.some(function(c){return c.k===m.id;});});}
function critBlock(){
  var reqs=moveReqs();
  return (reqs.length?'<div class="lt-rq">'+reqs.map(function(m){return '<div class="lt-rqi">'+av(m.id)+'<div><b>'+esc(nm(m.id))+' wants to move to a new phone</b><span class="fine">Asked '+ago(m.at)+'. Only okay it if they told you.</span></div><div class="row"><button class="btn sm" data-act="approveMove" data-k="'+m.id+'">Move</button><button class="btn sm ghost" data-act="ignoreMove" data-k="'+m.id+'">No</button></div></div>';}).join('')+'</div>':'')+
    '<p class="fine">Release a critter if someone picked the wrong one. They can then pick again.</p><div class="lt-crit">'+
    CREW.filter(function(c){return c.k!==ADMIN_CHAR;}).map(function(c){var doc=S.prof[c.k];return '<div class="lt-c">'+av(c.k)+'<b>'+esc(c.name)+'</b>'+(doc?'<button class="btn sm ghost" data-act="release" data-k="'+c.k+'">Release</button>':'<span class="fine">not picked yet</span>')+'</div>';}).join('')+'</div>';
}
R.critBlock=function(){var el=$('#ltCrit');if(el)el.innerHTML=critBlock();};
on(['crew','moves'],'critBlock');
var seenReqs=null;
R.moveNote=function(){
  var ids=moveReqs().map(function(m){return m.id;});
  if(seenReqs&&isAdmin()){ids.filter(function(k){return seenReqs.indexOf(k)<0;}).forEach(function(k){toast(nm(k)+' asked to move to a new phone. Okay it in Settings.');});}
  if(S.loaded.moves)seenReqs=ids;
};
on(['moves','me'],'moveNote');
ACT.approveMove=function(t){
  if(!isAdmin())return;var k=t.dataset.k,req=list('moves').find(function(m){return m.id===k;}),doc=S.prof[k],back=!!$('#ltCrit');if(!req)return;
  if(S.claim[req.uid]&&S.claim[req.uid]!==k){toast('That phone already picked '+nm(S.claim[req.uid])+'. Release that one first.');return;}
  if(!doc){S.db.doc('moves/'+k).delete().then(function(){toast(nm(k)+' is free now, so they can just pick it.');}).catch(wErr);return;}
  ask('Move '+nm(k)+' to the new phone?','Move it','Their outfit and status come along. The old phone stops being '+nm(k)+'.','Cancel').then(function(y){
    if(back)openLeaderTools();if(!y)return;var d=Object.assign({},doc);delete d.id;delete d.moveToken;
    serial('crew/'+doc.id,function(){return S.db.doc('crew/'+doc.id).delete();})
      .then(function(){return S.db.doc('crew/'+req.uid).set(d).catch(function(e){return S.db.doc('crew/'+doc.id).set(d).then(function(){throw e;});});})
      .then(function(){return S.db.doc('moves/'+k).delete();})
      .then(function(){toast(nm(k)+' moved to the new phone.');}).catch(wErr);
  });
};
ACT.ignoreMove=function(t){if(!isAdmin())return;S.db.doc('moves/'+t.dataset.k).delete().catch(wErr);};
ACT.doReset=function(t){
  if(!isAdmin())return;var k=t.dataset.k,r=RESETS[k],big=k==='_all'||(r&&r.big),title=k==='_all'?'Fresh start for everything':r.t;
  var go=function(){closeModal();
    if(k==='_all'){var seq=['cars','groUncheck','plans','meals','packing','fun','potluck','hotpot','chat','cup','money','guest','feed','starters'];return seq.reduce(function(p,x){return p.then(function(){return RESETS[x].run();});},Promise.resolve()).then(function(){feed('The cabin got a fresh start.');celebrate('Fresh start!');});}
    r.run().then(function(){feed('Tidy-up: '+r.t.toLowerCase()+'.');});};
  if(big){openModal('<h2>'+esc(title)+'?</h2><p>This changes things for everyone and can’t be undone. Type <b>RESET</b> to go ahead.</p><form data-form="confirmReset"><input name="w" autocomplete="off" placeholder="RESET" required><button class="btn">Do it</button></form>');S.ui.resetGo=go;}
  else ask(title+'?','Yes, reset').then(function(y){if(y)go();});
};
FORMS.confirmReset=function(f){if(f.w.value.trim().toUpperCase()!=='RESET'){toast('Type RESET to confirm.');return;}var g=S.ui.resetGo;S.ui.resetGo=null;if(g)g();};
FORMS.adminNewPw=function(f){var v=f.pw.value;if(v.length<6){toast('Use at least 6 characters.');return;}
  if(window.CABIN_STANDALONE){cabinRpc('set_admin_password',{new_pw:v}).then(function(ok){toast(ok?'Password changed. Other phones will need the new one.':'Couldn\u2019t change it.');if(ok)f.reset();},function(){toast('Couldn\u2019t change it.');});return;}sha256(v).then(function(h){return serial('admin/settings',function(){return S.db.doc('admin/settings').set({pwHash:h,ts:Date.now()});}).then(function(){lsSet('cc-admin-ok',h);toast('Password changed. Other devices will need the new one.');f.reset();});}).catch(function(e){wErr(e);});};
ACT.forgetDevice=function(){lsSet('cc-admin-ok','');closeModal();toast('Settings locked on this device.');renderAll();};

/* photo downloads (everyone can save one; the leader can zip them all) */
var DL=null;
function extFor(type){return /png/.test(type)?'png':/gif/.test(type)?'gif':/webp/.test(type)?'webp':'jpg';}
function saveFile(name,data){
  return (DL?Promise.resolve(DL):claude.use('downloads')).then(function(d){DL=d;if(!d){toast('Saving files isn’t available here. Try the Claude app or a browser.');throw 0;}return d.save({filename:name,data:data});})
   .then(function(){toast('Saved!');},function(e){if(!e)return;var c=e.code;if(c==='declined')return;if(c==='host_unavailable')toast('This app can’t save files. Open the cabin in a browser to save.');else if(c==='rate_limited')toast('One moment, then try again.');else toast('Couldn’t save that file.');});
}
ACT.savePhoto=function(t){var p=list('photos').find(function(x){return x.id===t.dataset.id;});if(!p)return;blobFetch(p.asset).then(function(b){return saveFile('cabin-club-'+(p.caption||'photo').replace(/[^a-z0-9]+/gi,'-').slice(0,40)+'.'+extFor(b.type),b);}).catch(function(){toast('Couldn’t load that photo.');});};
function loadJSZip(){return window.JSZip?Promise.resolve(window.JSZip):new Promise(function(res,rej){var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=function(){res(window.JSZip);};s.onerror=rej;document.head.appendChild(s);});}
ACT.zipPhotos=function(){
  var ps=list('photos');if(!ps.length){toast('No photos yet.');return;}
  closeModal();status('Packing photos into a zip… 0/'+ps.length);
  loadJSZip().then(function(JSZip){var zip=new JSZip(),i=0;
    return ps.reduce(function(p,ph,n){return p.then(function(){return blobFetch(ph.asset).then(function(b){zip.file(String(n+1).padStart(3,'0')+'-'+(ph.caption||'photo').replace(/[^a-z0-9]+/gi,'-').slice(0,40)+'.'+extFor(b.type),b);i++;status('Packing photos into a zip… '+i+'/'+ps.length);}).catch(function(){});});},Promise.resolve())
      .then(function(){return zip.generateAsync({type:'blob'});});})
  .then(function(blob){status('');return saveFile('cabin-club-photos.zip',blob);})
  .catch(function(){status('');toast('Couldn’t build the zip. Try again in a moment.');});
};

/* small, low-key settings link (footer), only for Nihith on an unlocked device */
R.leader=function(){
  var el=$('#leaderCard');if(!el)return;
  if(S.me===ADMIN_CHAR&&!deviceOK()){el.hidden=false;paint(el,'<button class="set-link" data-act="unlockLeader">Settings</button>');return;}
  el.hidden=!isAdmin();if(el.hidden)return;
  var n=window.CABIN_STANDALONE?moveReqs().length:0;
  paint(el,'<button class="set-link" data-act="leaderTools">Settings'+(n?' <span class="set-dot">'+n+'</span>':'')+'</button>'+(window.CABIN_STANDALONE?'<button class="set-link" data-act="adminLogout">Log out</button>':''));
};
on(['me','crew','admin','moves'],'leader');
ACT.unlockLeader=function(){askAdminPassword(function(){renderAll();openLeaderTools();});};

/* Nihith can log out on a device and log back in anywhere with the password */
ACT.adminLogout=function(){
  ask('Log out of Nihith on this device?','Log out','You can log back in any time by tapping Nihith and entering the password.','Stay logged in').then(function(y){
    if(!y)return;
    cabinRpc('leave_admin').then(function(){cabinSetOwner(false);S.isOwner=false;rebuildCrew();renderAll();toast('Logged out.');setTimeout(openEntrance,300);},function(){toast('Couldn\u2019t log out right now. Try again.');});
  });
};
