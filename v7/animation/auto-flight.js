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
 function play(field,outcome){
  stop();
  const ball=field?.querySelector('.outcome-ball');
  if(!ball||!positions[outcome]){controls();return;}
  current={field,outcome};
  field.dataset.outcome=outcome;
  const [x,y]=positions[outcome];
  ball.style.left=x+'%';ball.style.top=y+'%';
  ball.style.setProperty('--flight-x',(50-x)+'cqw');
  ball.style.setProperty('--flight-y',(94-y)+'cqh');
  ball.style.display='block';
  for(const el of field.querySelectorAll('.field-fielder'))el.classList.remove('lead');
  const lead=field.querySelector({out:'.fielder-ss',single:'.fielder-2b',double:'.fielder-rf',triple:'.fielder-lf',homer:'.fielder-cf'}[outcome]);
  if(lead)lead.classList.add('lead');
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){controls();return;}
  const done=e=>{if(e&&e.target!==ball)return;stop();controls();};
  active={field,ball,done,timer:setTimeout(done,1600)};
  ball.addEventListener('animationend',done);
  void ball.offsetWidth;
  field.classList.add('animating');ball.classList.add('flight-playing');controls();
 }
 window.HitLabAutoFlight={
  play,
  skip(){stop();controls();},
  replay(){if(current)play(current.field,current.outcome);},
  reset(){stop();if(current){const ball=current.field.querySelector('.outcome-ball');if(ball){ball.style.removeProperty('left');ball.style.removeProperty('top');ball.style.removeProperty('display');ball.style.removeProperty('--flight-x');ball.style.removeProperty('--flight-y');}}current=null;controls();}
 };
})();
