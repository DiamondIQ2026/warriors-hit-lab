'use strict';
// Never calculates outcomes or mutates game state.
// Presentation only. Landing positions and --flight-x/--flight-y stay in the
// page stylesheet so existing px flight offsets are not overridden.
(() => {
 const positions={out:[50,48],single:[66,61],double:[76,40],triple:[23,38],homer:[50,12]};
 const leads={out:'.fielder-ss',single:'.fielder-2b',double:'.fielder-rf',triple:'.fielder-lf',homer:'.fielder-cf'};
 const crew={
  out:[['ss',1],['2b',.6],['p',.35]],
  single:[['2b',1],['1b',.7],['ss',.3]],
  double:[['rf',1],['cf',.5],['2b',.28]],
  triple:[['lf',1],['cf',.45],['3b',.3]],
  homer:[['cf',1],['lf',.4],['rf',.4]]
 };
 let current=null, active=null;
 const bound=new Set();
 function stop(){
  if(!active)return;
  const a=active;active=null;
  clearTimeout(a.timer);
  a.ball.removeEventListener('animationend',a.done);
  a.ball.removeEventListener('animationcancel',a.done);
  a.ball.classList.remove('flight-playing');
  a.field.classList.remove('animating');
  clearFielders(a.field);
 }
 function bind(id, fn){
  if(bound.has(id))return;
  const b=document.getElementById(id);
  if(!b||typeof b.addEventListener!=='function')return;
  bound.add(id);
  b.addEventListener('click', fn);
 }
 function controls(){
  bind('skipAutoFlight', ()=>{stop();controls();});
  bind('replayAutoFlight', ()=>{if(current)play(current.field,current.outcome);});
  for(const id of ['skipAutoFlight','replayAutoFlight']){
   const b=document.getElementById(id);
   if(b)b.disabled=id==='skipAutoFlight'?!active:!current;
  }
 }
 function clearFielders(field){
  if(!field||typeof field.querySelectorAll!=='function')return;
  for(const el of field.querySelectorAll('.field-fielder')){
   el.classList.remove('lead','react');
   if(el.style&&typeof el.style.removeProperty==='function'){
    el.style.removeProperty('--react-x');
    el.style.removeProperty('--react-y');
   }
  }
 }
 function aim(field, outcome){
  const group=crew[outcome];
  if(!group||typeof field.getBoundingClientRect!=='function')return;
  const fr=field.getBoundingClientRect();
  const [x,y]=positions[outcome];
  const tx=fr.left+fr.width*x/100, ty=fr.top+fr.height*y/100;
  group.forEach(([pos,scale], index)=>{
   const el=field.querySelector('.fielder-'+pos);
   if(!el||typeof el.getBoundingClientRect!=='function'||!el.style)return;
   const er=el.getBoundingClientRect();
   let dx=(tx-(er.left+er.width/2))*scale;
   let dy=(ty-(er.top+er.height/2))*scale;
   const mag=Math.hypot(dx,dy)||1;
   const max=index===0?20:12;
   if(mag>max){dx=dx/mag*max;dy=dy/mag*max;}
   el.style.setProperty('--react-x', dx.toFixed(1)+'px');
   el.style.setProperty('--react-y', dy.toFixed(1)+'px');
   el.classList.add('react');
   if(index===0)el.classList.add('lead');
  });
 }
 function play(field,outcome){
  stop();
  const ball=field?.querySelector('.outcome-ball');
  if(!ball||!positions[outcome]){controls();return;}
  current={field,outcome};
  field.dataset.outcome=outcome;
  const [x,y]=positions[outcome];
  ball.style.left=x+'%';ball.style.top=y+'%';
  ball.style.removeProperty('--flight-x');
  ball.style.removeProperty('--flight-y');
  ball.style.display='block';
  clearFielders(field);
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!reduced)aim(field,outcome);
  else{const lead=field.querySelector(leads[outcome]);if(lead)lead.classList.add('lead');}
  if(reduced){controls();return;}
  const done=e=>{if(e&&e.target!==ball)return;stop();controls();};
  active={field,ball,done,timer:setTimeout(done,900)};
  ball.addEventListener('animationend',done);
  ball.addEventListener('animationcancel',done);
  void ball.offsetWidth;
  field.classList.add('animating');ball.classList.add('flight-playing');controls();
 }
 window.HitLabAutoFlight={
  play,
  skip(){stop();controls();},
  replay(){if(current)play(current.field,current.outcome);},
  reset(){stop();if(current){const ball=current.field.querySelector('.outcome-ball');if(ball){ball.style.removeProperty('left');ball.style.removeProperty('top');ball.style.removeProperty('display');ball.style.removeProperty('--flight-x');ball.style.removeProperty('--flight-y');}clearFielders(current.field);}current=null;controls();}
 };
 controls();
})();
