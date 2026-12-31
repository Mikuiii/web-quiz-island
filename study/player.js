'use strict';
// Every diagram is a function of one playhead, from 0 to 1.
window.studyMovie = (() => {
 const ink='var(--ink)',muted='var(--muted)',teal='var(--teal)';
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=t=>{const a=clamp(t);return a*a*(3-2*a)};
 const lerp=(a,b,t)=>a+(b-a)*t;
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const txt=(x,y,v,size=14,color=ink,weight=600,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${esc(v)}</text>`;
 const rect=(x,y,w,h,fill,r=6,stroke='none')=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" fill="${fill}" rx="${r}" stroke="${stroke}"/>`;
 const line=(x1,y1,x2,y2,color=muted,w=2)=>`<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
 const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
 const arrow=(x1,y1,x2,y2,color=teal,w=2)=>{
   const a=Math.atan2(y2-y1,x2-x1);
   const barb=off=>line(x2,y2,x2-7*Math.cos(a+off),y2-7*Math.sin(a+off),color,w);
   return line(x1,y1,x2,y2,color,w)+barb(.5)+barb(-.5);
 };
 const tools={txt,rect,line,dot,arrow,clamp,ease,lerp};
 function filmFor(course,id){
   if(course==='network')return networkFilm;
   if(course==='marx')return marxFilm;
   if((id>=93&&id<=190)||[234,238,246].includes(id))return memoryFilm;
   return cpuFilm;
 }
 function attach(host,course,id,lesson,icon){
   const film=filmFor(course,id);
   const {title,duration:length}=lesson;
   const fmt=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
   const control=(cmd,content,name)=>`<button type="button" data-movie="${cmd}" aria-label="${name}" title="${name}">${content}</button>`;
   host.innerHTML=`<svg viewBox="0 0 360 168" role="img" aria-label="${esc(title)}动画" class="film-art"></svg>
     <div class="film-controls">
       ${control('toggle',icon('Pause'),'暂停')}
       <input type="range" aria-label="动画进度" min="0" max="${length}" value="0" step="100">
       <span class="film-time"></span>
       ${control('replay',icon('RotateCcw'),'从头播放')}
     </div>
   `;
   const get=selector=>host.querySelector(selector);
   const surface=get('.film-art'), seek=get('input'), time=get('.film-time');
   const toggle=get('[data-movie="toggle"]');
   let elapsed=0, frame=0, previous=null, painted=-1;
   let running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
   let inView=false, disposed=false, held=false;
   function sync(){
     const done=elapsed>=length, name=done?'重新播放':running?'暂停':'继续播放';
     toggle.innerHTML=icon(running?'Pause':'Play');
     toggle.title=name;toggle.setAttribute('aria-label',name);
   }
   function draw(){
     if(painted!==elapsed){
       surface.innerHTML=film(id,elapsed/length,tools);
       painted=elapsed;
     }
     const seconds=fmt(elapsed)+' / '+fmt(length);
     if(time.textContent!==seconds){
       time.textContent=seconds;
       seek.setAttribute('aria-valuetext',seconds);
     }
     seek.value=Math.round(elapsed);
     seek.style.setProperty('--played',(elapsed/length*100)+'%');
   }
   function tick(now){
     frame=0;
     if(disposed||!host.isConnected||!running||document.hidden||!inView||held)return;
     if(previous===null)previous=now;
     if(now-previous>=1000/30-1){
       if(!document.querySelector('dialog[open]')){
         elapsed=Math.min(length,elapsed+Math.min(150,now-previous));
         draw();
       }
       previous=now;
     }
     if(elapsed>=length){running=false;sync();return}
     frame=requestAnimationFrame(tick);
   }
   function schedule(){
     if(frame)cancelAnimationFrame(frame);
     frame=0;previous=null;
     if(!disposed&&running&&inView&&!held&&!document.hidden)frame=requestAnimationFrame(tick);
   }
   function command(cmd){
     if(cmd==='replay'||elapsed===length){elapsed=0;running=true;draw()}
     else running=!running;
     sync();schedule();
   }
   host.querySelectorAll('[data-movie]').forEach(b=>b.onclick=()=>command(b.dataset.movie));
   seek.addEventListener('pointerdown',()=>{held=true;schedule()});
   function release(){
     if(held){held=false;schedule()}
   }
   window.addEventListener('pointerup',release);
   window.addEventListener('pointercancel',release);
   window.addEventListener('blur',release);
   seek.addEventListener('input',()=>{
     elapsed=+seek.value;if(elapsed>=length)running=false;
     draw();sync();schedule();
   });
   const observer=new IntersectionObserver(([entry])=>{
     inView=entry.intersectionRatio>=.8 || entry.intersectionRect.height>=innerHeight*.75;
     schedule();
   },{threshold:[0,.25,.5,.65,.75,.8,1]});
   observer.observe(surface);
   document.addEventListener('visibilitychange',schedule);
   draw();sync();
   return {host,id,destroy(){
     disposed=true;
     schedule();
     observer.disconnect();
     document.removeEventListener('visibilitychange',schedule);
     window.removeEventListener('pointerup',release);
     window.removeEventListener('pointercancel',release);
     window.removeEventListener('blur',release);
   }};
 }
 return {attach};
})();
