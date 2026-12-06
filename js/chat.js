/* ===== Campfire Chat ===== */
var NOTE_COLS=['#fff6c9','#F5EEDC','#f6d8d4','#d7e8ec','#e2ead9','#f3e3c5'];
function initChat(){
  S.ui.postKind='note';S.ui.chatF='latest';S.ui.chatQ='';S.ui.seen=null;
  $('#mentionChips').innerHTML=CREW.map(function(c){return '<button type="button" data-act="mention" data-n="'+esc(c.name)+'">@'+esc(c.name)+'</button>';}).join('');
  $('#taskWho').innerHTML=crewOpts('', 'Anyone');
  pollOptRows(2);
  $('#postKind').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.postKind=b.dataset.kind;$$('#postKind button').forEach(function(x){x.classList.toggle('on',x===b);});$('#pollBuild').hidden=S.ui.postKind!=='poll';$('#taskBuild').hidden=S.ui.postKind!=='task';$('#postText').placeholder=S.ui.postKind==='task'?'What needs doing? (e.g. Can someone bring an extension cord?)':S.ui.postKind==='poll'?'Add some context (optional)':'Scribble a note for the crew…';});
  $('#addOpt').addEventListener('click',function(){if($$('#pollOpts input').length<8)pollOptRows(1);});
  $('#chatFilter').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.ui.chatF=b.dataset.f;$$('#chatFilter button').forEach(function(x){x.classList.toggle('on',x===b);});mark('chat');});
  $('#chatSearch').addEventListener('input',function(e){S.ui.chatQ=e.target.value.toLowerCase();mark('chat');});
  $('#markRead').addEventListener('click',function(){lsSet('cc-seen',Date.now());mark('chat');toast('All caught up!');});
  $('#composer [name=photo]').addEventListener('change',function(e){$('#postPhotoName').textContent=e.target.files[0]?e.target.files[0].name:'';});
}
function pollOptRows(n){var w=$('#pollOpts');for(var i=0;i<n;i++){var inp=document.createElement('input');inp.name='opt';inp.maxLength=80;inp.placeholder='Option '+(w.children.length+1);inp.style.marginTop='6px';w.appendChild(inp);}}
ACT.mention=function(t){var ta=$('#postText'),s=ta.selectionStart||ta.value.length;ta.value=ta.value.slice(0,s)+'@'+t.dataset.n+' '+ta.value.slice(s);ta.focus();};
function upload(file){
  if(!file)return Promise.resolve(null);
  if(!S.assets){toast('Photo uploads need editor access to the cabin.');return Promise.reject();}
  if(!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)){toast('Please use a JPEG, PNG, GIF or WebP photo.');return Promise.reject();}
  if(file.size>15*1024*1024){toast('That photo is over 15 MB. Try a smaller one.');return Promise.reject();}
  toast('Uploading photo…');
  return S.assets.upload(file).then(function(r){return r.id;},function(e){toast('Upload failed. Try again.');throw e;});
}
FORMS.post=function(f){
  if(!S.me){openEntrance();return;}
  var kind=S.ui.postKind,text=f.text.value.trim(),link=f.link.value.trim(),file=f.photo.files[0];
  if(link&&!safeUrl(link)){toast('Links need to start with https://');return;}
  var data={kind:kind,text:text,link:link,pinned:false,decided:false,reacts:{},replies:{}};
  if(kind==='poll'){
    var q=f.pollq.value.trim(),os=$$('#pollOpts input').map(function(i){return i.value.trim();}).filter(Boolean);
    if(!q||os.length<2){toast('A poll needs a question and at least two options.');return;}
    data.poll={q:q,multi:f.multi.checked,options:os.map(function(o,i){return {id:'o'+i,text:o};})};data.votes={};
  }else if(!text&&!file){toast('Write something first!');return;}
  if(kind==='task')data.task={who:f.assignee.value||'',done:false};
  var btn=f.querySelector('[type=submit]');btn.disabled=true;
  upload(file).then(function(id){if(id)data.photo=id;return addDoc('posts',data);}).then(function(){
    f.reset();$('#pollOpts').innerHTML='';pollOptRows(2);$('#postPhotoName').textContent='';
    feed(nm(S.me)+(kind==='poll'?' started a poll: '+data.poll.q:kind==='task'?' asked for help: '+text.slice(0,50):' pinned a note.'));
    if(kind==='task'&&data.task.who)bubble(data.task.who,'?');
  }).catch(function(){}).then(function(){btn.disabled=false;});
};
function fmtText(t){
  var h=esc(t);
  h=h.replace(/https:\/\/[^\s<]+/g,function(u){return '<a href="'+u+'" target="_blank" rel="noopener">'+u+'</a>';});
  CREW.forEach(function(c){h=h.replace(new RegExp('@'+c.name+'\\b','gi'),'<span class="men">@'+c.name+'</span>');});
  return h;
}
function cnt(o){return Object.keys(o||{}).filter(function(k){return o[k];}).length;}
function noteHtml(p,i,first){
  var mine=p.by===S.me,can=mine||S.isOwner,seenTs=lsGet('cc-seen',0),unread=p.ts>seenTs&&p.by!==S.me;
  var fl=!first&&S.ui.seen&&!S.ui.seen.has(p.id)?' flutter':'';
  var h='<article class="note'+(p.pinned?' pinned':'')+fl+'" style="--nc:'+NOTE_COLS[i%NOTE_COLS.length]+';--r:'+rot(p.id,2.2)+'" data-id="'+p.id+'">';
  h+='<div class="who">'+(p.by?av(p.by):'')+'<span>'+esc(nm(p.by))+'</span>'+(unread?'<span class="pill sug">new</span>':'')+(p.kind==='poll'?'<span class="pill">poll</span>':p.kind==='task'?'<span class="pill">task</span>':'')+'<time title="'+new Date(p.ts||0).toLocaleString()+'">'+ago(p.ts)+(p.edited?' · edited':'')+'</time></div>';
  if(S.ui.editPost===p.id)h+='<form data-form="editPost" data-id="'+p.id+'"><textarea name="text" rows="3" maxlength="2000">'+esc(p.text)+'</textarea><div class="row"><button class="btn sm">Save</button><button type="button" class="btn ghost sm" data-act="cancelEdit">Cancel</button></div></form>';
  else if(p.text)h+='<div class="txt">'+fmtText(p.text)+'</div>';
  if(p.photo)h+='<img class="ph" src="'+esc(blobSrc(p.photo))+'" alt="Photo from '+esc(nm(p.by))+'" loading="lazy">';
  if(safeUrl(p.link))h+='<a class="lnk" href="'+esc(p.link)+'" target="_blank" rel="noopener">'+esc(p.link)+'</a>';
  if(p.poll){
    var votes=p.votes||{},tot=0,c={};Object.keys(votes).forEach(function(k){(votes[k]||[]).forEach(function(o){c[o]=(c[o]||0)+1;tot++;});});
    var my=votes[S.me]||[];
    h+='<div class="ballot"><b style="font-size:20px">'+esc(p.poll.q)+'</b>'+(p.poll.multi?'<span class="fine">Pick as many as you like</span>':'')+p.poll.options.map(function(o){var n=c[o.id]||0,pc=tot?Math.round(n/tot*100):0;var voters=Object.keys(votes).filter(function(k){return (votes[k]||[]).indexOf(o.id)>=0;});
      return '<button data-act="vote" data-id="'+p.id+'" data-o="'+o.id+'" class="'+(my.indexOf(o.id)>=0?'mine':'')+'" aria-pressed="'+(my.indexOf(o.id)>=0)+'"><span class="fill" style="width:'+pc+'%"></span><span>'+esc(o.text)+'</span><em>'+n+'</em><br><span>'+voters.map(function(k){return av(k);}).join('').replace(/class="av /g,'style="--s:20px" class="av ')+'</span></button>';}).join('')+'</div>';
  }
  if(p.task){h+='<div class="task-line"><button class="cb '+(p.task.done?'on':'')+'" data-act="taskDone" data-id="'+p.id+'" aria-label="Mark task done">'+CB+'</button>'+(p.task.who?'For '+who(p.task.who):'Anyone can grab this')+(p.task.done?' · <b>done!</b>':'')+'</div>';}
  if(p.decided)h+='<span class="stamp'+(S.ui.stampIn===p.id?' in':'')+'">DECIDED!</span>';
  var rx=p.reacts||{};
  h+='<div class="reacts">'+Object.keys(REACTS).map(function(r){var n=cnt(rx[r]),m=rx[r]&&rx[r][S.me];return (n||r==='heart')?'<button class="rx'+(m?' mine':'')+(n?'':' add')+'" data-act="react" data-id="'+p.id+'" data-r="'+r+'" aria-label="React '+r+'">'+REACTS[r]+(n||'')+'</button>':'';}).join('')+
    '<button class="rx add" data-act="rxMore" data-id="'+p.id+'" aria-label="More stickers">+</button></div>';
  if(S.ui.rxMore===p.id)h+='<div class="reacts">'+Object.keys(REACTS).map(function(r){return '<button class="rx" data-act="react" data-id="'+p.id+'" data-r="'+r+'">'+REACTS[r]+'</button>';}).join('')+'</div>';
  var reps=Object.keys(p.replies||{}).map(function(id){return Object.assign({id:id},p.replies[id]);}).filter(function(r){return r&&r.text;}).sort(function(a,b){return a.ts-b.ts;});
  if(reps.length||S.ui.replyTo===p.id){
    h+='<div class="replies">'+reps.map(function(r){return '<div class="reply">'+av(r.k)+'<div><b>'+esc(nm(r.k))+'</b> <span class="fine">'+ago(r.ts)+'</span><div class="txt">'+fmtText(r.text)+'</div></div>'+((r.k===S.me||S.isOwner)?'<button class="icon" data-act="delReply" data-id="'+p.id+'" data-r="'+r.id+'" aria-label="Delete reply">✕</button>':'')+'</div>';}).join('')+
      (S.ui.replyTo===p.id?'<form class="row" data-form="reply" data-id="'+p.id+'"><input name="text" maxlength="600" placeholder="Reply…" required><button class="btn sm">Send</button></form>':'')+'</div>';
  }
  h+='<div class="acts"><button class="icon" data-act="replyOpen" data-id="'+p.id+'">Reply</button><button class="icon" data-act="pin" data-id="'+p.id+'">'+(p.pinned?'Unpin':'Pin')+'</button><button class="icon" data-act="decide" data-id="'+p.id+'">'+(p.decided?'Undecide':'Mark decided')+'</button>'+
    (can?'<button class="icon" data-act="editPost" data-id="'+p.id+'">Edit</button><button class="icon" data-act="delPost" data-id="'+p.id+'">Delete</button>':'')+'</div>';
  return h+'</article>';
}
var CB='<svg viewBox="0 0 32 32"><rect class="box" x="3" y="3" width="26" height="26" rx="5"/><path class="tick" d="M8 17l6 6L25 9"/></svg>';
R.chat=function(){
  var posts=list('posts').slice(),f=S.ui.chatF,q=S.ui.chatQ,seenTs=lsGet('cc-seen',0);
  var unread=posts.filter(function(p){return p.ts>seenTs&&p.by!==S.me;}).length;
  $('#unreadCount').textContent=unread;$('#markRead').classList.toggle('has',unread>0);
  if(f==='pinned')posts=posts.filter(function(p){return p.pinned;});
  if(f==='unread')posts=posts.filter(function(p){return p.ts>seenTs&&p.by!==S.me;});
  if(f==='decided')posts=posts.filter(function(p){return p.decided;});
  if(f==='polls')posts=posts.filter(function(p){return p.poll;});
  if(f==='tasks')posts=posts.filter(function(p){return p.task;});
  if(q)posts=posts.filter(function(p){return (p.text+' '+(p.poll?p.poll.q:'')+' '+nm(p.by)+' '+Object.keys(p.replies||{}).map(function(k){return (p.replies[k]||{}).text||'';}).join(' ')).toLowerCase().indexOf(q)>=0;});
  if(f==='latest')posts.sort(function(a,b){return (b.pinned?1:0)-(a.pinned?1:0)||b.ts-a.ts;});
  var first=!S.ui.seen;
  paint('notes',posts.length?posts.map(function(p,i){return noteHtml(p,i,first);}).join(''):'<div class="empty" style="grid-column:1/-1"><img src="img/owl.png" alt="">'+(q||f!=='latest'?'Nothing matches that. The owl looked everywhere.':EMPTY.notes)+'</div>');
  if(S.loaded.posts){S.ui.seen=new Set(list('posts').map(function(p){return p.id;}));}
  S.ui.stampIn=null;
};
on(['posts','crew','online','me'],'chat');
function post(id){return list('posts').find(function(p){return p.id===id;})||{};}
ACT.vote=function(t){
  if(!S.me){openEntrance();return;}var p=post(t.dataset.id),o=t.dataset.o,my=((p.votes||{})[S.me]||[]).slice();
  var i=my.indexOf(o);if(i>=0)my.splice(i,1);else{if(!p.poll.multi)my=[];my.push(o);}
  var v={};v[S.me]=my;updDoc('posts/'+p.id,{votes:v});if(i<0)sparks(t,6);
};
ACT.react=function(t){
  if(!S.me){openEntrance();return;}var p=post(t.dataset.id),r=t.dataset.r,has=p.reacts&&p.reacts[r]&&p.reacts[r][S.me];
  var x={};x[r]={};x[r][S.me]=!has;updDoc('posts/'+p.id,{reacts:x});S.ui.rxMore=null;if(!has)floaties(t,REACTS[r],6);
};
ACT.rxMore=function(t){S.ui.rxMore=S.ui.rxMore===t.dataset.id?null:t.dataset.id;mark('chat');};
ACT.replyOpen=function(t){S.ui.replyTo=S.ui.replyTo===t.dataset.id?null:t.dataset.id;mark('chat');setTimeout(function(){var i=$('form[data-form="reply"] input');if(i)i.focus();},60);};
FORMS.reply=function(f){
  if(!S.me){openEntrance();return;}var id=f.dataset.id,txt=f.text.value.trim();if(!txt)return;var rid='r'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  var r={};r[rid]={k:S.me,text:txt,ts:Date.now()};S.ui.replyTo=null;
  updDoc('posts/'+id,{replies:r}).then(function(){var p=post(id);if(p.by&&p.by!==S.me)bubble(p.by,'…');feed(nm(S.me)+' replied to '+nm(p.by)+'.');});
};
ACT.delReply=function(t){var r={};r[t.dataset.r]=null;updDoc('posts/'+t.dataset.id,{replies:r});};
ACT.pin=function(t){var p=post(t.dataset.id);updDoc('posts/'+p.id,{pinned:!p.pinned});};
ACT.decide=function(t){var p=post(t.dataset.id);if(!p.decided)S.ui.stampIn=p.id;updDoc('posts/'+p.id,{decided:!p.decided,decidedBy:S.me||null}).then(function(){if(!p.decided)feed(nm(S.me)+' stamped a decision: '+(p.poll?p.poll.q:(p.text||'').slice(0,50)));});};
ACT.taskDone=function(t){var p=post(t.dataset.id);updDoc('posts/'+p.id,{task:{done:!p.task.done,doneBy:S.me||null}}).then(function(){if(!p.task.done){sparks(t,10);if(S.me)cheer(S.me);feed(nm(S.me)+' finished a task.');}});};
ACT.editPost=function(t){S.ui.editPost=t.dataset.id;mark('chat');};
ACT.cancelEdit=function(){S.ui.editPost=null;mark('chat');};
FORMS.editPost=function(f){var id=f.dataset.id;S.ui.editPost=null;updDoc('posts/'+id,{text:f.text.value.trim(),edited:Date.now()});};
ACT.delPost=function(t){delDoc('posts',t.dataset.id,'Note',{confirm:'Delete note'});};
/* pin a reminder from the Info section */
function pinToChat(text){if(!S.me){openEntrance();return;}addDoc('posts',{kind:'note',text:text,link:'',pinned:true,decided:false,reacts:{},replies:{}}).then(function(){toast('Pinned to the Campfire Chat.');});}
