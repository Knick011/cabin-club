/* ===== Stand-alone backend (GitHub Pages + Supabase) =====
   Inside Claude this file does nothing. Anywhere else it provides the same
   claude.use('db'|'user'|'room'|'assets'|'downloads') the app already uses,
   backed by Supabase, plus sign-in, photo URLs and the installable-app bits. */
(function(){
  if(window.claude&&typeof window.claude.use==='function')return;
  var CFG=window.CABIN_CONFIG||{};
  var SUPA_JS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  var sb=null,session=null,owner=false,cache={},collReady={},listeners={},urlCache={},urlWant={},urlTimer=0;
  var SIGNED_TTL=60*60*24*6;

  function clone(o){return o==null?o:JSON.parse(JSON.stringify(o));}
  function newId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10);}
  function collOf(p){return p.split('/')[0];}
  function deepMerge(a,b){var r=Object.assign({},a||{});Object.keys(b||{}).forEach(function(k){var v=b[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k]))r[k]=deepMerge(r[k],v);else r[k]=v;});return r;}
  function emit(coll){(listeners[coll]||[]).forEach(function(fn){try{fn();}catch(e){console.error(e);}});}
  function dbErr(e){var m=(e&&(e.message||e.msg))||String(e);var c=/permission|policy|denied|missing|P0002|row-level/i.test(m)?'invalid_argument':'unavailable';return {code:c,message:m};}
  function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s);});}

  /* ---------- sign-in screen ---------- */
  function gate(html){var g=document.getElementById('gate');if(!g){g=document.createElement('div');g.id='gate';g.className='gate';document.body.appendChild(g);}g.innerHTML='<div class="gate-card"><img src="img/cabin.png" alt="" width="72"><h1>The Cabin Club</h1>'+html+'</div>';g.hidden=false;return g;}
  function hideGate(){var g=document.getElementById('gate');if(g)g.hidden=true;}
  function toEmail(n){n=String(n||'').trim().toLowerCase();if(n.indexOf('@')>0)return n;var slug=n.replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'');return slug?slug+'.cabin@example.com':'';}
  function signInScreen(){
    return new Promise(function(resolve){
      var mode='in';
      function draw(msg){
        gate('<p>'+(mode==='in'?'Welcome back! Sign in to the cabin.':'First time here? Make a login. No email needed.')+'</p>'+
          '<form id="gateForm"><input name="name" autocomplete="username" autocapitalize="none" placeholder="Your name (e.g. abby)" required maxlength="40">'+
          '<input name="pw" type="password" autocomplete="'+(mode==='in'?'current-password':'new-password')+'" placeholder="'+(mode==='in'?'Password':'Make a password (6+ characters)')+'" minlength="6" required>'+
          (mode==='up'?'<input name="code" autocapitalize="none" autocomplete="off" placeholder="Cabin code (ask Nihith)" required>':'')+
          '<button class="btn">'+(mode==='in'?'Come inside':'Join the cabin')+'</button></form>'+
          '<p class="gate-msg">'+(msg||'')+'</p>'+
          '<button class="gate-swap" id="gateSwap">'+(mode==='in'?'First time? Make a login':'Already have a login? Sign in')+'</button>'+
          '<p class="fine">Remember your name and password: you’ll use them on any other phone or computer.</p>');
        document.getElementById('gateSwap').onclick=function(){mode=mode==='in'?'up':'in';draw();};
        document.getElementById('gateForm').onsubmit=function(e){e.preventDefault();var f=e.target,em=toEmail(f.name.value),pw=f.pw.value,code=f.code?f.code.value:'';
          if(!em){draw('Type a name with at least one letter or number.');return;}
          f.querySelector('button').disabled=true;
          var p=mode==='in'?sb.auth.signInWithPassword({email:em,password:pw}):sb.auth.signUp({email:em,password:pw});
          p.then(function(r){
            if(r.error){var m=r.error.message||'';draw(/invalid login/i.test(m)?'That name and password don’t match. First time? Tap “Make a login”.':/registered|exists/i.test(m)?(mode==='up'?'That name is taken. Pick another, or sign in if it’s yours.':m):m);return;}
            if(!r.data.session){draw('Login made, but “Confirm email” is still on in Supabase. Nihith needs to switch it off.');return;}
            session=r.data.session;
            if(mode==='up')return sb.rpc('join_cabin',{code:code}).then(function(){resolve();});
            resolve();
          });};
      }
      draw();
    });
  }
  function codeScreen(){
    return new Promise(function(resolve){
      function draw(msg){
        gate('<p>One last thing: enter the cabin code to get inside.</p><form id="codeForm"><input name="code" autocapitalize="none" autocomplete="off" placeholder="Cabin code" required><button class="btn">Unlock the cabin</button></form><p class="gate-msg">'+(msg||'')+'</p><button class="gate-swap" id="gateOut">Sign out</button>');
        document.getElementById('gateOut').onclick=function(){sb.auth.signOut().then(function(){location.reload();});};
        document.getElementById('codeForm').onsubmit=function(e){e.preventDefault();var b=e.target.querySelector('button');b.disabled=true;
          sb.rpc('join_cabin',{code:e.target.code.value}).then(function(r){if(r.error){draw(r.error.message);return;}if(r.data===true)resolve();else draw('That code isn’t right. Check with Nihith.');});};
      }
      draw();
    });
  }
  function role(){return sb.rpc('my_role').then(function(r){if(r.error)throw r.error;return r.data;});}
  window.cabinSignOut=function(){if(sb)sb.auth.signOut().then(function(){location.reload();});};

  /* ---------- start-up ---------- */
  var ready=(function(){
    if(!CFG.supabaseUrl||/YOUR_/.test(CFG.supabaseUrl)){gate('<p>Almost there! The cabin isn’t connected to its database yet.</p><p class="fine">Put your Supabase project URL and public key into <code>js/config.js</code> (see SETUP.md).</p>');return Promise.reject('no config');}
    return loadScript(SUPA_JS).then(function(){
      sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});
      return sb.auth.getSession();
    }).then(function(r){session=r.data.session;if(!session)return signInScreen();})
    .then(role).then(function(r){if(r)return r;return codeScreen().then(role);})
    .then(function(r){
      if(!r)throw 'not member';
      owner=r==='owner';hideGate();
      sb.channel('docs-live').on('postgres_changes',{event:'*',schema:'public',table:'docs'},function(pl){
        var row=pl.new&&pl.new.path?pl.new:null,old=pl.old||{};
        if(pl.eventType==='DELETE'){if(old.path){delete cache[old.path];emit(collOf(old.path));}return;}
        if(row){cache[row.path]=row.data||{};emit(collOf(row.path));}
      }).subscribe(function(st){if(st==='SUBSCRIBED'){Object.keys(collReady).forEach(function(c){refetch(c);});}});
      sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT')location.reload();});
    });
  })();

  /* ---------- db: the same small API the app already speaks ---------- */
  function refetch(coll){
    return sb.from('docs').select('path,data').eq('coll',coll).then(function(r){
      if(r.error)throw r.error;
      Object.keys(cache).forEach(function(p){if(collOf(p)===coll)delete cache[p];});
      (r.data||[]).forEach(function(row){cache[row.path]=row.data||{};});emit(coll);
    });
  }
  function ensure(coll){return collReady[coll]||(collReady[coll]=refetch(coll).catch(function(e){collReady[coll]=null;throw e;}));}
  function mkDoc(p){var d=cache[p];return {id:p.split('/')[1],exists:d!==undefined,data:function(){return d;},metadata:{fromCache:false,hasPendingWrites:false}};}
  function query(coll,ord,lim){
    function snap(){
      var docs=Object.keys(cache).filter(function(p){var s=p.split('/');return s.length===2&&s[0]===coll;}).map(mkDoc);
      if(ord){var f=ord[0],dir=ord[1]==='desc'?-1:1;docs.sort(function(a,b){var x=a.data()[f],y=b.data()[f];if(x===undefined)return 1;if(y===undefined)return -1;return (x>y?1:x<y?-1:0)*dir;});}
      else docs.sort(function(a,b){return a.id<b.id?-1:1;});
      if(lim)docs=docs.slice(0,lim);
      return {docs:docs,size:docs.length,empty:!docs.length,docChanges:function(){return [];},metadata:{fromCache:false,hasPendingWrites:false}};
    }
    return {path:coll,
      where:function(){return this;},orderBy:function(f,d){return query(coll,[f,d||'asc'],lim);},limit:function(n){return query(coll,ord,n);},
      doc:function(id){return docRef(coll+'/'+(id||newId()));},
      add:function(d){var r=this.doc();return r.set(d).then(function(){return r;});},
      get:function(){return ensure(coll).then(snap);},
      onSnapshot:function(next,err){var fn=function(){next(snap());};(listeners[coll]=listeners[coll]||[]).push(fn);ensure(coll).then(fn,function(e){if(err)err(dbErr(e));});return function(){listeners[coll]=(listeners[coll]||[]).filter(function(x){return x!==fn;});};}
    };
  }
  function docRef(path){
    var coll=collOf(path);
    return {id:path.split('/')[1],path:path,
      get:function(){return ensure(coll).then(function(){return mkDoc(path);});},
      set:function(d){var prev=cache[path];cache[path]=clone(d);emit(coll);
        return sb.from('docs').upsert({path:path,coll:coll,data:d}).then(function(r){if(r.error){if(prev===undefined)delete cache[path];else cache[path]=prev;emit(coll);throw dbErr(r.error);}});},
      update:function(d){if(cache[path]===undefined)return ensure(coll).then(function(){if(cache[path]===undefined)throw {code:'invalid_argument',message:'missing'};return docRef(path).update(d);});
        var prev=cache[path];cache[path]=deepMerge(prev,clone(d));emit(coll);
        return sb.rpc('merge_doc',{p_path:path,p_patch:d}).then(function(r){if(r.error){cache[path]=prev;emit(coll);throw dbErr(r.error);}});},
      delete:function(){var prev=cache[path];delete cache[path];emit(coll);
        return sb.from('docs').delete().eq('path',path).then(function(r){if(r.error){if(prev!==undefined)cache[path]=prev;emit(coll);throw dbErr(r.error);}});},
      onSnapshot:function(next,err){var fn=function(){next(mkDoc(path));};(listeners[coll]=listeners[coll]||[]).push(fn);ensure(coll).then(fn,function(e){if(err)err(dbErr(e));});return function(){listeners[coll]=(listeners[coll]||[]).filter(function(x){return x!==fn;});};},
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
    roomCh.subscribe(function(s){if(s==='SUBSCRIBED')roomCh.track(myState);});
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

  /* ---------- installable app ---------- */
  if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});
  var deferredInstall=null;
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredInstall=e;if(typeof mark==='function')mark('install');});
  window.cabinInstall=function(){if(deferredInstall){deferredInstall.prompt();deferredInstall=null;if(typeof mark==='function')mark('install');}};
  window.cabinCanInstall=function(){return !!deferredInstall;};
})();
