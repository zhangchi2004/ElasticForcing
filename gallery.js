'use strict';
(() => {
 const hero=[...document.querySelectorAll('.slide video')];
 const featured=new Set(hero.map(v=>new URL(v.getAttribute('src'),location.href).href));
 const states=[...document.querySelectorAll('.demo-card')].map(card=>({card,video:card.querySelector('video'),button:card.querySelector('button'),visible:false,userPaused:false}));
 const resources=new Map(states.map(s=>{const url=new URL(s.video.dataset.src,location.href).href;return [url,{url,featured:featured.has(url),blob:null,attempts:0}];}));
 states.forEach(s=>s.resource=resources.get(new URL(s.video.dataset.src,location.href).href));
 let active=null,backgroundAfter=performance.now()+1500,heroReady=false,closed=false;
 function sync(s){const playing=!s.video.paused;s.card.classList.toggle('playing',playing);s.card.querySelector('.play-symbol').textContent=playing?'Ⅱ':'▶';s.card.querySelector('.play-label').textContent=playing?'Pause':'Play';s.button.setAttribute('aria-label',`${playing?'Pause':'Play'} ${s.card.querySelector('h3').textContent}`);}
 function full(v){if(v.error)return true;if(!Number.isFinite(v.duration)||!v.duration)return false;return v.buffered.length>0&&v.buffered.start(0)<.1&&v.buffered.end(v.buffered.length-1)>=v.duration-.15;}
 function heroWaiting(){return hero.some(v=>!v.paused&&!v.ended&&v.readyState<3);}
 function wanted(s){return s.visible&&!s.userPaused&&!document.hidden;}
 async function start(s){
  if(!wanted(s))return;
  const v=s.video,r=s.resource,source=r.blob||(r.featured?r.url:null);
  if(!source)return;
  if(!v.getAttribute('src'))v.src=source;
  v.muted=true;
  try{await v.play();if(!wanted(s))v.pause();}catch{sync(s);}
 }
 function pending(s){const r=s.resource;return wanted(s)&&!r.featured&&!r.blob&&r.attempts<2;}
 function pump(){
  if(closed)return;
  if(!heroReady)heroReady=hero.every(full);
  const demand=states.find(pending);
  if(active){
   // A newly visible example or a stalling hero takes bandwidth from background work.
   active.urgent=states.some(s=>wanted(s)&&s.resource===active.resource);
   if(document.hidden||(!active.urgent&&(heroWaiting()||(demand&&demand.resource!==active.resource))))active.controller.abort();
   return;
  }
  if(document.hidden)return;
  let r=demand?.resource;
  if(!r){
   if(!heroReady||heroWaiting()||performance.now()<backgroundAfter||navigator.connection?.saveData)return;
   r=[...resources.values()].find(r=>!r.featured&&!r.blob&&r.attempts<2);
  }
  if(!r)return;
  const job={resource:r,urgent:!!demand,controller:new AbortController()};active=job;
  fetch(r.url,{signal:job.controller.signal,priority:job.urgent?'high':'low'}).then(async response=>{
   if(!response.ok)throw Error('Video unavailable');
   const blob=await response.blob();
   if(job.controller.signal.aborted||closed)return;
   r.blob=URL.createObjectURL(blob);
   states.filter(s=>s.resource===r).forEach(start);
  }).catch(error=>{if(error.name!=='AbortError'){r.attempts++;states.filter(s=>s.resource===r).forEach(sync);}}).finally(()=>{
   if(active===job)active=null;
   backgroundAfter=performance.now()+1200;
   if(!closed)pump();
  });
 }
 states.forEach(s=>{
  s.video.muted=true;s.video.loop=true;
  s.button.addEventListener('click',()=>{s.userPaused=!s.video.paused;if(s.userPaused)s.video.pause();else{s.resource.attempts=0;start(s);pump();}});
  ['play','pause','error'].forEach(e=>s.video.addEventListener(e,()=>sync(s)));sync(s);
 });
 const byElement=new Map(states.map(s=>[s.card,s]));
 const observer=new IntersectionObserver(entries=>{
  entries.forEach(e=>{const s=byElement.get(e.target);s.visible=e.isIntersecting&&e.intersectionRatio>=.08;if(s.visible)start(s);else s.video.pause();});pump();
 },{threshold:[0,.08]});states.forEach(s=>observer.observe(s.card));
 hero.forEach(v=>['progress','canplaythrough','waiting','playing','error'].forEach(e=>v.addEventListener(e,pump)));
 document.addEventListener('visibilitychange',()=>{states.forEach(s=>document.hidden?s.video.pause():start(s));pump();});
 document.addEventListener('pointerdown',()=>{states.forEach(start);pump();},{once:true});
 const timer=setInterval(pump,500);
 addEventListener('pagehide',e=>{if(e.persisted)return;closed=true;clearInterval(timer);active?.controller.abort();resources.forEach(r=>{if(r.blob)URL.revokeObjectURL(r.blob);});});
 pump();
})();
