/* Dr. Eslam Nady Dental Clinic — redesign behaviour (theme toggle §3.1, booking composer §4.9, before/after viewer §4.6, menu, status, maps, motion §5). Extracted from index.html 2026-12-03. */

(function(){
'use strict';
var root=document.documentElement, body=document.body;

/* ---------- theme toggle (reused from v40, spec §3.1) ---------- */
var themeBtn=document.getElementById('themeToggle');
var themeMeta=document.querySelector('meta[name="theme-color"]');
function isDark(){return root.getAttribute('data-theme')==='dark';}
function syncTheme(){
  var dark=isDark();
  themeBtn.setAttribute('aria-label',dark?'التبديل إلى الوضع الفاتح':'التبديل إلى الوضع الداكن');
  themeBtn.setAttribute('title',dark?'التبديل إلى الوضع الفاتح':'التبديل إلى الوضع الداكن');
  if(themeMeta)themeMeta.setAttribute('content',dark?'#070707':'#F6F8F7');
}
function applyTheme(dark,evt){
  function flip(){
    if(dark)root.setAttribute('data-theme','dark');else root.removeAttribute('data-theme');
    try{localStorage.setItem('en-theme',dark?'dark':'light');}catch(e){}
    syncTheme();
  }
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(evt&&document.startViewTransition&&!reduce){
    var r=themeBtn.getBoundingClientRect();
    var x=r.left+r.width/2,y=r.top+r.height/2;
    var endR=Math.hypot(Math.max(x,window.innerWidth-x),Math.max(y,window.innerHeight-y));
    var tr=document.startViewTransition(flip);
    tr.ready.then(function(){
      document.documentElement.animate(
        {clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+endR+'px at '+x+'px '+y+'px)']},
        {duration:650,easing:'cubic-bezier(.7,0,.2,1)',pseudoElement:'::view-transition-new(root)'}
      );
    });
  }else{flip();}
}
if(themeBtn){
  themeBtn.removeAttribute('hidden');
  syncTheme();
  themeBtn.addEventListener('click',function(e){applyTheme(!isDark(),e);});
}

/* ---------- entrance animations (M1–M5): add .loaded after first paint ---------- */
function raf(fn){if(window.requestAnimationFrame)window.requestAnimationFrame(fn);else setTimeout(fn,0);}
function markLoaded(){body.classList.add('loaded');}
raf(function(){raf(markLoaded);});

/* ---------- reveal on scroll (M7) ---------- */
var revealEls=Array.prototype.slice.call(document.querySelectorAll('.reveal'));
if('IntersectionObserver' in window){
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}
    });
  },{threshold:.15});
  revealEls.forEach(function(el){io.observe(el);});
}else{
  revealEls.forEach(function(el){el.classList.add('in');});
}

/* ---------- header shadow + floating WhatsApp (M6, §4.13) ---------- */
var header=document.getElementById('siteHeader');
var waFloat=document.getElementById('waFloat');
function onScroll(){
  var y=window.scrollY||window.pageYOffset||0;
  if(header)header.classList.toggle('scrolled',y>60);
  if(waFloat)waFloat.classList.toggle('show',y>700);
}
window.addEventListener('scroll',onScroll,{passive:true});
onScroll();
window.__onScroll=onScroll;

/* ---------- open/closed status (§4.1) ---------- */
function cairoHM(date){
  var f=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hour12:false});
  var p={};
  f.formatToParts(date).forEach(function(x){p[x.type]=x.value;});
  return {h:+p.hour,m:+p.minute};
}
function getStatus(date){
  var t=cairoHM(date||new Date());
  var mins=t.h*60+t.m;
  var open=mins>=600&&mins<1320;
  return {open:open,text:open?'مفتوح الآن حتى 10 مساءً':'مغلق الآن، نفتح 10 صباحًا'};
}
var statusEl=document.getElementById('announceStatus');
var statusText=document.getElementById('announceStatusText');
function updateStatus(date){
  var s=getStatus(date);
  if(statusText)statusText.textContent=s.text;
  if(statusEl)statusEl.classList.toggle('closed',!s.open);
}
updateStatus();
setInterval(updateStatus,60000);
window.ClinicStatus={get:getStatus,update:updateStatus,cairoHM:cairoHM};

