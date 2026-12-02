'use strict';
// Never calculates outcomes or mutates game state.
(() => {
 const positions={out:[50,48],single:[66,61],double:[76,40],triple:[23,38],homer:[50,12]};
 let current=null, active=null;
 function stop(){
  if(!active)return;
  const a=active;active=null;
  clearTimeout(a.timer);
  a.ball.removeEventListener('animationend',a.done);
  a.ball.classList.remove('flight-playing');
  a.field.classList.remove('animating');
 }
 function controls(){
  for(const id of ['skipAutoFlight','replayAutoFlight']){
   const b=document.getElementById(id);
   if(b)b.disabled=id==='skipAutoFlight'?!active:!current;
  }
 }
 function clearVisual(field){
  for(const node of field.querySelectorAll('.visual-runner,.visual-celebration'))node.remove();
 }
 function runners(field,outcome,snapshot,motion){
  clearVisual(field);
  if(!snapshot||!document.createElement)return;
  const points=[[50,84],[65,55],[50,40],[35,55],[50,84]];
  const steps={single:1,double:2,triple:3,homer:4,out:0}[outcome];
  const origins=snapshot.before.map((occupied,i)=>occupied?i+1:null).filter(i=>i!==null);
  if(steps)origins.push(0);
  let credited=snapshot.runs;
  // Render only presentation paths; the committed engine snapshot owns scoring.
  for(const start of origins.sort((a,b)=>b-a)){
   const end=Math.min(4,start+steps);
   if(end===4){if(credited<=0)continue;credited--;}
   if(end<4&&!snapshot.after[end-1])continue;
   const el=document.createElement('span');el.className='visual-runner';
   const [x,y]=points[end];el.style.left=x+'%';el.style.top=y+'%';
   field.appendChild(el);
   if(motion&&steps&&el.animate){
    el.animate(points.slice(start,end+1).map(([px,py])=>({left:px+'%',top:py+'%'})),{duration:Math.min(650,220*(end-start)),easing:'linear'});
   }
   if(end===4){el.classList.add('visual-scored');el.style.setProperty('--score-lane',String(credited));}
  }
  if(snapshot.runs||outcome==='homer'){
   const banner=document.createElement('span');banner.className='visual-celebration';
   banner.textContent=(outcome==='homer'?'HOME RUN':'')+(snapshot.runs?' '+snapshot.runs+' RUN'+(snapshot.runs===1?'':'S'):'');
   field.appendChild(banner);
  }
 }
 function play(field,outcome,snapshot){
  stop();
  const ball=field?.querySelector('.outcome-ball');
  if(!ball||!positions[outcome]){controls();return;}
  current={field,outcome,snapshot};
  field.dataset.outcome=outcome;
  const [x,y]=positions[outcome];
  ball.style.left=x+'%';ball.style.top=y+'%';
  // Keep established outcome-specific CSS pixel offsets.
  ball.style.display='block';
  for(const el of field.querySelectorAll('.field-fielder'))el.classList.remove('lead');
  const lead=field.querySelector({out:'.fielder-ss',single:'.fielder-2b',double:'.fielder-rf',triple:'.fielder-lf',homer:'.fielder-cf'}[outcome]);
  if(lead)lead.classList.add('lead');
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  runners(field,outcome,snapshot,!reduced);
  if(reduced){controls();return;}
  const done=e=>{if(active?.done!==done||(e&&e.target!==ball))return;stop();controls();};
  active={field,ball,done,timer:setTimeout(done,1600)};
  ball.addEventListener('animationend',done);
  void ball.offsetWidth;
  field.classList.add('animating');ball.classList.add('flight-playing');controls();
 }
 window.HitLabAutoFlight={
  play,
  skip(){stop();if(current)runners(current.field,current.outcome,current.snapshot,false);controls();},
  replay(){if(current)play(current.field,current.outcome,current.snapshot);},
  reset(){stop();if(current){clearVisual(current.field);const ball=current.field.querySelector('.outcome-ball');if(ball){ball.style.removeProperty('left');ball.style.removeProperty('top');ball.style.removeProperty('display');ball.style.removeProperty('--flight-x');ball.style.removeProperty('--flight-y');}}current=null;controls();}
 };
})();
