/* ===== Radio, Games, Cabin Cup, Packing ===== */
function rnd(n){try{var a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n;}catch(e){return Math.floor(Math.random()*n);}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=rnd(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;}
var GCOLS=['#E7C88E','#D7A5A0','#A9C7CE','#A8B9A0','#e9a35a','#c9b2d9','#f3e3c5','#9fc3a8'];

/* ---- radio ---- */
function initFun(){
  S.ui.mood='All';S.ui.gameKind='board';S.ui.bagK=null;S.ui.wheelRot=0;
  $('#moodTabs').innerHTML=['All'].concat(MOODS).map(function(m){return '<button type="button" data-m="'+esc(m)+'" class="'+(m==='All'?'on':'')+'">'+esc(m)+'</button>';}).join('');
  $('#moodTabs').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.mood=b.dataset.m;$$('#moodTabs button').forEach(function(x){x.classList.toggle('on',x===b);});mark('songs');mark('playlists');});
  $('#songMood').innerHTML=opts(MOODS,'Cozy Cabin');
  $('#radioBox').innerHTML='<svg viewBox="0 0 380 300" role="img" aria-label="Cabin radio and record player">'+
    '<ellipse cx="190" cy="282" rx="170" ry="10" fill="#0003"/>'+
    '<rect x="20" y="70" width="230" height="200" rx="30" fill="#8a6447" stroke="#3e2a1e" stroke-width="4"/><rect x="34" y="84" width="202" height="172" rx="20" fill="#BD946C"/>'+
    '<path d="M70 70 L120 20" stroke="#3e2a1e" stroke-width="4" stroke-linecap="round"/><circle cx="121" cy="19" r="5" fill="#E7C88E"/>'+
    '<circle cx="100" cy="160" r="52" fill="#654735"/><g stroke="#3e2a1e" stroke-width="3">'+[0,1,2,3,4,5,6].map(function(i){return '<line x1="'+(56+i*15)+'" y1="'+(160-Math.sqrt(Math.max(0,2500-Math.pow(-45+i*15,2))))+'" x2="'+(56+i*15)+'" y2="'+(160+Math.sqrt(Math.max(0,2500-Math.pow(-45+i*15,2))))+'"/>';}).join('')+'</g>'+
    '<rect x="166" y="104" width="56" height="40" rx="6" fill="#F5EEDC" stroke="#3e2a1e" stroke-width="3"/><g stroke="#654735" stroke-width="2">'+[0,1,2,3,4,5].map(function(i){return '<line x1="'+(172+i*9)+'" y1="110" x2="'+(172+i*9)+'" y2="'+(i%2?118:122)+'"/>';}).join('')+'</g><line x1="190" y1="108" x2="196" y2="140" stroke="#c0392b" stroke-width="3"/>'+
    '<rect x="166" y="156" width="56" height="34" rx="5" fill="#3e2a1e"/><circle class="reel" cx="182" cy="173" r="9" fill="#e9e1d1" stroke="#3e2a1e" stroke-width="3" stroke-dasharray="4 3"/><circle class="reel" cx="206" cy="173" r="9" fill="#e9e1d1" stroke="#3e2a1e" stroke-width="3" stroke-dasharray="4 3"/>'+
    '<circle cx="178" cy="222" r="13" fill="#654735" stroke="#3e2a1e" stroke-width="3"/><circle cx="212" cy="222" r="13" fill="#654735" stroke="#3e2a1e" stroke-width="3"/><line x1="178" y1="222" x2="178" y2="211" stroke="#E7C88E" stroke-width="3"/>'+
    '<circle class="rlight" cx="60" cy="236" r="6" fill="#6b5a48"/><circle class="rlight" cx="80" cy="236" r="6" fill="#6b5a48"/><circle class="rlight" cx="100" cy="236" r="6" fill="#6b5a48"/>'+
    '<rect x="262" y="150" width="104" height="120" rx="10" fill="#654735" stroke="#3e2a1e" stroke-width="4"/><g class="vinyl"><circle cx="314" cy="200" r="42" fill="#1e1a17"/><circle cx="314" cy="200" r="32" fill="none" stroke="#3a332e" stroke-width="2"/><circle cx="314" cy="200" r="22" fill="none" stroke="#3a332e" stroke-width="2"/><circle cx="314" cy="200" r="13" fill="#B67555"/><circle cx="314" cy="200" r="2.5" fill="#F5EEDC"/><path d="M300 170a32 32 0 0 1 22-4" stroke="#fff3" stroke-width="3" fill="none"/></g>'+
    '<path d="M356 160 L340 196" stroke="#cfcfcf" stroke-width="4" stroke-linecap="round"/><circle cx="356" cy="160" r="6" fill="#9a9a9a"/>'+
    '</svg><div class="dj-sign" id="djSign"></div><div class="playlists paper" id="playlists"></div>';
  $('#gameKind').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.gameKind=b.dataset.k;$$('#gameKind button').forEach(function(x){x.classList.toggle('on',x===b);});mark('shelf');});
  $('#awardPreset').innerHTML=opts(AWARDS,'','Pick an achievement…');
  $('#ceremonyBtn').addEventListener('click',ceremony);
}
var SVC={spotify:{n:'Spotify',c:'#1DB954'},apple:{n:'Apple Music',c:'#FA2D48'},ytm:{n:'YouTube Music',c:'#FF0033'}};
function svc(){var v=lsGet('cc-svc','spotify');return SVC[v]?v:'spotify';}
function linkKind(l){l=safeUrl(l);if(!l)return '';if(/open\.spotify\.com|spotify\.link/i.test(l))return 'spotify';if(/music\.apple\.com/i.test(l))return 'apple';if(/youtube\.com|youtu\.be/i.test(l))return 'ytm';return 'web';}
function svcLink(s,v){var q=encodeURIComponent(s.title+' '+(s.artist||'')),l=safeUrl(s.link),k=linkKind(l);
  if(v==='spotify')return k==='spotify'?l:'https://open.spotify.com/search/'+q;
  if(v==='apple')return k==='apple'?l:(safeUrl(s.apple)||'https://music.apple.com/ca/search?term='+q);
  return k==='ytm'?l:'https://music.youtube.com/search?q='+q;}