/* ---------- menu sheet (§4.2) ---------- */
var menuBtn=document.getElementById('menuBtn');
var menuSheet=document.getElementById('menuSheet');
var menuClose=document.getElementById('menuClose');
var lastFocus=null;
function focusables(){
  return Array.prototype.slice.call(menuSheet.querySelectorAll('a[href],button:not([disabled])')).filter(function(el){return el.offsetParent!==null||el===menuClose;});
}
function openMenu(){
  lastFocus=document.activeElement;
  menuSheet.hidden=false;
  raf(function(){menuSheet.classList.add('open');});
  menuBtn.setAttribute('aria-expanded','true');
  document.body.style.overflow='hidden';
  var links=menuSheet.querySelectorAll('nav a');
  if(links.length)links[0].focus();
}
function closeMenu(){
  menuSheet.classList.remove('open');
  menuBtn.setAttribute('aria-expanded','false');
  document.body.style.overflow='';
  setTimeout(function(){menuSheet.hidden=true;},250);
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
if(menuBtn&&menuSheet){
  menuBtn.addEventListener('click',openMenu);
  if(menuClose)menuClose.addEventListener('click',closeMenu);
  menuSheet.querySelectorAll('nav a, .btn').forEach(function(a){
    a.addEventListener('click',closeMenu);
  });
  document.addEventListener('keydown',function(e){
    if(menuSheet.hidden)return;
    if(e.key==='Escape'){e.preventDefault();closeMenu();return;}
    if(e.key==='Tab'){
      var f=focusables();
      if(!f.length)return;
      var first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
}

/* ---------- booking: one shared state (§4.9) ---------- */
var WA_NUMBER='201033509330'; /* all bookings -> clinic WhatsApp; الغرق 01003069310 is calls-only, no WhatsApp */
var state={service:'',branch:'',name:''};
var prevState={service:'',branch:'',name:''};
var dockService=document.getElementById('dockService');
var dockBranch=document.getElementById('dockBranch');
var dockGo=document.getElementById('dockGo');
var bookName=document.getElementById('bookName');
var bookError=document.getElementById('bookError');
var chatBubble=document.getElementById('chatBubble');
var bookSend=document.getElementById('bookSend');
function buildMessage(){
  return 'السلام عليكم، عايز أحجز ميعاد '+state.service+'، '+state.branch+'، اسمي '+state.name;
}
function esc(v){
  return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function renderBubble(){
  function part(key,val){
    if(val)return '<span class="filled'+(prevState[key]!==val&&prevState[key]===''?' hl':'')+'">'+esc(val)+'</span>';
    return '<span class="missing" data-part="'+key+'">'+({service:'الخدمة',branch:'الفرع',name:'اسمك'})[key]+'</span>';
  }
  chatBubble.innerHTML='السلام عليكم، عايز أحجز ميعاد '+part('service',state.service)+'، '+part('branch',state.branch)+'، اسمي '+part('name',state.name);
  prevState={service:state.service,branch:state.branch,name:state.name};
}
function syncBookingUI(){
  document.querySelectorAll('#serviceChips .chip').forEach(function(c){
    c.setAttribute('aria-pressed',c.getAttribute('data-service')===state.service?'true':'false');
  });
  document.querySelectorAll('#branchChips .chip').forEach(function(c){
    c.setAttribute('aria-pressed',c.getAttribute('data-branch')===state.branch?'true':'false');
  });
  if(dockService)dockService.value=state.service;
  if(dockBranch)dockBranch.value=state.branch;
  renderBubble();
}
function setBooking(patch,scroll){
  if(patch.service!==undefined)state.service=patch.service;
  if(patch.branch!==undefined)state.branch=patch.branch;
  if(patch.name!==undefined)state.name=patch.name;
  if(bookError)bookError.textContent='';
  syncBookingUI();
  if(scroll){
    var t=document.getElementById('booking');
    if(t&&t.scrollIntoView)t.scrollIntoView({behavior:'smooth',block:'start'});
  }
}
document.querySelectorAll('#serviceChips .chip').forEach(function(c){
  c.addEventListener('click',function(){setBooking({service:c.getAttribute('data-service')});});
});
document.querySelectorAll('#branchChips .chip').forEach(function(c){
  c.addEventListener('click',function(){setBooking({branch:c.getAttribute('data-branch')});});
});
if(bookName)bookName.addEventListener('input',function(){
  state.name=bookName.value.trim();
  if(bookError)bookError.textContent='';
  renderBubble();
});
if(dockGo)dockGo.addEventListener('click',function(){
  var patch={};
  if(dockService&&dockService.value)patch.service=dockService.value;
  if(dockBranch&&dockBranch.value)patch.branch=dockBranch.value;
  setBooking(patch,true);
});
document.querySelectorAll('.service-book').forEach(function(b){
  b.addEventListener('click',function(){
    setBooking({service:b.getAttribute('data-service')},true);
  });
});
function validateBooking(){
  if(!state.service)return {msg:'اختار الخدمة الأول.',focus:function(){var c=document.querySelector('#serviceChips .chip');if(c)c.focus();}};
  if(!state.branch)return {msg:'اختار الفرع.',focus:function(){var c=document.querySelector('#branchChips .chip');if(c)c.focus();}};
  if(!state.name)return {msg:'اكتب اسمك عشان نكمل الحجز.',focus:function(){if(bookName)bookName.focus();}};
  return null;
}
if(bookSend)bookSend.addEventListener('click',function(){
  var err=validateBooking();
  if(err){
    if(bookError)bookError.textContent=err.msg;
    err.focus();
    return;
  }
  var url='https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(buildMessage());
  window.open(url,'_blank','noopener');
});
renderBubble();
window.Booking={state:state,set:setBooking,buildMessage:buildMessage,validate:validateBooking,sync:syncBookingUI};

/* ---------- before/after viewer (§4.6) ---------- */
var CASES=[
  {title:'حشو ليزر قفل مسافات',before:'assets/img/case-1-before.webp',after:'assets/img/case-1-after.webp',beforeSet:'assets/img/case-1-before-800.webp 800w, assets/img/case-1-before.webp 1200w',afterSet:'assets/img/case-1-after-800.webp 800w, assets/img/case-1-after.webp 1200w',bw:1200,bh:594,aw:1200,ah:595,beforeAlt:'قبل العلاج — حشو ليزر قفل مسافات',afterAlt:'بعد العلاج — حشو ليزر قفل مسافات',xray:false},
  {title:'تبييض',before:'assets/img/case-2-before.webp',after:'assets/img/case-2-after.webp',beforeSet:'assets/img/case-2-before-800.webp 800w, assets/img/case-2-before.webp 1128w',afterSet:'assets/img/case-2-after-800.webp 800w, assets/img/case-2-after.webp 1128w',bw:1128,bh:559,aw:1128,ah:559,beforeAlt:'قبل العلاج — تبييض',afterAlt:'بعد العلاج — تبييض',xray:false},
  {title:'تركيبة زيركونيا',before:'assets/img/case-3-before.webp',after:'assets/img/case-3-after.webp',beforeSet:'assets/img/case-3-before-800.webp 800w, assets/img/case-3-before.webp 960w',afterSet:'assets/img/case-3-after-800.webp 800w, assets/img/case-3-after.webp 960w',bw:960,bh:635,aw:960,ah:635,beforeAlt:'قبل العلاج — تركيبة زيركونيا',afterAlt:'بعد العلاج — تركيبة زيركونيا',xray:false},
  {title:'حشو ليزر',before:'assets/img/case-4-before.webp',after:'assets/img/case-4-after.webp',beforeSet:'assets/img/case-4-before-800.webp 800w, assets/img/case-4-before.webp 959w',afterSet:'assets/img/case-4-after-800.webp 800w, assets/img/case-4-after.webp 959w',bw:959,bh:635,aw:959,ah:635,beforeAlt:'قبل العلاج — حشو ليزر',afterAlt:'بعد العلاج — حشو ليزر',xray:false},
  {title:'حشو طرابيش أطفال',before:'assets/img/case-5-before.webp',after:'assets/img/case-5-after.webp',beforeSet:'assets/img/case-5-before-480.webp 480w, assets/img/case-5-before.webp 738w',afterSet:'assets/img/case-5-after-480.webp 480w, assets/img/case-5-after.webp 739w',bw:738,bh:487,aw:739,ah:487,beforeAlt:'أسنان طفل بها تسوس قبل العلاج',afterAlt:'أسنان طفل بعد حشو الطرابيش المعدنية',xray:false},
  {title:'خلع جراحي لضرس العقل',xray:true,xraySrc:'assets/img/case-6-xray.webp',xrayAlt:'الأشعة قبل الخلع، والضرس بعد استخراجه'}
];
var baStage=document.getElementById('baStage');
var baBeforeImg=document.getElementById('baBeforeImg');
var baAfterImg=document.getElementById('baAfterImg');
var baXrayImg=document.getElementById('baXrayImg');
var baHandle=document.getElementById('baHandle');
var baTitle=document.getElementById('baCaseTitle');
var baTagBefore=document.getElementById('baTagBefore');
var baTagAfter=document.getElementById('baTagAfter');
var baPos=50, baCase=0;
function clampPos(v){return Math.max(3,Math.min(97,v));}
function setPos(v){
  baPos=clampPos(v);
  baStage.style.setProperty('--ba-pos',baPos+'%');
  baStage.style.setProperty('--ba-clip',(100-baPos)+'%');
  baHandle.setAttribute('aria-valuenow',String(baPos));
  baHandle.setAttribute('aria-valuetext',baPos+' بالمئة');
}
function showCase(i){
  baCase=i;
  var c=CASES[i];
  baTitle.textContent=c.title;
  document.querySelectorAll('.ba-thumb').forEach(function(t,k){
    t.setAttribute('aria-pressed',k===i?'true':'false');
  });
  if(c.xray){
    baBeforeImg.hidden=true;baAfterImg.hidden=true;baXrayImg.hidden=false;
    baHandle.hidden=true;baTagBefore.hidden=true;baTagAfter.hidden=true;
    baXrayImg.src=c.xraySrc;baXrayImg.alt=c.xrayAlt;
  }else{
    baBeforeImg.hidden=false;baAfterImg.hidden=false;baXrayImg.hidden=true;
    baHandle.hidden=false;baTagBefore.hidden=false;baTagAfter.hidden=false;
    baBeforeImg.src=c.before;baBeforeImg.srcset=c.beforeSet;baBeforeImg.alt=c.beforeAlt;
    baBeforeImg.width=c.bw;baBeforeImg.height=c.bh;
    baAfterImg.src=c.after;baAfterImg.srcset=c.afterSet;baAfterImg.alt=c.afterAlt;
    baAfterImg.width=c.aw;baAfterImg.height=c.ah;
    setPos(50);
  }
}
document.querySelectorAll('.ba-thumb').forEach(function(t){
  t.addEventListener('click',function(){showCase(+t.getAttribute('data-case'));});
});
function posFromEvent(e){
  var r=baStage.getBoundingClientRect();
  var x=(e.clientX!==undefined?e.clientX:(e.touches&&e.touches[0]?e.touches[0].clientX:0));
  return (r.right-x)/r.width*100;
}
var dragging=false;
baStage.addEventListener('pointerdown',function(e){
  if(CASES[baCase].xray)return;
  dragging=true;
  baStage.setPointerCapture&&baStage.setPointerCapture(e.pointerId);
  setPos(posFromEvent(e));
  e.preventDefault();
});
baStage.addEventListener('pointermove',function(e){if(dragging)setPos(posFromEvent(e));});
['pointerup','pointercancel'].forEach(function(ev){baStage.addEventListener(ev,function(){dragging=false;});});
baStage.addEventListener('touchstart',function(e){
  if(CASES[baCase].xray)return;
  setPos(posFromEvent(e));
},{passive:true});
baStage.addEventListener('touchmove',function(e){
  if(CASES[baCase].xray)return;
  setPos(posFromEvent(e));
},{passive:true});
baHandle.addEventListener('keydown',function(e){
  if(e.key==='ArrowLeft'){e.preventDefault();setPos(baPos+5);}
  else if(e.key==='ArrowRight'){e.preventDefault();setPos(baPos-5);}
});
setPos(50);
window.BAViewer={cases:CASES,show:showCase,setPos:setPos,getPos:function(){return baPos;},getCase:function(){return baCase;}};

/* ---------- maps: click to load (§4.11) ---------- */
document.querySelectorAll('.map-ph').forEach(function(btn){
  btn.addEventListener('click',function(){
    var q=btn.getAttribute('data-map');
    var frame=document.createElement('iframe');
    frame.src='https://www.google.com/maps?q='+encodeURIComponent(q)+'&output=embed';
    frame.setAttribute('loading','lazy');
    frame.setAttribute('title','خريطة فرع العيادة');
    frame.setAttribute('referrerpolicy','no-referrer-when-downgrade');
    btn.replaceWith(frame);
  });
});

/* ---------- journey line, scroll-linked (M13) ---------- */
var journeyList=document.getElementById('journeyList');
var journeyFill=document.getElementById('journeyFill');
var reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function updateJourney(){
  if(!journeyList||!journeyFill)return;
  if(reduceMotion){journeyFill.style.transform='scaleX(1)';return;}
  var r=journeyList.getBoundingClientRect();
  var vh=window.innerHeight||800;
  var k=(vh*0.85-r.top)/(vh*0.5);
  k=Math.max(0,Math.min(1,k));
  journeyFill.style.transform='scaleX('+k+')';
}
var journeyTicking=false;
window.addEventListener('scroll',function(){
  if(journeyTicking)return;
  journeyTicking=true;
  raf(function(){updateJourney();journeyTicking=false;});
},{passive:true});
updateJourney();
window.__updateJourney=updateJourney;
})();

/* ---------- doctors carousel (M14) ---------- */
(function(){
  var car=document.getElementById('docCarousel');
  if(!car)return;
  var cards=Array.prototype.slice.call(car.querySelectorAll('.doc-card'));
  var dotsWrap=document.getElementById('docDots');
  var dots=Array.prototype.slice.call(dotsWrap.querySelectorAll('.doc-dot'));
  var prev=document.getElementById('docPrev');
  var next=document.getElementById('docNext');
  var idx=0, timer=null, reduceMotion=(window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)').matches:false);
  function setActive(i){
    idx=(i+cards.length)%cards.length;
    dots.forEach(function(d,j){d.classList.toggle('active',j===idx);});
  }
  function goTo(i){
    i=(i+cards.length)%cards.length;
    /* scroll only the carousel (never the page); delta works in RTL too */
    var cr=car.getBoundingClientRect(), r=cards[i].getBoundingClientRect();
    var delta=(r.left+r.width/2)-(cr.left+cr.width/2);
    if(car.scrollBy)car.scrollBy({left:delta,behavior:reduceMotion?'auto':'smooth'});
    else car.scrollLeft+=delta;
    setActive(i);
  }
  var raf=null;
  function onScroll(){
    if(raf)return;
    raf=requestAnimationFrame(function(){
      raf=null;
      var cr=car.getBoundingClientRect(), cc=cr.left+cr.width/2, best=0, bd=Infinity;
      cards.forEach(function(c,i){
        var r=c.getBoundingClientRect(), d=Math.abs((r.left+r.width/2)-cc);
        if(d<bd){bd=d;best=i;}
      });
      setActive(best);
    });
  }
  car.addEventListener('scroll',onScroll,{passive:true});
  dots.forEach(function(d,i){d.addEventListener('click',function(){goTo(i);restartAuto();});});
  if(prev)prev.addEventListener('click',function(){goTo(idx-1);restartAuto();});
  if(next)next.addEventListener('click',function(){goTo(idx+1);restartAuto();});
  var paused=false, userStopped=false;
  var toggle=document.getElementById('docAutoToggle');
  function stopAuto(){if(timer){clearInterval(timer);timer=null;}}
  function startAuto(){
    if(timer||userStopped||reduceMotion||car.scrollWidth<=car.clientWidth+2)return;
    timer=setInterval(function(){
      if(paused||car.scrollWidth<=car.clientWidth+2)return;
      var r=car.getBoundingClientRect();
      if(r.bottom<0||r.top>window.innerHeight)return;
      goTo(idx+1);
    },4500);
  }
  function restartAuto(){stopAuto();startAuto();}
  car.addEventListener('pointerdown',function(){paused=true;});
  car.addEventListener('pointerup',function(){paused=false;});
  car.addEventListener('pointercancel',function(){paused=false;});
  car.addEventListener('pointerleave',function(){paused=false;});
  car.addEventListener('focusin',function(){paused=true;});
  car.addEventListener('focusout',function(){paused=false;});
  if(toggle){
    if(reduceMotion){toggle.hidden=true;}
    toggle.addEventListener('click',function(){
      userStopped=!userStopped;
      toggle.setAttribute('aria-pressed',userStopped?'true':'false');
      toggle.setAttribute('aria-label',userStopped?'تشغيل التقليب التلقائي':'إيقاف التقليب التلقائي');
      toggle.textContent=userStopped?'▶':'❚❚';
      if(userStopped)stopAuto();else startAuto();
    });
  }
  startAuto();
  setActive(0);
})();
