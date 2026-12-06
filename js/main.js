/* ===== Wiring + boot ===== */
function safely(fn,label){try{var r=fn();if(r&&r.catch)r.catch(function(e){if(e)console.warn(label,e);});}catch(e){console.error(label,e);toast('Oops, that didn\u2019t work. Try again?');}}
document.addEventListener('click',function(e){var t=e.target.closest('[data-act]');if(t&&ACT[t.dataset.act]&&!t.disabled){safely(function(){return ACT[t.dataset.act](t,e);},t.dataset.act);}});
document.addEventListener('submit',function(e){var f=e.target.closest('form[data-form]');if(!f)return;e.preventDefault();var fn=FORMS[f.dataset.form];if(fn)safely(function(){return fn(f);},f.dataset.form);});
document.addEventListener('toggle',function(e){var d=e.target;if(d.dataset&&d.dataset.keep){if(d.open)S.open.add(d.dataset.keep);else S.open.delete(d.dataset.keep);}},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('#overlay').hidden)closeModal();});
ACT.closeModal=closeModal;
$('#overlay').addEventListener('click',function(e){if(e.target.id==='overlay')closeModal();});
$('#soundBtn').addEventListener('click',toggleSound);
$('#motionBtn').addEventListener('click',function(){setMotion(!document.documentElement.classList.contains('rm'));});
$('#squirrel').addEventListener('click',function(e){toast(WHOLESOME[Math.floor(Math.random()*WHOLESOME.length)]);sparks(e.currentTarget,8,REACTS.leaf);});
(function(){
  var fab=$('#fab'),menu=$('#fabMenu');
  fab.addEventListener('click',function(){var open=menu.hidden;menu.hidden=!open;fab.setAttribute('aria-expanded',open);fab.classList.toggle('open',open);});
  menu.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;menu.hidden=true;fab.setAttribute('aria-expanded',false);fab.classList.remove('open');goTab(b.dataset.go,b.dataset.f);});
  document.addEventListener('click',function(e){if(!menu.hidden&&!e.target.closest('#fab,#fabMenu')){menu.hidden=true;fab.classList.remove('open');}});
})();

(async function boot(){
  try{
    if(lsGet('cc-rm',false))setMotion(true);
    initHero();initSnow();tickCountdown();setInterval(tickCountdown,1000);
    initChat();initPlan();initHotpotArt();initFun();initMoney();
    initAurora();initSnowballs();initCampfire();initBottomNav();initSwipe();initComposer();
    goTab(location.hash.slice(1)||lsGet('cc-tab','home'));
    window.__cabinBooted=true;
    setInterval(function(){mark('gazette');mark('chat');},60000);
    if(!window.claude||typeof window.claude.use!=='function'){status('Preview mode: open the cabin on claude.ai to plan together.');return;}
    status('Opening the cabin door…');
    var res=await Promise.all([claude.use('user'),claude.use('db')]),user=res[0],db=res[1];
    S.user=user;S.db=db;
    if(!db){if(!window.CABIN_STANDALONE)status('Sign in to claude.ai with your cabin invite to see and edit the plans.');renderAll();return;}
    if(user){S.uid=await user.id();S.isOwner=!!(await user.isOwner());var cw=null;try{cw=await user.can('data.write');}catch(e){}if(cw===false){S.readOnly=true;}}
    try{S.assets=await claude.use('assets');}catch(e){S.assets=null;}
    Object.keys(SUBS).forEach(subscribe);
    loadTimer=setTimeout(function(){if(!navigator.onLine)return;status('The signal is slow, so you\u2019re seeing the last saved notes. They\u2019ll update by themselves.');},12000);
    if(S.readOnly)setTimeout(function(){status('You can look around, but you have view-only access. Ask Nihith to invite you as an editor.');},1200);
    claude.use('room').then(function(room){if(room)initRoom(room);}).catch(function(){});
  }catch(err){console.error(err);if(!window.__cabinBooted&&window.cabinRescue)cabinRescue('boot');else status('Something went wrong opening the cabin. Pull down to refresh.');}
})();