function songLine(s){return s.title+(s.artist?' - '+s.artist:'');}
function copyText(txt,okMsg){
  var done=function(){toast(okMsg||'Copied!');};
  try{navigator.clipboard.writeText(txt).then(done,function(){manualCopy(txt);});}catch(e){manualCopy(txt);}
}
function manualCopy(txt){openModal('<h2>Copy this</h2><p class="fine">Your browser blocked automatic copying. Select all of it and copy.</p><textarea rows="10" readonly style="font-size:14px">'+esc(txt)+'</textarea>');setTimeout(function(){var t=$('#modal textarea');if(t){t.focus();t.select();}},80);}
R.songs=function(){
  var v=svc(),ss=list('songs').filter(function(s){return S.ui.mood==='All'||s.mood===S.ui.mood;}).sort(function(a,b){return cnt(b.votes)-cnt(a.votes)||(a.ts||0)-(b.ts||0);});
  paint('songList','<div class="svc-pick"><span class="fine">I listen on:</span>'+Object.keys(SVC).map(function(k){return '<button class="svc '+k+(k===v?' on':'')+'" data-act="pickSvc" data-s="'+k+'">'+SVC[k].n+'</button>';}).join('')+'</div>'+
    (ss.length?ss.map(function(s){var mine=s.votes&&s.votes[S.me],n=cnt(s.votes),lk=linkKind(s.link);
    return '<div class="tape'+(S.ui.selSong===s.id?' sel':'')+'" style="--tc:'+(MOOD_COL[s.mood]||'#E7C88E')+'" data-act="pickSong" data-id="'+s.id+'"><span class="cas'+(s.art&&safeUrl(s.art)?' art" style="background-image:url(\''+esc(safeUrl(s.art))+'\')':'')+'"></span><div><div class="tt">'+esc(s.title)+(lk&&lk!=='web'?' <span class="lk '+lk+'">'+SVC[lk].n+' link</span>':'')+'</div><div class="ar">'+esc(s.artist)+' · '+esc(s.mood)+(s.by?' · from '+esc(nm(s.by)):'')+'</div>'+
      '<div class="tape-acts"><a class="addto '+v+'" href="'+esc(svcLink(s,v))+'" target="_blank" rel="noopener">+ Add in '+SVC[v].n+'</a><button class="icon" data-act="songShare" data-id="'+s.id+'">Share</button></div></div>'+
      '<div class="side"><button class="btn sm '+(mine?'green':'ghost')+'" data-act="songVote" data-id="'+s.id+'" aria-label="Vote for '+esc(s.title)+'">♥ '+n+'</button>'+((s.by===S.me||S.isOwner)?'<button class="icon" data-act="songDel" data-id="'+s.id+'" aria-label="Remove">✕</button>':'')+'</div></div>';}).join(''):'<div class="empty"><img src="img/radio.png" alt="">'+EMPTY.songs+'</div>'));
};
/* ---- adding a song: look it up in Apple's free song search so it gets an exact Apple Music link,
   tidy spelling and album art (falls back to what was typed if there's no match or no signal) ---- */
