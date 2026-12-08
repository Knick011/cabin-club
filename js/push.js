/* ===== Phone notifications: the "turn them on" pop-up, and choosing which ones you get ===== */
(function(){
  if(!window.CABIN_STANDALONE)return;
  var KEY=(window.CABIN_CONFIG||{}).vapidPublicKey;
  var KINDS=[
    ['you','About you','Someone mentions you, replies to you, or asks you for help',true],
    ['plans','Polls and decisions','New polls, help requests, and when something is decided',true],
    ['money','Money','When you owe a share of something, or someone pays you back',true],
    ['carpool','Carpool','Someone joins the car you’re driving',true],
    ['reminders','Trip reminders','Just four: packing, the night before, leaving day, settling up',true],
    ['chat','Every chat message','At most one every 30 minutes',false],
    ['photos','New photos','At most one every couple of hours',false]
  ];
  var ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var standalone=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  var inApp=/Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|musical_ly|TikTok/i.test(ua);
  var supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&!!KEY;
  function prefs(){var p=lsGet('cc-push-prefs',null)||{};KINDS.forEach(function(k){if(typeof p[k[0]]!=='boolean')p[k[0]]=k[3];});p.admin=true;return p;}
  function b64(s){var p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
  function keyStr(buf){return btoa(String.fromCharCode.apply(null,new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
  function reg(){return navigator.serviceWorker.ready;}
  function current(){return supported?reg().then(function(r){return r.pushManager.getSubscription();}).catch(function(){return null;}):Promise.resolve(null);}
  function save(sub){
    var j=sub.toJSON?sub.toJSON():{},k=j.keys||{};
    var p256=k.p256dh||(sub.getKey&&keyStr(sub.getKey('p256dh'))),auth=k.auth||(sub.getKey&&keyStr(sub.getKey('auth')));
    return cabinRpc('save_push',{p_endpoint:sub.endpoint,p_p256dh:p256,p_auth:auth,p_prefs:prefs(),p_ua:ua.slice(0,300)}).then(function(){lsSet('cc-push-saved',{at:Date.now(),uid:S.uid,ep:sub.endpoint});});
  }
  function subscribe(){return reg().then(function(r){return r.pushManager.getSubscription().then(function(s){return s||r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(KEY)});});});}
  window.cabinPushOn=function(){return Notification.permission==='granted';};

  /* turn on: must come straight from a tap (iPhones insist) */
  function enable(btn){
    if(btn){btn.disabled=true;btn.textContent='One moment…';}
    var ask=Notification.permission==='granted'?Promise.resolve('granted'):new Promise(function(res){var r=Notification.requestPermission(res);if(r&&r.then)r.then(res);});
    return ask.then(function(perm){
      if(perm!=='granted'){closeModal();if(perm==='denied')blockedHelp();else toast('No problem. You can turn them on any time from the 🔔 in the menu.');return;}
      return subscribe().then(save).then(function(){
        closeModal();lsSet('cc-push-asked',{done:true});buzz([10,40,10]);celebrate('Notifications are on!');
        reg().then(function(r){r.showNotification('You’re all set 🔔',{body:'We’ll only ping you for the important stuff.',icon:'icons/icon-192.png',badge:'icons/badge-72.png',tag:'welcome'});}).catch(function(){});
        mark('pushUi');
      });
    }).catch(function(e){console.warn(e);closeModal();toast('Couldn’t turn on notifications right now. Try again from the 🔔 in the menu.');});
  }
  function disable(){
    return current().then(function(s){if(!s)return;var ep=s.endpoint;return s.unsubscribe().catch(function(){}).then(function(){return cabinRpc('drop_push',{p_endpoint:ep}).catch(function(){});});})
      .then(function(){lsSet('cc-push-saved',null);toast('Notifications are off on this phone.');mark('pushUi');});
  }

  /* ---- the pop-ups ---- */
  function intro(){
    openModal('<div class="push-pop"><div class="pp-bell" aria-hidden="true">🔔</div><h2>Get a heads-up for the important stuff?</h2>'+
      '<p>We’ll ping you when someone mentions you, a poll or plan needs you, you owe a share, or it’s almost cabin time.</p>'+
      '<p class="fine">No spam: regular chat and photos stay quiet unless you switch them on.</p>'+
      '<div class="row pp-btns"><button class="btn" data-act="pushYes">Turn on notifications</button><button class="btn ghost" data-act="pushLater">Not now</button></div></div>');
  }
  function iosHelp(){
    openModal('<div class="push-pop"><div class="pp-bell" aria-hidden="true">🔔</div><h2>Want notifications on your iPhone?</h2>'+
      '<p>iPhones only send website notifications to apps on the Home Screen. It takes ten seconds:</p>'+
      '<ol class="pp-steps"><li>Tap <b>Share</b> <span aria-hidden="true">(the square with an arrow)</span></li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b></li><li>Open the cabin from your Home Screen and tap <b>Turn on notifications</b></li></ol>'+
      '<p class="fine">The Home Screen app starts fresh, so your critter will show as taken there. Tap it anyway and Nihith can move it over in a tap.</p>'+
      '<div class="row pp-btns"><button class="btn" data-act="pushLater">Got it</button></div></div>');
  }
  function blockedHelp(){
    lsSet('cc-push-blocked-told',Date.now());
    openModal('<div class="push-pop"><div class="pp-bell" aria-hidden="true">🔕</div><h2>Notifications are blocked</h2>'+
      (ios?'<p>To allow them: open your iPhone’s <b>Settings</b> app, tap <b>Notifications</b>, find <b>Cabin Club</b>, and switch on <b>Allow Notifications</b>.</p>'
          :'<p>To allow them: tap the <b>lock</b> or <b>settings</b> icon next to the web address (or long-press the app icon and tap <b>App info</b>), open <b>Notifications</b> and allow them. Then come back and tap the 🔔 in the menu.</p>')+
      '<div class="row pp-btns"><button class="btn" data-act="pushLater">Okay</button></div></div>');
  }
  ACT.pushYes=function(t){enable(t);};
  ACT.pushLater=function(){lsSet('cc-push-asked',{later:Date.now()});closeModal();};

  /* show the pop-up when someone opens the app, until they turn notifications on (at most once a day after "Not now") */
  function maybeAsk(){
    if(inApp||!S.me||!$('#overlay').hidden||$('#splash'))return false;
    var a=lsGet('cc-push-asked',{})||{};
    if(a.done&&Notification&&Notification.permission==='granted')return true;
    if(a.later&&Date.now()-a.later<20*3600000)return true;
    if(supported&&Notification.permission==='granted')return true;          // already on (handled by keepFresh)
    if(supported&&Notification.permission==='denied'){if(!lsGet('cc-push-blocked-told',0))blockedHelp();return true;}
    if(supported&&(!ios||standalone)){intro();return true;}
    if(ios&&!standalone){var v=/OS (\d+)_(\d+)/.exec(ua);if(!v||+v[1]>16||(+v[1]===16&&+v[2]>=4)){iosHelp();return true;}}
    return true;
  }
  function waitAndAsk(){var n=0;(function t(){if(maybeAsk()===false&&n++<40)setTimeout(t,1500);})();}
  addEventListener('load',function(){setTimeout(waitAndAsk,2500);});

  /* keep this phone's notification address saved (it can change, or the critter can move phones) */
  function keepFresh(){
    if(!supported||Notification.permission!=='granted'||!S.uid)return;
    current().then(function(s){
      if(!s)return subscribe().then(save).catch(function(){});
      var last=lsGet('cc-push-saved',null);
      if(!last||last.ep!==s.endpoint||last.uid!==S.uid||Date.now()-last.at>3*864e5)return save(s).catch(function(){});
    });
  }
  setTimeout(keepFresh,4000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)keepFresh();});

  /* tapping a notification while the app is open: jump to the right tab */
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){
    if(e.data&&e.data.type==='open'){var h=(e.data.url.split('#')[1]||'');if(h&&typeof goTab==='function')goTab(h);}
  });

  /* ---- 🔔 Notifications settings ---- */
  function settings(){
    var on=supported&&Notification.permission==='granted',p=prefs(),body;
    if(!supported&&ios&&!standalone)body='<p>On iPhone, notifications work from the Home Screen app. Tap <b>Share</b>, then <b>Add to Home Screen</b>, open it from there and come back here.</p>';
    else if(!supported)body='<p>This browser can’t show notifications. Try Chrome on Android, or the Home Screen app on iPhone.</p>';
    else if(Notification.permission==='denied')body='<p>Notifications are blocked for the cabin on this phone. Allow them in your phone’s settings, then come back here.</p>';
    else if(!on)body='<p>Get a ping for the important stuff only.</p><button class="btn" data-act="pushYes">Turn on notifications</button>';
    else body='<p class="fine">Choose what pings this phone. Changes save straight away.</p><div class="pp-list">'+KINDS.map(function(k){return '<label class="pp-row"><span><b>'+esc(k[1])+'</b><small>'+esc(k[2])+'</small></span><input type="checkbox" class="pp-sw" data-pk="'+k[0]+'"'+(p[k[0]]?' checked':'')+'></label>';}).join('')+'</div>'+
      '<div class="row pp-btns"><button class="btn sm ghost" data-act="pushTest">Send me a test</button><button class="btn sm ghost" data-act="pushOff">Turn off on this phone</button></div>';
    openModal('<div class="push-pop set"><h2>🔔 Notifications</h2>'+body+'</div>');
  }
  ACT.pushSettings=function(){if(typeof closeSheet==='function')closeSheet();settings();};
  ACT.pushOff=function(){disable().then(function(){closeModal();});};
  /* a real round trip: the app asks the cabin's notifier to send this phone a notification */
  ACT.pushTest=function(t){
    if(t){t.disabled=true;t.textContent='Sending…';}
    current().then(function(s){
      if(!s)throw new Error('not subscribed');
      return save(s).catch(function(){}).then(function(){return fetch(CABIN_CONFIG.supabaseUrl+'/functions/v1/notify',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({test:s.endpoint})});});
    }).then(function(r){return r.json();}).then(function(j){
      var o=j&&j.out;
      toast(o==='sent'?'Sent! It should pop up in a few seconds. (On iPhone, lock the screen or leave the app to see it.)':o==='wait a minute'?'Just sent one. Try again in a minute.':o==='nothing'?'The notifier needs the latest update (paste index.ts again in Supabase).':'Not sent: '+o);
    }).catch(function(){toast('Couldn\u2019t reach the notifier. Check your connection, or that the notify function is deployed.');})
    .then(function(){if(t){t.disabled=false;t.textContent='Send me a test';}});
  };
  document.addEventListener('change',function(e){
    var k=e.target.dataset&&e.target.dataset.pk;if(!k)return;
    var p=prefs();p[k]=e.target.checked;lsSet('cc-push-prefs',p);
    current().then(function(s){if(s)save(s).then(function(){toast('Saved.');}).catch(function(){toast('Couldn’t save that. Check your connection.');});});
  });

  /* menu entries: in the More sheet, and in the footer */
  function addEntries(){
    var sh=$('#moreSheet .sheet-card');
    if(sh&&!sh.querySelector('.pp-entry')){var b=document.createElement('button');b.className='btn ghost pp-entry';b.setAttribute('data-act','pushSettings');b.innerHTML='🔔 Notifications';sh.appendChild(b);}
    var f=$('#leaderCard');
    if(f&&!$('#pushLink')){var a=document.createElement('button');a.id='pushLink';a.className='set-link';a.setAttribute('data-act','pushSettings');a.textContent='🔔 Notifications';f.parentNode.insertBefore(a,f);}
  }
  R.pushUi=addEntries;on(['me'],'pushUi');setTimeout(addEntries,1500);
})();
