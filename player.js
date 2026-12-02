'use strict';
(() => {
 const $=id=>document.getElementById(id),stage=$('stage');
 const slides=[...document.querySelectorAll('.slide')],videos=slides.map(s=>s.querySelector('video'));
 const icons={play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M9 5v14M15 5v14"/>',previous:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>'};
 const icon=(id,name)=>$(id).innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
 let current=0,transitioning=false,inView=false,userPaused=false,transitionTimer;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const format=n=>`${Math.floor((n||0)/60)}:${String(Math.floor((n||0)%60)).padStart(2,'0')}`;
 const segments=videos.map((_,i)=>{const b=document.createElement('button');b.className='segment';b.setAttribute('aria-label',`Play featured video ${i+1}`);b.innerHTML='<span class="fill"></span>';b.onclick=()=>go(i);$('segments').append(b);return b;});
 function slot(i){const o=(i-current+videos.length)%videos.length;return o===videos.length-1?-1:o;}
 function layout(){slides.forEach((s,i)=>{s.style.transition='none';s.style.setProperty('--slot',slot(i));s.classList.toggle('active',i===current);s.setAttribute('aria-hidden',String(i!==current));});void stage.offsetWidth;slides.forEach(s=>s.style.transition='');}
 function sync(){icon('toggle',userPaused?'play':'pause');$('toggle').setAttribute('aria-label',userPaused?'Play featured videos':'Pause featured videos');$('counter').innerHTML=`${String(current+1).padStart(2,'0')} <span>/ ${String(videos.length).padStart(2,'0')}</span>`;segments.forEach((b,i)=>i===current?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));}
 function mayPlay(i){return inView&&!document.hidden&&!userPaused&&Math.abs(slot(i))<=1;}
 function playback(){videos.forEach((v,i)=>{v.muted=true;v.loop=i!==current;if(!mayPlay(i)){v.pause();return;}v.play().then(()=>{if(!mayPlay(i))v.pause();else if(i===current)$('start').hidden=true;}).catch(e=>{if(i===current&&mayPlay(i)&&e.name!=='AbortError'){$('start').hidden=false;}});});sync();}
 function go(index,direction){
  if(transitioning||index===current)return;
  direction=direction??(index===(current+videos.length-1)%videos.length?-1:1);
  const adjacent=(current+direction+videos.length)%videos.length;
  if(index!==adjacent){const displaced=slides.findIndex((_,i)=>slot(i)===direction);slides[index].style.transition='none';slides[displaced].style.transition='none';slides[index].style.setProperty('--slot',direction);slides[displaced].style.setProperty('--slot',2*direction);void stage.offsetWidth;slides[index].style.transition='';slides[displaced].style.transition='';}
  else if(direction<0){const far=slides.find((_,i)=>slot(i)===videos.length-2);far.style.transition='none';far.style.setProperty('--slot',-2);void far.offsetWidth;far.style.transition='';}
  transitioning=true;videos[index].currentTime=0;
  slides.forEach((s,i)=>{s.style.setProperty('--slot',Number(s.style.getPropertyValue('--slot'))-direction);s.classList.toggle('active',i===index);});
  current=index;userPaused=false;playback();
  clearTimeout(transitionTimer);transitionTimer=setTimeout(()=>{layout();transitioning=false;playback();if(videos[current].ended)go((current+1)%videos.length,1);},reduced.matches?20:660);
 }
 function toggle(){userPaused=!userPaused;playback();}
 $('toggle').onclick=toggle;$('start').onclick=()=>{userPaused=false;videos[current].load();playback();};
 $('previous').onclick=()=>go((current+videos.length-1)%videos.length,-1);$('next').onclick=()=>go((current+1)%videos.length,1);
 slides.forEach((s,i)=>{s.onclick=()=>{if(i!==current)go(i);};videos[i].addEventListener('ended',()=>{if(i===current&&!transitioning)go((current+1)%videos.length,1);});videos[i].addEventListener('error',()=>{if(i===current){$('start').hidden=false;$('start').textContent='Retry playback';}});});
 let touch=null;stage.addEventListener('touchstart',e=>{if(e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});stage.addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)go((current+(dx<0?1:videos.length-1))%videos.length,dx<0?1:-1);},{passive:true});stage.addEventListener('touchcancel',()=>touch=null,{passive:true});
 document.addEventListener('keydown',e=>{if(!inView||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('button,a,input,textarea'))return;const action={' ':toggle,ArrowRight:()=>$('next').click(),ArrowLeft:()=>$('previous').click()}[e.key];if(action){e.preventDefault();action();}});
 new IntersectionObserver(entries=>{inView=entries[0].isIntersecting&&entries[0].intersectionRatio>=.1;playback();},{threshold:[0,.1]}).observe(stage);
 document.addEventListener('visibilitychange',playback);document.addEventListener('pointerdown',playback,{once:true});
 function progress(){const v=videos[current],d=Number.isFinite(v.duration)?v.duration:0;$('time').textContent=`${format(v.currentTime)} / ${format(d)}`;segments.forEach((b,i)=>b.firstElementChild.style.transform=`scaleX(${i<current?1:i===current&&d?Math.min(1,v.currentTime/d):0})`);requestAnimationFrame(progress);}
 icon('previous','previous');icon('next','next');layout();sync();progress();
})();