function normS(x){return String(x||'').toLowerCase().replace(/\(.*?\)|\[.*?\]|feat\..*$|[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
function findTrack(title,artist){
  if(!navigator.onLine)return Promise.resolve(null);
  var ctl=window.AbortController?new AbortController():null,to=setTimeout(function(){if(ctl)ctl.abort();},6000);
  return fetch('https://itunes.apple.com/search?entity=song&limit=8&country=ca&term='+encodeURIComponent(title+' '+(artist||'')),ctl?{signal:ctl.signal}:{})
    .then(function(r){return r.json();}).then(function(j){
      var T=normS(title),A=normS(artist),best=null,bs=0;
      (j.results||[]).forEach(function(t,i){
        var tn=normS(t.trackName),an=normS(t.artistName),sc=0;
        if(tn===T)sc+=4;else if(tn.indexOf(T)===0||T.indexOf(tn)===0)sc+=2;else return;
        if(A){if(an===A)sc+=4;else if(an.indexOf(A)>=0||A.indexOf(an)>=0)sc+=2;else return;}
        if(/live|karaoke|instrumental|remix/i.test(t.trackName)&&!/live|karaoke|instrumental|remix/i.test(title))sc-=2;
        sc-=i*0.1;if(sc>bs){bs=sc;best=t;}
      });
      return best&&best.trackViewUrl?best:null;
    }).catch(function(){return null;}).then(function(x){clearTimeout(to);return x;});
}
function appleBits(t){return {apple:String(t.trackViewUrl).replace(/[?&]uo=\d+/,''),art:String(t.artworkUrl100||'').replace('100x100','200x200')};}
FORMS.song=function(f){
  if(!S.me){openEntrance();return;}
  var title=f.title.value.trim(),artist=f.artist.value.trim(),mood=f.mood.value||'Cozy Cabin',link=f.link?f.link.value.trim():'';
  if(!title){toast('Type a song title first.');return;}
  if(link&&!safeUrl(link)){toast('Links need to start with https://');return;}
  var dup=list('songs').find(function(x){return normS(x.title)===normS(title)&&(!artist||!x.artist||normS(x.artist)===normS(artist));});
  if(dup){toast('That one\u2019s already on the list. Give it a \u2665 instead!');S.ui.selSong=dup.id;mark('songs');return;}
  var btn=f.querySelector('.btn');btn.disabled=true;btn.textContent='Adding…';
  findTrack(title,artist).then(function(t){
    var d={title:t?t.trackName:title,artist:t?t.artistName:artist,mood:mood,link:link,votes:{}};
    if(t)Object.assign(d,appleBits(t));else d.appleTried=true;
    return addDoc('songs',d).then(function(){
      f.reset();if(f.mood)f.mood.value=mood;
      toast('\u266a '+d.title+' is on the list!');feed(nm(S.me)+' added '+d.title+(d.artist?' by '+d.artist:'')+' to the radio.');
    });
  }).catch(function(){}).then(function(){btn.disabled=false;btn.textContent='Add';});
};
/* songs added before this fix: quietly find their exact Apple Music links, a few at a time */
var appleFixing=false;
function fixOldSongs(){
  if(appleFixing||!S.me||!navigator.onLine)return;
  var todo=list('songs').filter(function(x){return !x.apple&&!x.appleTried&&linkKind(x.link)!=='apple';}).slice(0,15);
  if(!todo.length)return;appleFixing=true;
  todo.reduce(function(p,x){return p.then(function(){return findTrack(x.title,x.artist).then(function(t){
    return S.db.doc('songs/'+x.id).update(t?appleBits(t):{appleTried:true}).catch(function(){});}).then(function(){return new Promise(function(r){setTimeout(r,700);});});});},Promise.resolve())
  .then(function(){appleFixing=false;});
}
ACT.pickSvc=function(t){lsSet('cc-svc',t.dataset.s);mark('songs');mark('playlists');};
ACT.songShare=function(t){var s=list('songs').find(function(x){return x.id===t.dataset.id;});if(!s)return;copyText('♪ '+songLine(s)+'\n'+svcLink(s,svc()),'Song copied. Paste it anywhere!');};
R.playlists=function(){
  var r=cfg('radio'),v=svc(),ss=list('songs').filter(function(s){return S.ui.mood==='All'||s.mood===S.ui.mood;});
  var btn=function(k,url){return url?'<a class="pl-btn '+k+'" href="'+esc(url)+'" target="_blank" rel="noopener"><b>Open our '+SVC[k].n+' playlist</b><span>Add songs straight into it</span></a>':'<div class="pl-btn ghostpl">No '+SVC[k].n+' playlist linked yet</div>';};
  paint('playlists','<h3 class="hand-h">Our shared playlists</h3>'+btn('spotify',safeUrl(r.spotify))+btn('apple',safeUrl(r.apple))+
    '<div class="row wrap" style="margin-top:10px"><button class="btn sm" data-act="copyList">Copy '+(S.ui.mood==='All'?'all':esc(S.ui.mood))+' songs ('+ss.length+')</button><a class="btn sm ghost" href="https://www.tunemymusic.com/transfer/freetext-to-'+(v==='apple'?'apple-music':v==='ytm'?'youtube-music':'spotify')+'" target="_blank" rel="noopener">Turn the list into a '+SVC[v].n+' playlist</a></div>'+
    '<details class="pl-help" data-keep="plhelp" '+(S.open.has('plhelp')?'open':'')+'><summary>Set up or change the playlist links</summary>'+
      '<label class="fine">Spotify playlist or invite link<input data-pl="spotify" value="'+esc(r.spotify||'')+'" placeholder="https://open.spotify.com/playlist/…"></label>'+
      '<label class="fine">Apple Music playlist or invite link<input data-pl="apple" value="'+esc(r.apple||'')+'" placeholder="https://music.apple.com/…"></label>'+
      '<div class="steps"><b>Spotify</b><ol><li>Make a playlist called “The Cabin Club”.</li><li>Tap the person-plus icon at the top of it, then <i>Invite collaborators</i>.</li><li>Copy the link and paste it above. Spotify invite links expire after 7 days, so make a fresh one if someone joins late.</li></ol>'+
      '<b>Apple Music</b> (needs a subscription)<ol><li>Make a playlist, tap the people icon at the top.</li><li>Tap <i>Start Collaborating</i> (turn off Approve Collaborators so friends can join straight away).</li><li>Tap the people icon again, then <i>Share Invite Link</i>, copy it and paste it above.</li></ol>'+
      '<p class="fine">Mixed crew? Use “Copy songs”, then “Turn the list into a playlist”: paste the list there and it builds the playlist in your app.</p></div></details>');
};
on(['songs','config','me'],'playlists');
ACT.copyList=function(){var ss=list('songs').filter(function(s){return S.ui.mood==='All'||s.mood===S.ui.mood;}).sort(function(a,b){return cnt(b.votes)-cnt(a.votes);});if(!ss.length){toast('No songs to copy yet.');return;}copyText(ss.map(songLine).join('\n'),ss.length+' songs copied. Paste them into the playlist maker!');};
document.addEventListener('change',function(e){var k=e.target.dataset&&e.target.dataset.pl;if(!k)return;var v=e.target.value.trim();
  if(v&&!(safeUrl(v)&&(k==='spotify'?/spotify\.(com|link)/i.test(v):/music\.apple\.com/i.test(v)))){toast('That doesn’t look like a '+SVC[k].n+' link.');return;}
  var p={};p[k]=v;mergeDoc('config/radio',p).then(function(){toast('Playlist link saved!');if(v)feed(nm(S.me)+' linked our '+SVC[k].n+' playlist.');});});
on(['songs','crew','me'],'songs');
setTimeout(fixOldSongs,6000);document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(fixOldSongs,3000);});
R.djSign=function(){
  var s=list('songs').find(function(x){return x.id===S.ui.selSong;}),dj=cfg('radio').dj;
  $('#radioBox').classList.toggle('playing',!!s);
  paint('djSign',(dj&&CREW_BY[dj]?av(dj,'idle')+'<div><b>DJ '+esc(nm(dj))+'</b><div class="fine">is running the aux tonight</div></div>':'<div><b>No DJ yet</b></div>')+
    (s?'<div style="flex:1 1 160px"><div class="fine">Now spinning</div><div class="hand">'+esc(s.title)+'</div><div class="fine">suggested by '+esc(nm(s.by))+'</div></div>':'<div class="fine" style="flex:1 1 160px">Tap a cassette to spin it.</div>')+
    '<button class="btn sm" data-act="pickDJ">Who’s the DJ?</button>');
};
on(['songs','config','crew','me'],'djSign');
ACT.pickSong=function(t,e){if(e.target.closest('a,button'))return;S.ui.selSong=S.ui.selSong===t.dataset.id?null:t.dataset.id;mark('songs');mark('djSign');if(S.ui.selSong)notesFly();};
function notesFly(){if(reduced())return;var box=$('#radioBox');for(var i=0;i<6;i++){var n=document.createElement('span');n.className='note-fly';n.textContent=['♪','♫','♬'][i%3];n.style.cssText='left:'+(30+Math.random()*40)+'%;top:30%;--dx:'+(Math.random()*80-40)+'px;animation-delay:'+(i*.25)+'s';box.appendChild(n);setTimeout(n.remove.bind(n),3200);}}
ACT.songVote=function(t){if(!S.me){openEntrance();return;}var s=list('songs').find(function(x){return x.id===t.dataset.id;}),v={};v[S.me]=!(s.votes&&s.votes[S.me]);updDoc('songs/'+s.id,{votes:v});if(v[S.me])floaties(t,REACTS.heart,4);};
ACT.songDel=function(t){delDoc('songs',t.dataset.id,'Song');};
ACT.pickDJ=function(t){
  var i=0,pick=CK[rnd(7)],sign=$('#djSign');
  var iv=setInterval(function(){sign.innerHTML=av(CK[i%7])+'<div><b>Choosing the DJ…</b></div>';i++;if(i>(reduced()?1:16)){clearInterval(iv);mergeDoc('config/radio',{dj:pick,ts:Date.now(),by:S.me||null}).then(function(){feed(nm(pick)+' is tonight’s DJ!');mark('djSign');setTimeout(function(){cheer(pick);},100);notesFly();},function(){mark('djSign');});}},110);
};

/* ---- games ---- */
function game(id){return list('games').find(function(g){return g.id===id;})||{};}
R.shelf=function(){
  var gs=list('games').filter(function(g){return (g.kind||'board')===S.ui.gameKind;}).sort(function(a,b){return String(a.name).localeCompare(b.name);});
  var rows=Math.ceil(gs.length/Math.max(1,Math.floor(($('#shelf').clientWidth||900)/226)));
  paint('shelf',gs.length?gs.map(function(g){var int=Object.keys(g.interested||{}).filter(function(k){return g.interested[k];}),mine=g.interested&&g.interested[S.me];
    return '<div class="gbox" style="--gc:'+GCOLS[Math.abs(String(g.name).split('').reduce(function(a,c){return a+c.charCodeAt(0);},0))%GCOLS.length]+'"><h4>'+esc(g.name)+'</h4><div class="gm">'+(g.players?'<span>'+esc(g.players)+'</span>':'')+(g.dur?'<span>'+esc(g.dur)+'</span>':'')+(g.equip?'<span>'+esc(g.equip)+'</span>':'')+'</div>'+
      (g.note?'<div class="note2">'+esc(g.note)+'</div>':'')+
      '<label class="fine">Bringing it: <select data-gamef="bringer" data-id="'+g.id+'">'+crewOpts(g.bringer||'','Nobody yet')+'</select></label>'+
      '<div class="int">'+int.map(function(k){return av(k);}).join('')+'</div>'+
      '<div class="row wrap"><button class="btn sm '+(mine?'green':'ghost')+'" data-act="gameInt" data-id="'+g.id+'">'+(mine?'Interested!':'Interested?')+'</button><button class="btn sm ghost tbl '+(g.avail?'on':'')+'" data-act="gameAvail" data-id="'+g.id+'" aria-pressed="'+!!g.avail+'">On the table</button>'+((g.by===S.me||S.isOwner)?'<button class="icon" data-act="gameDel" data-id="'+g.id+'" aria-label="Remove">✕</button>':'')+'</div></div>';}).join(''):'<div class="empty" style="grid-column:1/-1;color:#fbf7ee"><img src="img/dice.png" alt="">'+EMPTY.games+'</div>');
};
on(['games','crew','online','me'],'shelf');
FORMS.game=function(f){addDoc('games',{name:f.name.value.trim(),kind:f.kind.value,players:f.players.value.trim(),dur:f.dur.value.trim(),equip:f.equip.value.trim(),note:'',bringer:'',interested:{},avail:false}).then(function(){feed(nm(S.me)+' put '+f.name.value.trim()+' on the games shelf.');f.reset();});};
ACT.gameInt=function(t){if(!S.me){openEntrance();return;}var g=game(t.dataset.id),v={};v[S.me]=!(g.interested&&g.interested[S.me]);updDoc('games/'+g.id,{interested:v});if(v[S.me])sparks(t,5);};
ACT.gameAvail=function(t){var g=game(t.dataset.id);updDoc('games/'+g.id,{avail:!g.avail});};
ACT.gameDel=function(t){delDoc('games',t.dataset.id,game(t.dataset.id).name);};
document.addEventListener('change',function(e){if(!e.target.dataset||e.target.dataset.gamef!=='bringer')return;var v=e.target.value;updDoc('games/'+e.target.dataset.id,{bringer:v}).then(function(){if(v)feed(nm(v)+' is bringing '+game(e.target.dataset.id).name+'.');});});
R.wheel=function(){
  var gs=list('games').filter(function(g){return g.avail;}).slice(0,16),key=gs.map(function(g){return g.id;}).join(),w=cfg('wheel');
  var res=w.game?'Tonight’s pick: '+esc(w.game)+(w.by?' <span class="fine">(spun by '+esc(nm(w.by))+')</span>':''):'';
  if(key===S.ui.wheelKey&&$('#wheelRes')){if(!S.ui.spinning)$('#wheelRes').innerHTML=res;return;}
  S.ui.wheelKey=key;S.ui.wheelGames=gs;
  if(gs.length<2){paint('wheel','<p class="hand">Mark at least two games “On the table” to load the wheel.</p><div class="wres" id="wheelRes">'+res+'</div>');return;}
  var n=gs.length,a=360/n,cx=150,r=140,slices=gs.map(function(g,i){var a0=(i*a-90)*Math.PI/180,a1=((i+1)*a-90)*Math.PI/180,mid=(i+.5)*a;
    return '<path d="M'+cx+' '+cx+' L'+(cx+r*Math.cos(a0)).toFixed(1)+' '+(cx+r*Math.sin(a0)).toFixed(1)+' A'+r+' '+r+' 0 '+(a>180?1:0)+' 1 '+(cx+r*Math.cos(a1)).toFixed(1)+' '+(cx+r*Math.sin(a1)).toFixed(1)+'Z" fill="'+GCOLS[i%GCOLS.length]+'" stroke="#654735" stroke-width="2"/>'+
      '<text transform="rotate('+(mid-90)+' 150 150) translate(250 154)" text-anchor="end" font-family="Patrick Hand" font-size="'+(n>10?13:16)+'" fill="#2b2a26">'+esc(String(g.name).slice(0,16))+'</text>';}).join('');
  paint('wheel','<div class="wheelwrap"><div class="pointer"></div><svg viewBox="0 0 300 300"><g class="wheel-rot" id="wheelRot" style="transform:rotate('+S.ui.wheelRot+'deg)"><circle cx="150" cy="150" r="146" fill="#654735"/>'+slices+'</g><circle cx="150" cy="150" r="18" fill="#F5EEDC" stroke="#654735" stroke-width="4"/></svg></div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn" data-act="spin">Spin!</button></div><div class="wres" id="wheelRes">'+res+'</div>');
};
on(['games','config'],'wheel');
ACT.spin=function(t){
  var gs=S.ui.wheelGames||[];if(gs.length<2||S.ui.spinning)return;var n=gs.length,a=360/n,i=rnd(n);S.ui.spinning=true;t.disabled=true;$('#wheelRes').textContent='Spinning…';
  var cur=S.ui.wheelRot,target=(360-(i+.5)*a)%360,delta=((target-cur%360)+360)%360;S.ui.wheelRot=cur+360*(reduced()?0:5)+delta;
  $('#wheelRot').style.transform='rotate('+S.ui.wheelRot+'deg)';
  setTimeout(function(){S.ui.spinning=false;t.disabled=false;confetti(40);mergeDoc('config/wheel',{game:gs[i].name,ts:Date.now(),by:S.me||null}).then(function(){feed('The wheel picked '+gs[i].name+'!');});$('#wheelRes').innerHTML='Tonight’s pick: '+esc(gs[i].name);},reduced()?50:4300);
};
R.teams=function(){
  var t=cfg('teams'),sizeSel=S.ui.teamN||2;
  paint('teams','<div class="row"><label class="fine">Teams <select id="teamN">'+opts([['2','2 teams'],['3','3 teams'],['4','4 teams']],String(sizeSel))+'</select></label><button class="btn sm" data-act="makeTeams">Shuffle teams</button></div>'+
    (t.teams?t.teams.map(function(tm,i){return '<div class="team"><b>Team '+['Pinecone','Snowflake','Marshmallow','Firefly'][i]+'</b><div>'+tm.map(function(k){return av(k);}).join('')+'</div></div>';}).join('')+(t.by?'<p class="fine">Shuffled fairly by '+esc(nm(t.by))+', '+ago(t.ts)+'</p>':''):'<p class="hand">No teams yet.</p>'));
};
on(['config','crew','me'],'teams');
document.addEventListener('change',function(e){if(e.target.id==='teamN')S.ui.teamN=+e.target.value;});
ACT.makeTeams=function(){var n=S.ui.teamN||2,sh=shuffle(CK),teams=[];for(var i=0;i<n;i++)teams.push([]);sh.forEach(function(k,i){teams[i%n].push(k);});setDoc('config/teams',{teams:teams,ts:Date.now(),by:S.me||null}).then(function(){feed('New teams are in! '+n+' teams, shuffled fair and square.');});};
R.gear=function(){
  var g=list('gear');
  paint('gear','<p class="fine">Consoles, controllers, cables, speakers, laptops.</p>'+(g.length?g.map(function(x){return '<div class="gentry">'+(x.k?av(x.k):'')+'<span class="tx">'+esc(x.text)+'</span>'+((x.by===S.me||S.isOwner)?'<button class="icon" data-act="gearDel" data-id="'+x.id+'" aria-label="Remove">✕</button>':'')+'</div>';}).join(''):'<p class="hand">Nothing listed yet.</p>')+
    '<form class="row" data-form="gear" style="margin-top:8px"><input name="text" placeholder="e.g. Switch + 4 controllers" maxlength="80" required><button class="btn sm">Add</button></form>');
};
on(['gear','crew','me'],'gear');
FORMS.gear=function(f){addDoc('gear',{text:f.text.value.trim(),k:S.me||''}).then(function(){feed(nm(S.me)+' is bringing '+f.text.value.trim()+'.');f.reset();});};
ACT.gearDel=function(t){delDoc('gear',t.dataset.id,'Item');};

/* ---- cabin cup ---- */
function cupTotals(){var t={};CK.forEach(function(k){t[k]=0;});list('points').forEach(function(p){if(t[p.k]!=null)t[p.k]+=(+p.pts||0);});return t;}
R.cup=function(){
  var t=cupTotals(),aw=list('awards'),order=CK.slice().sort(function(a,b){return t[b]-t[a];}),top=t[order[0]];
  $$('.cupWho').forEach(function(s){if(!s.options.length||s._me!==S.me){s.innerHTML=crewOpts(S.me||'');s._me=S.me;}});
  paint('cupBoard',order.map(function(k,i){var mine=aw.filter(function(a){return a.k===k;});
    return '<div class="tcard">'+(top>0&&t[k]===top?'<img class="crown" src="img/trophy.png" alt="Leader">':'')+'<span class="rank">#'+(i+1)+'</span>'+av(k,'idle')+'<div><b>'+esc(nm(k))+'</b></div><div class="pts">'+t[k]+'</div><div class="stamps">'+mine.map(function(a){return '<span class="stampb'+(S.ui.stampNew===a.id?' in':'')+'" style="--r:'+rot(a.id,5)+'">'+esc(a.title)+'</span>';}).join('')+'</div></div>';}).join(''));
  var log=list('points').map(function(p){return {id:p.id,c:'points',ts:p.ts,k:p.k,h:(p.pts>0?'+':'')+p.pts+' '+(p.event?'· '+esc(p.event)+' ':'')+(p.reason?'— '+esc(p.reason):'')};}).concat(aw.map(function(a){return {id:a.id,c:'awards',ts:a.ts,k:a.k,h:'earned “'+esc(a.title)+'”'};})).sort(function(a,b){return b.ts-a.ts;}).slice(0,25);
  paint('cupLog','<div class="log">'+(log.length?log.map(function(l){return '<div>'+av(l.k)+'<span><b>'+esc(nm(l.k))+'</b> '+l.h+'</span><button class="icon" data-act="cupDel" data-c="'+l.c+'" data-id="'+l.id+'" aria-label="Remove" style="margin-left:auto">✕</button></div>';}).join(''):'<p class="hand">No points yet. The Cup awaits.</p>')+'</div>');
  S.ui.stampNew=null;
};
on(['points','awards','crew','online','me'],'cup');
FORMS.points=function(f){var k=f.k.value,p=parseInt(f.pts.value,10)||0;if(!k||!p){toast('Pick a critter and some points.');return;}addDoc('points',{k:k,pts:p,event:f.event.value.trim(),reason:f.reason.value.trim()}).then(function(){cheer(k);feed(nm(k)+' got '+(p>0?'+':'')+p+' Cabin Cup point'+(Math.abs(p)===1?'':'s')+(f.event.value.trim()?' in '+f.event.value.trim():'')+'.');f.reason.value='';});};
FORMS.award=function(f){var k=f.k.value,title=f.title.value.trim()||f.preset.value;if(!k||!title){toast('Pick a critter and an achievement.');return;}addDoc('awards',{k:k,title:title}).then(function(id){S.ui.stampNew=id;mark('cup');cheer(k);feed(nm(k)+' earned “'+title+'”!');f.title.value='';f.preset.value='';});};
ACT.cupDel=function(t){delDoc(t.dataset.c,t.dataset.id,'Entry');};
function ceremony(){
  var t=cupTotals(),aw=list('awards'),order=CK.slice().sort(function(a,b){return t[b]-t[a];});
  openModal('<h2>The Cabin Cup Awards</h2><p class="hand">Please hold your applause until all critters have been honoured. (Or don’t.)</p>'+
    '<div class="row wrap" style="justify-content:center;align-items:flex-end;gap:16px;margin:16px 0">'+[order[1],order[0],order[2]].map(function(k,i){var h=[110,150,90][i];return '<div style="text-align:center">'+av(k,'idle').replace('class="av ','style="--s:'+(i===1?90:70)+'px" class="av ')+'<div style="background:var(--woodbg);border:4px solid var(--walnut);height:'+h+'px;width:96px;border-radius:8px 8px 0 0;display:grid;place-items:center;font:400 28px var(--head);color:#3e2a1e">'+(i===1?1:i===0?2:3)+'</div><b>'+esc(nm(k))+'</b><div class="fine">'+t[k]+' pts</div></div>';}).join('')+'</div>'+
    order.map(function(k){var m=aw.filter(function(a){return a.k===k;});return '<div class="gentry">'+av(k)+'<span class="tx"><b>'+esc(nm(k))+'</b> — '+(m.length?m.map(function(a){return esc(a.title);}).join(', '):'Certified Wonderful Critter')+'</span></div>';}).join(''));
  confetti(140);
}

/* ---- packing ---- */
function packItems(k){var d=list('packing').find(function(x){return x.id===k;});var m=(d&&d.items)||{};return Object.keys(m).filter(function(id){return m[id]&&m[id].text;}).map(function(id){return Object.assign({id:id},m[id]);}).sort(function(a,b){return (a.o||0)-(b.o||0);});}
function packDone(k){var it=packItems(k);return it.length>0&&it.every(function(x){return x.done;});}
R.bags=function(){
  var sel=S.ui.bagK||S.me||'';
  paint('bagTags',CREW.map(function(c){var it=packItems(c.k),d=it.filter(function(x){return x.done;}).length,pc=it.length?Math.round(d/it.length*100):0;
    return '<button class="lugtag'+(sel===c.k?' sel':'')+'" style="--r:'+rot(c.k,3)+'" data-act="pickBag" data-k="'+c.k+'">'+av(c.k)+'<b>'+esc(c.name)+'</b><span class="pct">'+pc+'% packed</span>'+(packDone(c.k)?'<span class="ready">Packed and Ready!</span>':'')+'</button>';}).join(''));
  if(!sel){paint('myBag','<div class="bag-inner"><p class="hand">Tap a luggage tag to peek inside a bag.</p>'+(S.me?'':'<button class="btn sm" data-act="pickMe">Pick your critter</button>')+'</div>');return;}
  var it=packItems(sel),ed=canEditChar(sel),done=packDone(sel);
  paint('myBag','<div class="bag-inner"><h3>'+av(sel)+esc(nm(sel))+'’s bag</h3>'+(it.length?it.map(function(x){return '<div class="pitem'+(x.done?' done':'')+'"><button class="cb" data-act="packCheck" data-k="'+sel+'" data-id="'+x.id+'" '+(ed?'':'disabled')+' aria-label="Packed '+esc(x.text)+'">'+CB+'</button><span class="tx">'+esc(x.text)+'</span>'+(ed?'<button class="icon" data-act="packDel" data-k="'+sel+'" data-id="'+x.id+'" aria-label="Remove">✕</button>':'<span></span>')+'</div>';}).join(''):'<p class="hand">This bag is empty.</p>')+
    (ed?'<form class="row" data-form="packAdd" data-k="'+sel+'" style="margin-top:8px"><input name="text" placeholder="Add something to pack" maxlength="60" required><button class="btn sm">Add</button></form>':'<p class="fine">Only '+esc(nm(sel))+' can tick their own bag.</p>')+
    (done?'<div class="suitcase"><img src="img/luggage.png" alt="">Packed and Ready!</div>':'')+'</div>');
};
on(['packing','crew','online','me'],'bags');
ACT.pickBag=function(t){S.ui.bagK=t.dataset.k;mark('bags');};
ACT.packCheck=function(t){
  var k=t.dataset.k,id=t.dataset.id,x=packItems(k).find(function(i){return i.id===id;});if(!x)return;
  var p={items:{}};p.items[id]={done:!x.done};var wasDone=packDone(k);
  mergeDoc('packing/'+k,p).then(function(){if(!x.done){sparks(t,6);var it=packItems(k);if(!wasDone&&it.every(function(i){return i.id===id||i.done;})){cheer(k);celebrate(nm(k)+' is Packed and Ready!');feed(nm(k)+' finished packing!');}}});
};
FORMS.packAdd=function(f){var k=f.dataset.k,id='i'+Date.now().toString(36),p={items:{}};p.items[id]={text:f.text.value.trim(),done:false,o:Date.now()};mergeDoc('packing/'+k,p).then(function(){f.reset();});};
ACT.packDel=function(t){var p={items:{}};p.items[t.dataset.id]=null;mergeDoc('packing/'+t.dataset.k,p);};
FORMS.gpack=function(f){addDoc('gpack',{text:f.text.value.trim(),k:'',done:false}).then(function(){f.reset();});};
R.gpack=function(){
  var g=list('gpack').slice().sort(function(a,b){return (a.done?1:0)-(b.done?1:0)||(a.ts||0)-(b.ts||0);});
  paint('groupPack',g.length?g.map(function(x){return '<div class="gp'+(x.done?' done':'')+'"><button class="cb" data-act="gpCheck" data-id="'+x.id+'" aria-label="Packed '+esc(x.text)+'">'+CB+'</button><span class="tx">'+esc(x.text)+'</span><span class="row"><select data-gpk="'+x.id+'" aria-label="Who brings it">'+crewOpts(x.k||'','Who?')+'</select><button class="icon" data-act="gpDel" data-id="'+x.id+'" aria-label="Remove">✕</button></span></div>';}).join(''):'<p class="hand">No group gear yet.</p>');
};
on(['gpack','crew','me'],'gpack');
ACT.gpCheck=function(t){var x=list('gpack').find(function(i){return i.id===t.dataset.id;});updDoc('gpack/'+x.id,{done:!x.done}).then(function(){if(!x.done){sparks(t,6);feed(nm(S.me)+' packed the '+x.text+'.');}});};
ACT.gpDel=function(t){delDoc('gpack',t.dataset.id,'Item');};
document.addEventListener('change',function(e){var id=e.target.dataset&&e.target.dataset.gpk;if(!id)return;var v=e.target.value;updDoc('gpack/'+id,{k:v}).then(function(){if(v)feed(nm(v)+' is bringing the '+(list('gpack').find(function(i){return i.id===id;})||{}).text+'.');});});
