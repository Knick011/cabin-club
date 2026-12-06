/* ===== Stand-alone backend (GitHub Pages + Supabase) =====
   Inside Claude this file does nothing. Anywhere else it provides the same
   claude.use('db'|'user'|'room'|'assets'|'downloads') the app already uses,
   backed by Supabase, plus sign-in, photo URLs and the installable-app bits. */
(function(){
  if(window.claude&&typeof window.claude.use==='function')return;
  var CFG=window.CABIN_CONFIG||{};
  var SUPA_LOCAL='js/vendor/supabase-2.120.0.js',SUPA_CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  var sb=null,session=null,owner=false,cache={},collReady={},listeners={},urlCache={},urlWant={},urlTimer=0;
  var saved={},persistT=0,live=null,liveTry=0,liveT=0,hiddenAt=0,syncing=null,queue=[],flushing=null;
  function lsG(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
  function lsS(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  function fire(n,d){try{window.dispatchEvent(new CustomEvent(n,{detail:d}));}catch(e){}}
  /* last-known copy of the cabin's notes, so it opens instantly (and with no signal) */
  (function(){var c=lsG('cc-cache',null);if(c&&c.v===1&&c.d){cache=c.d;Object.keys(cache).forEach(function(p){saved[collOf(p)]=true;});}queue=lsG('cc-queue',[])||[];})();
  function persist(){clearTimeout(persistT);persistT=setTimeout(function(){lsS('cc-cache',{v:1,at:Date.now(),d:cache});},700);}
  /* is this a "no signal" error (worth retrying) rather than a real refusal? */
  function netErr(e){if(!e)return false;var m=(e.message||e.msg||e.details||String(e))+'';return !navigator.onLine||/fetch|network|load failed|timed? ?out|abort|offline|connection|ECONN|502|503|504/i.test(m)&&!/permission|policy|denied|row-level|violates|duplicate/i.test(m);}
  /* every request gets a time limit so a weak signal never leaves things hanging */
  function timedFetch(u,o){
    var ms=/\/storage\//.test(String(u))?120000:15000,ctl=window.AbortController?new AbortController():null,t;
    o=Object.assign({},o||{});if(ctl){if(o.signal&&o.signal.addEventListener)o.signal.addEventListener('abort',function(){ctl.abort();});o.signal=ctl.signal;t=setTimeout(function(){ctl.abort();},ms);}
    return fetch(u,o).then(function(r){clearTimeout(t);return r;},function(e){clearTimeout(t);throw e;});
  }
  var SIGNED_TTL=60*60*24*6;

  function clone(o){return o==null?o:JSON.parse(JSON.stringify(o));}
  function newId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10);}
  function collOf(p){return p.split('/')[0];}
  function deepMerge(a,b){var r=Object.assign({},a||{});Object.keys(b||{}).forEach(function(k){var v=b[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k]))r[k]=deepMerge(r[k],v);else r[k]=v;});return r;}
  function emit(coll){persist();(listeners[coll]||[]).forEach(function(fn){try{fn();}catch(e){console.error(e);}});}
  function dbErr(e){var m=(e&&(e.message||e.msg))||String(e);var c=/permission|policy|denied|missing|P0002|row-level/i.test(m)?'invalid_argument':'unavailable';return {code:c,message:m};}
  function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}

  /* ---------- sign-in screen ---------- */
  function gate(html){if(!document.body){document.addEventListener('DOMContentLoaded',function(){gate(html);});return null;}var g=document.getElementById('gate');if(!g){g=document.createElement('div');g.id='gate';g.className='gate';document.body.appendChild(g);}g.innerHTML='<div class="gate-card"><img src="img/cabin.png" alt="" width="72"><h1>The Cabin Club</h1>'+html+'</div>';g.hidden=false;return g;}
  function hideGate(){var g=document.getElementById('gate');if(g)g.hidden=true;}
  function role(){return sb.rpc('my_role').then(function(r){if(r.error)throw r.error;lsS('cc-role',{uid:session.user.id,r:r.data});return r.data;});}
  function knownRole(){var c=lsG('cc-role',null);return c&&session&&c.uid===session.user.id?c.r:null;}

  /* ---------- start-up ---------- */
  var ready=(function(){
    if(!CFG.supabaseUrl||!CFG.supabaseAnonKey||/YOUR_/.test(CFG.supabaseUrl+CFG.supabaseAnonKey)){gate('<p>Almost there! The cabin isn’t connected to its database yet.</p><p class="fine">Nihith still needs to add the Supabase key to <code>js/config.js</code>.</p>');return Promise.reject('no config');}
    return loadScript(SUPA_LOCAL).catch(function(){return loadScript(SUPA_CDN);}).then(function(){
      sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false},global:{fetch:timedFetch}});
      return sb.auth.getSession();
    }).then(function(r){session=r.data.session;if(session)return;
      return sb.auth.signInAnonymously().then(function(a){if(a.error)throw a.error;session=a.data.session;});})
    .then(function(){var m=/[?&]move=([a-z]+)\.([A-Za-z0-9]+)/.exec(location.search);if(!m)return;
      return sb.rpc('move_critter',{p_char:m[1],p_token:m[2]}).then(function(r){try{history.replaceState(null,'',location.pathname+location.hash);}catch(e){}
        setTimeout(function(){if(typeof toast==='function')toast(r.data?'Your critter moved to this phone!':'That move link didn\u2019t work (already used, or this phone already has a critter).');},1500);});})
    .then(function(){
      var k=knownRole();
      if(k!=null){role().then(function(r){if((r==='owner')!==owner){owner=r==='owner';fire('cabin:role',owner);}}).catch(function(){});return k;}
      return role().catch(function(e){if(netErr(e))return 'member';throw e;});
    })
    .then(function(r){
      owner=r==='owner';hideGate();
      try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});}catch(e){}
      connectLive();
      sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT')location.reload();});
      setTimeout(flushQueue,1500);setInterval(function(){if(queue.length)flushQueue();},30000);
    }).catch(function(e){if(e!=='no config'){var m=(e&&e.message)||String(e);gate(netErr(e)?'<p>No signal right now, and this phone hasn\u2019t opened the cabin before.</p><p class="fine">Connect to Wi-Fi or data once, and after that it opens even offline.</p><button class="btn" onclick="location.reload()">Try again</button>':'<p>The cabin couldn\u2019t open.</p><p class="fine">'+(/anonymous/i.test(m)?'Anonymous sign-ins are switched off in Supabase (Authentication > Sign In / Providers).':m.replace(/[<>&]/g,''))+'</p><button class="btn" onclick="location.reload()">Try again</button>');}throw e;});
  })();

  /* ---------- live updates, and catching up after the phone sleeps ---------- */
  function connectLive(){
    clearTimeout(liveT);if(!sb)return;
    if(live){try{sb.removeChannel(live);}catch(e){}live=null;}
    var ch=live=sb.channel('docs-live-'+Date.now().toString(36));
    ch.on('postgres_changes',{event:'*',schema:'public',table:'docs'},function(pl){
      var row=pl.new&&pl.new.path?pl.new:null,old=pl.old||{};
      if(pl.eventType==='DELETE'){if(old.path&&!pendingFor(old.path)){delete cache[old.path];emit(collOf(old.path));}return;}
      if(row){if(collOf(row.path)==='crew'){refetch('crew').catch(function(){});return;}if(pendingFor(row.path))return;cache[row.path]=row.data||{};emit(collOf(row.path));}
    }).subscribe(function(st){
      if(ch!==live)return;
      if(st==='SUBSCRIBED'){liveTry=0;fire('cabin:live',true);refetchAll();}
      else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED'){fire('cabin:live',false);liveTry++;clearTimeout(liveT);liveT=setTimeout(connectLive,Math.min(30000,1000*Math.pow(2,liveTry)));}
    });
  }
  function refetchAll(){return Promise.all(Object.keys(collReady).map(function(c){return refetch(c).catch(function(){});}));}
  function liveOk(){return live&&live.state==='joined';}
  /* bring everything up to date: used after waking up, coming back online, or pull-to-refresh */
  window.cabinSync=function(force){
    if(!sb||!session)return Promise.resolve();
    if(syncing)return syncing;
    fire('cabin:sync',true);
    syncing=flushQueue().then(function(){if(!liveOk())connectLive();return refetchAll();})
      .then(function(){if(roomCh&&roomCh.state!=='joined'){try{sb.removeChannel(roomCh);}catch(e){}roomCh=null;room();}})
      .catch(function(){}).then(function(){syncing=null;fire('cabin:sync',false);});
    return syncing;
  };
  document.addEventListener('visibilitychange',function(){
    if(document.hidden){hiddenAt=Date.now();return;}
    if(hiddenAt&&Date.now()-hiddenAt>15000||!liveOk())window.cabinSync();
    hiddenAt=0;
  });
  addEventListener('pageshow',function(e){if(e.persisted)window.cabinSync();});
  addEventListener('online',function(){fire('cabin:online',true);window.cabinSync();});
  addEventListener('offline',function(){fire('cabin:online',false);});

  /* ---------- changes made with no signal wait here and go out later ---------- */
  function pendingFor(p){return queue.some(function(q){return q.path===p;});}
  function saveQueue(){lsS('cc-queue',queue);fire('cabin:queue',queue.length);}
  function applyOp(q){if(q.op==='set')cache[q.path]=clone(q.data);else if(q.op==='update')cache[q.path]=deepMerge(cache[q.path]||{},clone(q.data));else if(q.op==='delete')delete cache[q.path];}
  function sendOp(q){
    var r=q.op==='set'?sb.from('docs').upsert({path:q.path,coll:collOf(q.path),data:q.data}):q.op==='update'?sb.rpc('merge_doc',{p_path:q.path,p_patch:q.data}):sb.from('docs').delete().eq('path',q.path);
    return Promise.resolve(r).then(function(res){if(res&&res.error)throw res.error;},function(e){throw e;});
  }
  function enqueue(q){queue.push(q);saveQueue();}
  function flushQueue(){
    if(flushing)return flushing;if(!queue.length||!sb)return Promise.resolve();
    flushing=(function next(){
      if(!queue.length)return Promise.resolve();
      var q=queue[0];
      return sendOp(q).then(function(){queue.shift();saveQueue();return next();},function(e){
        if(netErr(e))throw e;
        queue.shift();saveQueue();fire('cabin:dropped',{path:q.path,message:(e&&e.message)||''});
        return refetch(collOf(q.path)).catch(function(){}).then(next);
      });
    })().catch(function(){}).then(function(){flushing=null;if(!queue.length)fire('cabin:synced');});
    return flushing;
  }
  /* try now; if there's no signal, keep the change on the phone and send it later */
  function write(q,prev){
    applyOp(q);emit(collOf(q.path));
    if(queue.length){enqueue(q);flushQueue();return Promise.resolve();}
    return sendOp(q).catch(function(e){
      if(netErr(e)){enqueue(q);fire('cabin:queued',q.path);return;}
      if(prev===undefined)delete cache[q.path];else cache[q.path]=prev;emit(collOf(q.path));throw dbErr(e);
    });
  }

  ready.catch(function(){});

  /* ---------- db: the same small API the app already speaks ---------- */
  function refetch(coll){
    return sb.from('docs').select('path,data').eq('coll',coll).then(function(r){
      if(r.error)throw r.error;
      Object.keys(cache).forEach(function(p){if(collOf(p)===coll)delete cache[p];});
      (r.data||[]).forEach(function(row){cache[row.path]=row.data||{};});
      queue.forEach(function(q){if(collOf(q.path)===coll)applyOp(q);});
      saved[coll]=false;emit(coll);
    });
  }
  /* first load: wait for the server, but if there's no signal fall back to the saved copy */
  function ensure(coll){return collReady[coll]||(collReady[coll]=refetch(coll).catch(function(e){collReady[coll]=null;if(netErr(e)&&saved[coll]!==undefined){setTimeout(function(){ensure(coll).catch(function(){});},20000);return;}throw e;}));}
  function mkDoc(p,fc){var d=cache[p];return {id:p.split('/')[1],exists:d!==undefined,data:function(){return d;},metadata:{fromCache:!!fc,hasPendingWrites:false}};}
  function query(coll,ord,lim){
    function snap(){
      var fc=!!saved[coll],docs=Object.keys(cache).filter(function(p){var s=p.split('/');return s.length===2&&s[0]===coll;}).map(function(p){return mkDoc(p,fc);});
      if(ord){var f=ord[0],dir=ord[1]==='desc'?-1:1;docs.sort(function(a,b){var x=a.data()[f],y=b.data()[f];if(x===undefined)return 1;if(y===undefined)return -1;return (x>y?1:x<y?-1:0)*dir;});}
      else docs.sort(function(a,b){return a.id<b.id?-1:1;});
      if(lim)docs=docs.slice(0,lim);
      return {docs:docs,size:docs.length,empty:!docs.length,docChanges:function(){return [];},metadata:{fromCache:fc,hasPendingWrites:false}};
    }
    return {path:coll,
      where:function(){return this;},orderBy:function(f,d){return query(coll,[f,d||'asc'],lim);},limit:function(n){return query(coll,ord,n);},
      doc:function(id){return docRef(coll+'/'+(id||newId()));},
      add:function(d){var r=this.doc();return r.set(d).then(function(){return r;});},
      get:function(){return ensure(coll).then(snap);},
      onSnapshot:function(next,err){var fn=function(){next(snap());};(listeners[coll]=listeners[coll]||[]).push(fn);if(saved[coll])setTimeout(fn,0);ensure(coll).then(fn,function(e){if(err)err(dbErr(e));});return function(){listeners[coll]=(listeners[coll]||[]).filter(function(x){return x!==fn;});};}
    };
  }
  function docRef(path){
    var coll=collOf(path);
    return {id:path.split('/')[1],path:path,
      get:function(){return ensure(coll).then(function(){return mkDoc(path);});},
      set:function(d){return write({op:'set',path:path,data:clone(d)},cache[path]);},
      update:function(d){if(cache[path]===undefined)return ensure(coll).then(function(){if(cache[path]===undefined)throw {code:'invalid_argument',message:'missing'};return docRef(path).update(d);});
        return write({op:'update',path:path,data:clone(d)},cache[path]);},
      delete:function(){return write({op:'delete',path:path},cache[path]);},
      onSnapshot:function(next,err){var fn=function(){next(mkDoc(path,saved[coll]));};(listeners[coll]=listeners[coll]||[]).push(fn);ensure(coll).then(fn,function(e){if(err)err(dbErr(e));});return function(){listeners[coll]=(listeners[coll]||[]).filter(function(x){return x!==fn;});};},
      acquire:function(){return Promise.resolve({acquired:true});},
      collection:function(c){return query(path+'/'+c);}
    };
  }
  var DB={doc:docRef,collection:function(c){return query(c);}};

  /* ---------- user ---------- */
  var USER={id:function(){return Promise.resolve(session.user.id);},isOwner:function(){return Promise.resolve(owner);},canEdit:function(){return Promise.resolve(owner);},can:function(){return Promise.resolve(true);},me:function(){return Promise.resolve({id:session.user.id});},profiles:function(){return Promise.resolve({});},search:function(){return Promise.resolve([]);}};

  /* ---------- room (who's online) ---------- */
  var roomCh=null,myState={},peerFns=[];
  function room(){
    if(roomCh)return ROOM;
    roomCh=sb.channel('cabin-room',{config:{presence:{key:session.user.id}}});
    roomCh.on('presence',{event:'sync'},function(){var st=roomCh.presenceState(),peers=Object.keys(st).map(function(k){return {by:k,presence:(st[k][0]||{}),isMe:k===session.user.id,sameTab:false,kind:'viewer',guest:false};});peerFns.forEach(function(f){f({peers:peers,joined:[],left:[],updated:[]});});});
    var me=roomCh;me.subscribe(function(s){if(s==='SUBSCRIBED'&&me===roomCh)me.track(myState);});
    return ROOM;
  }
  var ROOM={presence:function(p){Object.keys(p).forEach(function(k){if(p[k]===null)delete myState[k];else myState[k]=p[k];});return roomCh?roomCh.track(myState):Promise.resolve();},onPeers:function(fn){peerFns.push(fn);return function(){peerFns=peerFns.filter(function(x){return x!==fn;});};},emit:function(){return Promise.resolve();},on:function(){return function(){};},peers:function(){return [];},connected:function(){return true;}};

  /* ---------- assets (photos) ---------- */
  var ASSETS={
    upload:function(file){var ext=(file.type.split('/')[1]||'jpg').replace('jpeg','jpg'),name=newId()+'.'+ext;
      return sb.storage.from('photos').upload(name,file,{contentType:file.type,upsert:false}).then(function(r){if(r.error)throw r.error;return {id:name,url:'',sizeBytes:file.size,contentType:file.type};});},
    delete:function(id){return sb.storage.from('photos').remove([id]);},
    list:function(){return Promise.resolve({assets:[],usage:{}});}
  };
  var BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  window.blobSrc=function(id){
    if(!id)return BLANK;var c=urlCache[id];if(c&&c.exp>Date.now())return c.url;
    urlWant[id]=1;clearTimeout(urlTimer);urlTimer=setTimeout(fetchUrls,40);return BLANK;
  };
  function fetchUrls(){
    var ids=Object.keys(urlWant);urlWant={};if(!ids.length||!sb)return;
    sb.storage.from('photos').createSignedUrls(ids,SIGNED_TTL).then(function(r){
      (r.data||[]).forEach(function(x){if(x.signedUrl)urlCache[x.path]={url:x.signedUrl,exp:Date.now()+(SIGNED_TTL-3600)*1000};});
      if(typeof renderAll==='function')renderAll();
    });
  }
  window.blobFetch=function(id){return sb.storage.from('photos').download(id).then(function(r){if(r.error)throw r.error;return r.data;});};

  /* ---------- downloads ---------- */
  var DOWNLOADS={save:function(o){var blob=o.data instanceof Blob?o.data:new Blob([o.data]),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=o.filename;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(url);a.remove();},4000);return Promise.resolve({status:'saved'});}};

  var NS={db:function(){return DB;},user:function(){return USER;},room:function(){return room();},assets:function(){return ASSETS;},downloads:function(){return DOWNLOADS;}};
  window.claude={use:function(name){return ready.then(function(){return NS[name]?NS[name]():null;},function(){return null;});}};
  window.CABIN_STANDALONE=true;
  window.cabinRpc=function(n,a){return ready.then(function(){return sb.rpc(n,a||{});}).then(function(r){if(r.error)throw r.error;return r.data;});};
  window.cabinSetOwner=function(v){owner=!!v;if(session)lsS('cc-role',{uid:session.user.id,r:owner?'owner':'member'});};
  window.cabinQueue=function(){return queue.length;};

  /* ---------- installable app ---------- */
  if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});
  var deferredInstall=null;
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredInstall=e;if(typeof mark==='function')mark('install');});
  window.cabinInstall=function(){if(deferredInstall){deferredInstall.prompt();deferredInstall=null;if(typeof mark==='function')mark('install');}};
  window.cabinCanInstall=function(){return !!deferredInstall;};
})();
