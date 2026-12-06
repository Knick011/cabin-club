/* ===== Trip extras: trip-day mode, weather, calendar, settle-up copy, photo shrinking, after-trip recap ===== */
(function(){
  var TRIP={start:new Date(2026,11,18),end:new Date(2026,11,20),lat:44.366,lon:-80.728,
    place:'Elderado A-Frame Chalet, 600283 Sideroad 50 North, Berkeley, ON N0H 1C0',
    url:'https://knick011.github.io/cabin-club/'};
  function now(){return window.__today?new Date(window.__today):new Date();}
  function dayStart(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
  function daysTo(d){return Math.round((dayStart(d)-dayStart(now()))/864e5);}
  function phase(){var a=daysTo(TRIP.start),b=daysTo(TRIP.end);return a>0?'before':b>=0?'during':'after';}
  function tripDay(){return Math.min(3,Math.max(1,1-daysTo(TRIP.start)));}
  function ymd(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  window.cabinPhase=phase;

  /* ---------- weather up at the cabin (Open-Meteo: free, no key) ---------- */
  var WX=lsGet('cc-wx',null),wxBusy=false;
  var CODES=[[0,'☀️','Clear'],[1,'🌤️','Mostly clear'],[2,'⛅','Partly cloudy'],[3,'☁️','Cloudy'],[45,'🌫️','Fog'],[48,'🌫️','Icy fog'],[51,'🌦️','Drizzle'],[56,'🌧️','Freezing drizzle'],[61,'🌧️','Rain'],[66,'🧊','Freezing rain'],[71,'🌨️','Light snow'],[73,'🌨️','Snow'],[75,'❄️','Heavy snow'],[77,'🌨️','Snow grains'],[80,'🌦️','Showers'],[85,'🌨️','Snow showers'],[86,'❄️','Heavy snow showers'],[95,'⛈️','Thunderstorm']];
  function wcode(c){var r=CODES[0];CODES.forEach(function(x){if(c>=x[0])r=x;});return r;}
  function snowy(c){return (c>=71&&c<=77)||c===85||c===86;}
  function getWx(){
    if(wxBusy)return;if(WX&&Date.now()-WX.at<45*60000)return;if(!navigator.onLine)return;
    wxBusy=true;
    var u='https://api.open-meteo.com/v1/forecast?latitude='+TRIP.lat+'&longitude='+TRIP.lon+'&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_probability_max&timezone=America%2FToronto&forecast_days=16';
    var ctl=window.AbortController?new AbortController():null,t=setTimeout(function(){if(ctl)ctl.abort();},9000);
    fetch(u,ctl?{signal:ctl.signal}:{}).then(function(r){return r.json();}).then(function(j){
      if(!j||!j.daily)return;
      WX={at:Date.now(),cur:j.current||null,days:j.daily.time.map(function(d,i){return {d:d,c:j.daily.weather_code[i],hi:j.daily.temperature_2m_max[i],lo:j.daily.temperature_2m_min[i],sn:j.daily.snowfall_sum[i],pp:j.daily.precipitation_probability_max?j.daily.precipitation_probability_max[i]:null};})};
      lsSet('cc-wx',WX);mark('weather');mark('today');
    }).catch(function(){}).then(function(){clearTimeout(t);wxBusy=false;});
  }
  function wxDay(dateStr){return WX&&WX.days?WX.days.find(function(x){return x.d===dateStr;}):null;}
  function tripDays(){var out=[];for(var i=0;i<3;i++){var d=new Date(TRIP.start);d.setDate(d.getDate()+i);out.push(ymd(d));}return out;}
  function dayChip(x,label){var w=wcode(x.c);return '<div class="wx-day'+(snowy(x.c)?' snow':'')+'"><b>'+esc(label)+'</b><span class="wx-ic" aria-hidden="true">'+w[1]+'</span><span class="wx-t">'+Math.round(x.hi)+'° <i>'+Math.round(x.lo)+'°</i></span><span class="fine">'+esc(w[2])+(x.sn>=0.5?' · '+Math.round(x.sn)+' cm':'')+'</span></div>';}
  function wxWarn(){
    var d=wxDay(tripDays()[0]);if(!d)return '';
    if(d.sn>=2||snowy(d.c))return '<p class="wx-warn"><b>Snow on the drive up.</b> Leave early, brush off the car, and check road conditions on <a href="https://511on.ca" target="_blank" rel="noopener">Ontario 511</a> before you go.</p>';
    if(d.lo<=-12)return '<p class="wx-warn"><b>Very cold that day.</b> Pack a warm hat, gloves and a blanket in each car.</p>';
    return '';
  }
  function wxHtml(compact){
    if(!WX||!WX.days)return navigator.onLine?'<p class="fine">Checking the forecast…</p>':'<p class="fine">The forecast shows up once you have signal.</p>';
    var td=tripDays(),have=td.map(wxDay).filter(Boolean),labels=['Fri','Sat','Sun'],html='';
    if(have.length)html='<div class="wx-row">'+td.map(function(s,i){var x=wxDay(s);return x?dayChip(x,labels[i]):'';}).join('')+'</div>';
    else html='<p class="fine">The trip forecast appears about two weeks before. Here’s the next few days up there:</p><div class="wx-row">'+WX.days.slice(0,4).map(function(x){var d=new Date(x.d+'T12:00');return dayChip(x,d.toLocaleDateString('en-CA',{weekday:'short'}));}).join('')+'</div>';
    var cur=WX.cur?'<span class="wx-now">'+wcode(WX.cur.weather_code)[1]+' '+Math.round(WX.cur.temperature_2m)+'° right now</span>':'';
    return (compact?'':'<div class="wx-head"><h3 class="hand-h">Weather at the cabin</h3>'+cur+'</div>')+html+wxWarn()+'<p class="fine wx-src">Forecast for Berkeley, ON from Open-Meteo · updated '+ago(WX.at)+'</p>';
  }
  R.weather=function(){
    var el=$('#wxCard');if(el)paint(el,wxHtml(false));
    document.documentElement.classList.toggle('snowing',!!(WX&&WX.cur&&snowy(WX.cur.weather_code)));
  };
  on(['config'],'weather');

  /* ---------- calendar ---------- */
  function gcal(){return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('The Cabin Club – cabin weekend')+'&dates=20261218/20261221&location='+encodeURIComponent(TRIP.place)+'&details='+encodeURIComponent('Plans, groceries and carpools: '+TRIP.url);}
  function calBtns(){return '<div class="row wrap cal-btns"><a class="btn sm ghost" href="trip.ics" target="_blank" rel="noopener">📅 Add to my calendar</a><a class="btn sm ghost" href="'+gcal()+'" target="_blank" rel="noopener">Google Calendar</a></div>';}

  /* ---------- the card at the top of Home ---------- */
  R.today=function(){
    var el=$('#todayCard');if(!el)return;var ph=phase(),html='';
    if(ph==='before'){
      var n=daysTo(TRIP.start);
      html='<div class="today-top"><div><span class="today-kicker">'+(n===1?'Tomorrow!':'Coming up')+'</span><h3>'+(n===1?'Cabin day is tomorrow':'Cabin weekend · Fri Dec 18')+'</h3><p class="fine">'+(n===1?'Charge your phone, pack your bag, set an alarm.':n+' sleeps to go. Here’s the weather up there.')+'</p></div><img src="img/cabin.png" alt="" width="56" height="56"></div>'+
        '<div class="today-wx">'+wxHtml(true)+'</div>'+calBtns();
    }else if(ph==='during'){
      var d=tripDay(),meta=DAYS[d-1]||{},items=typeof dayItems==='function'?dayItems(d):[],next=items.find(function(x){return !x.done;});
      var arrived=CK.filter(function(k){return S.prof[k]&&S.prof[k].arrived;}),me=S.me&&S.prof[S.me],todayWx=wxDay(ymd(now()));
      html='<div class="today-top"><div><span class="today-kicker">Today at the cabin · Day '+d+'</span><h3>'+esc(meta.sub||meta.title||'')+'</h3>'+(todayWx?'<p class="fine">'+wcode(todayWx.c)[1]+' '+Math.round(todayWx.hi)+'° / '+Math.round(todayWx.lo)+'° · '+esc(wcode(todayWx.c)[2])+'</p>':'')+'</div><img src="img/'+esc(meta.icon||'cabin')+'.png" alt="" width="56" height="56"></div>'+
        (items.length?'<ol class="today-list">'+(function(){var i=Math.max(0,items.indexOf(next)),show=next?items.slice(Math.max(0,i-1),i+4):items.slice(-3);return show;})().map(function(x){return '<li class="'+(x.done?'done':'')+(x===next?' next':'')+'">'+(x.time?'<span class="t">'+esc(x.time)+'</span>':'')+'<span>'+esc(x.text)+'</span>'+(x===next?'<em>next</em>':'')+'</li>';}).join('')+'</ol>'+(function(){var left=items.filter(function(x){return !x.done;}).length;return '<p class="fine today-left">'+(left?left+' thing'+(left>1?'s':'')+' left today':'All done for today. Cozy time!')+'</p>';})():'<p class="fine">Nothing planned for today yet. Add things on the Plans tab.</p>')+
        '<div class="arrived"><div class="arr-who">'+(arrived.length?arrived.map(function(k){return av(k);}).join('')+'<span class="fine">'+arrived.length+' of 7 here</span>':'<span class="fine">Nobody has checked in yet.</span>')+'</div>'+
        (me&&!me.arrived?'<button class="btn sm" data-act="arrived">I’ve arrived 🏡</button>':me?'<span class="arr-ok">You’re here ✓</span>':'')+'</div>'+
        '<a class="btn sm ghost" href="#plans" data-act="goto" data-tab="plans">See the full plan</a>';
    }else{
      html='<div class="today-top"><div><span class="today-kicker">That’s a wrap!</span><h3>What a weekend.</h3><p class="fine">Photos, quotes and the Cabin Cup are on the Memories page.</p></div><img src="img/camera.png" alt="" width="56" height="56"></div><a class="btn sm" href="#memories" data-act="goto" data-tab="memories">Open our memories</a>';
    }
    el.hidden=false;paint(el,html);
  };
  on(['itin','crew','me','config'],'today');
  ACT.arrived=function(){
    var doc=S.me&&S.prof[S.me];if(!doc||!doc.id)return;
    updDoc('crew/'+doc.id,{arrived:Date.now()}).then(function(){cheer(S.me);confetti(40);feed(nm(S.me)+' made it to the cabin!');toast('Welcome to the cabin!');});
  };

  /* ---------- settling up: copy a ready-to-send note ---------- */
  function copy(txt){
    function fallback(){var ta=document.createElement('textarea');ta.value=txt;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,txt.length);var ok=false;try{ok=document.execCommand('copy');}catch(e){}ta.remove();return ok;}
    var p=navigator.clipboard&&window.isSecureContext?navigator.clipboard.writeText(txt).then(function(){return true;},fallback):Promise.resolve(fallback());
    return p.then(function(ok){toast(ok?'Copied! Paste it into your banking app or a message.':'Couldn’t copy on this phone. Long-press the amount instead.');});
  }
  ACT.copyPay=function(t){var a=money(+t.dataset.a);copy(nm(t.dataset.f)+' → '+nm(t.dataset.t)+': '+a+' for the cabin trip (The Cabin Club)');};
  ACT.copySettle=function(){var tr=S.ui.settleTr||[];if(!tr.length){toast('Everyone’s square!');return;}copy('Cabin trip: who sends whom\n'+tr.map(function(x){return '• '+nm(x[0])+' sends '+nm(x[1])+' '+money(x[2]);}).join('\n')+'\n(from The Cabin Club)');};

  /* ---------- photos: shrink big phone photos before uploading (much faster on cabin Wi-Fi) ---------- */
  function shrink(file){
    return new Promise(function(res){
      if(!file||!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size<400*1024)return res(file);
      var url=URL.createObjectURL(file),img=new Image(),done=false,to=setTimeout(function(){fin(file);},12000);
      function fin(f){if(done)return;done=true;clearTimeout(to);URL.revokeObjectURL(url);res(f);}
      img.onload=function(){
        try{
          var MAX=2048,w=img.naturalWidth,h=img.naturalHeight,s=Math.min(1,MAX/Math.max(w,h));
          var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
          var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
          c.toBlob(function(b){
            if(!b||b.size>=file.size)return fin(file);
            var name=(file.name||'photo').replace(/\.[a-z0-9]+$/i,'')+'.jpg';
            try{fin(new File([b],name,{type:'image/jpeg',lastModified:Date.now()}));}catch(e){b.name=name;fin(b);}
          },'image/jpeg',.84);
        }catch(e){fin(file);}
      };
      img.onerror=function(){fin(file);};img.src=url;
    });
  }
  window.cabinShrink=shrink;
  if(typeof upload==='function'){
    var _up=upload;
    window.upload=upload=function(file){if(!file)return _up(file);if(file.size>40*1024*1024){toast('That photo is over 40 MB. Try a smaller one.');return Promise.reject();}return shrink(file).then(_up);};
  }

  /* ---------- after the trip: a little memory page ---------- */
  R.recap=function(){
    var el=$('#recap');if(!el)return;
    if(phase()!=='after'){el.hidden=true;return;}
    var ph=list('photos').slice().sort(function(a,b){return (b.reacts?Object.keys(b.reacts).length:0)-(a.reacts?Object.keys(a.reacts).length:0)||b.ts-a.ts;});
    var cup=typeof cupTotals==='function'?cupTotals():{},win=CK.slice().sort(function(a,b){return (cup[b]||0)-(cup[a]||0);})[0],wp=cup[win]||0;
    var q=list('guest').filter(function(x){return x.kind==='quote';}).sort(function(a,b){return b.ts-a.ts;})[0];
    var spent=list('expenses').reduce(function(s,e){return s+(+e.amt||0);},0),bought=list('gro').filter(function(g){return g.done;}).length;
    el.hidden=false;
    paint(el,'<h3 class="recap-title">Our cabin weekend · Dec 18–20, 2026</h3>'+
      (ph.length?'<div class="recap-pics">'+ph.slice(0,6).map(function(p){return '<img src="'+esc(blobSrc(p.asset))+'" alt="'+esc(p.caption||'Photo')+'" loading="lazy">';}).join('')+'</div>':'')+
      '<div class="recap-stats"><div><b>'+ph.length+'</b><span>photos</span></div><div><b>'+bought+'</b><span>groceries bought</span></div><div><b>'+money(spent)+'</b><span>spent together</span></div></div>'+
      (wp>0?'<div class="recap-win">'+av(win,'idle')+'<div><span class="fine">Cabin Cup champion</span><b>'+esc(nm(win))+'</b> with '+wp+' points</div></div>':'')+
      (q?'<blockquote class="recap-q">“'+esc(q.text)+'”'+(q.who?'<cite>— '+esc(nm(q.who))+'</cite>':'')+'</blockquote>':'')+
      (S.isOwner?'<div class="recap-backup"><p><b>Back up the photos</b> before the free database gets tidied up. This saves every photo to your phone as one zip file.</p><button class="btn sm" data-act="zipPhotos">Download all photos</button></div>':'<p class="fine">Nihith will save a copy of all the photos for everyone.</p>'));
  };
  on(['photos','points','guest','expenses','gro','me','crew'],'recap');

  /* keep the forecast fresh while the app is open */
  getWx();setInterval(getWx,15*60000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){getWx();mark('today');}});
  addEventListener('online',getWx);
  setTimeout(function(){mark('weather');mark('today');mark('recap');},0);
})();
