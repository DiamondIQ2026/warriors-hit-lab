'use strict';
(()=>{
 const api=window.HitLabMultiplayer;
 const KEY='warriors-hit-lab-v7-multiplayer-prototype';
 // Difficulty is fixed per match, saved with V7 state, and defaults to Standard for older V7 saves.
 // Deterministic outcome overrides are permitted only on loopback QA hosts.
 const localQaHost=['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
 const $=id=>document.getElementById(id);
 let visualPlay=null;
 let match=null,zone=null,acknowledge=false,lastTurn=null,lastAnimatedAtBatCount=0;window.HitLabAutoFlight?.reset();
 const zones=window.HitLabZoneRules.ZONES;
 if(!localQaHost){$('outcome').value='auto';$('outcome').closest('.simulated-outcome-control').hidden=true;}
 function getNames(id){return $(id).value.trim().split(/\r?\n/).map(x=>x.trim());}
 function setDefaults(){
  $('homeLineup').value=Array.from({length:9},(_,i)=>'Titan '+(i+1)).join('\n');
  $('awayLineup').value=Array.from({length:9},(_,i)=>'Warrior '+(i+1)).join('\n');
 }

 function adoptAlphaProfile(side){
  const status=$('alphaSetupStatus');
  if(match){status.textContent='Existing match is active. Profile not applied.';return;}
  const shared=window.HitLabAlphaProfile;
  if(!shared){status.textContent='Shared profile unavailable. Setup unchanged.';return;}
  const saved=shared.read(localStorage);
  if(saved.status!=='ok'){status.textContent='No valid saved alpha profile available. Setup unchanged.';return;}
  const prefix=side==='away'?'away':'home';
  $(prefix+'Name').value=saved.profile.name;
  $(prefix+'Team').value=saved.profile.team;
  $(prefix+'Hand').value=saved.profile.hand==='Left'?'L':'R';
  status.textContent='Applied to '+side+' setup only. Lineup untouched; start a new match to use it.';
 }
 $('useAlphaHome').addEventListener('click',()=>adoptAlphaProfile('home'));
 $('useAlphaAway').addEventListener('click',()=>adoptAlphaProfile('away'));
 // A damaged V7-only save must never be silently discarded or overwritten.
 // Recovery controls appear only when a persisted match fails integrity checks.
 function offerRecovery(raw,reason){
  const panel=document.createElement('div');
  panel.id='saveRecovery';panel.setAttribute('role','alert');
  panel.style.cssText='margin:12px 0;padding:14px;border:2px solid #f4d080;border-radius:10px;background:#3c2530;color:#fff';
  const heading=document.createElement('strong');heading.textContent='Saved V7 match needs recovery';
  const detail=document.createElement('p');
  detail.textContent=reason+'. The original saved bytes are preserved. Export a copy before discarding this V7 match.';
  const exportButton=document.createElement('button');exportButton.type='button';
  exportButton.id='saveRecoveryExport';exportButton.textContent='EXPORT ORIGINAL V7 SAVE';
  exportButton.onclick=()=>{
   const blob=new Blob([raw],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='hit-lab-v7-recovery-original.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const discard=document.createElement('button');discard.type='button';
  discard.id='saveRecoveryDiscard';discard.textContent='DISCARD INVALID V7 MATCH';
  discard.onclick=()=>{
   if(!confirm('Discard only the invalid V7 multiplayer match? Export it first if you want a backup. Other saves will not be touched.'))return;
   // Keep recovery locked until the invalid V7 bytes are verifiably absent.
   // Some storage implementations can silently ignore removal without throwing.
   try{
    localStorage.removeItem(KEY);
    if(localStorage.getItem(KEY)!==null)throw Error('V7 recovery removal verification failed');
   }catch{
    detail.textContent='Could not verify removal of the invalid V7 save. The recovery panel remains locked; export the original and retry.';
    return;
   }
   panel.remove();$('start').disabled=false;
   $('setupError').textContent='Invalid V7 match discarded. You can start a new match.';
  };
  panel.append(heading,detail,exportButton,discard);
  $('setup').appendChild(panel);$('start').disabled=true;
 }
 function persist(candidate){
  const bytes=JSON.stringify(candidate);
  try{
   localStorage.setItem(KEY,bytes);
   if(localStorage.getItem(KEY)!==bytes)throw Error('V7 save verification failed');
   return true;
  }catch{
   $('event').textContent='V7 game could not be saved. Swing not counted; free storage and try again.';
   return false;
  }
 }
 function active(){return match.half==='top'?match.away:match.home}
 $('exportPracticeCsv').addEventListener('click',()=>{
  if(!match)return;
  try{
   const csv=api.practiceCsv(match);
   const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
   const url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download='warriors-hit-lab-v7-tee-practice.csv';
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{$('event').textContent='Could not export the current practice summary. Saved game unchanged.';}
 });
 $('teeGoal').addEventListener('change',()=>{
  if(match)renderTrainingInsights();
 });
 function renderTrainingInsights(){
  const summary=api.trainingSummary(match);
  $('trainingTotal').textContent=summary.totalSwings+' actual tee swings recorded';
  const goal=Number($('teeGoal').value),progress=document.createDocumentFragment();
  for(const player of [summary.away,summary.home]){
   const percent=Math.min(100,Math.round(player.swings/goal*100));
   const row=document.createElement('div');row.className='tee-goal-row';
   const label=document.createElement('strong');
   label.textContent=player.name+' · '+player.swings+' / '+goal+' real tee swings'+
    (player.swings>=goal?' · GOAL MET':'');
   const track=document.createElement('div');track.className='tee-goal-track';
   track.setAttribute('role','progressbar');
   track.setAttribute('aria-label',player.name+' real tee swing goal');
   track.setAttribute('aria-valuemin','0');
   track.setAttribute('aria-valuemax',String(goal));
   track.setAttribute('aria-valuenow',String(Math.min(player.swings,goal)));
   const fill=document.createElement('div');fill.className='tee-goal-fill';
   fill.style.width=percent+'%';track.appendChild(fill);row.append(label,track);
   progress.appendChild(row);
  }
  $('teeGoalProgress').replaceChildren(progress);
  const drills=api.nextZoneDrills(match),drillFragment=document.createDocumentFragment();
  for(const player of [drills.away,drills.home]){
   const card=document.createElement('div');card.className='guided-tee-drill';
   const heading=document.createElement('strong');
   heading.textContent=player.name+' · Zone '+player.number;
   const instruction=document.createElement('span');
   instruction.textContent=player.instruction;
   card.append(heading,instruction);drillFragment.appendChild(card);
  }
  $('guidedTeeDrills').replaceChildren(drillFragment);
  const coverage=api.practiceCoverage(match),coverageFragment=document.createDocumentFragment();
  for(const player of [coverage.away,coverage.home]){
   const row=document.createElement('div');row.className='practice-coverage-row';
   const heading=document.createElement('strong');
   heading.textContent=player.name+' · '+player.practicedZones+' / 9 zones practiced';
   const track=document.createElement('div');track.className='practice-coverage-track';
   track.setAttribute('role','progressbar');track.setAttribute('aria-label',player.name+' practiced net zones');
   track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','9');
   track.setAttribute('aria-valuenow',String(player.practicedZones));
   const fill=document.createElement('div');fill.className='practice-coverage-fill';
   fill.style.width=(player.practicedZones/9*100).toFixed(1)+'%';track.appendChild(fill);
   const next=document.createElement('p');next.textContent=player.nextStep;
   row.append(heading,track,next);coverageFragment.appendChild(row);
  }
  $('practiceCoverage').replaceChildren(coverageFragment);
  const milestones=api.practiceMilestones(match),milestoneFragment=document.createDocumentFragment();
  for(const player of [milestones.away,milestones.home]){
   const section=document.createElement('div');section.className='tee-milestone-player';
   const heading=document.createElement('strong');
   heading.textContent=player.name+' · '+player.total+' milestone'+(player.total===1?'':'s');
   const list=document.createElement('div');list.className='tee-milestone-list';
   if(!player.awards.length){
    const empty=document.createElement('span');empty.className='tee-milestone-empty';
    empty.textContent='First milestone: log one real tee swing.';list.appendChild(empty);
   }
   for(const award of player.awards){
    const chip=document.createElement('span');chip.className='tee-milestone-chip';
    chip.textContent='★ '+award.title;chip.title=award.description;list.appendChild(chip);
   }
   section.append(heading,list);milestoneFragment.appendChild(section);
  }
  $('teeMilestones').replaceChildren(milestoneFragment);
  const fragment=document.createDocumentFragment();
  for(const player of [summary.away,summary.home]){
   for(const zone of player.zones){
    const row=document.createElement('tr');
    for(const value of [player.name,zone.number,zone.swings,zone.hard,zone.medium,zone.soft]){
     const cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell);
    }
    fragment.appendChild(row);
   }
  }
  $('trainingZoneRows').replaceChildren(fragment);
  const maps=document.createDocumentFragment();
  const maximum=Math.max(1,...summary.home.zones.map(z=>z.swings),...summary.away.zones.map(z=>z.swings));
  for(const player of [summary.away,summary.home]){
   const panel=document.createElement('div');panel.className='training-heatmap';
   const heading=document.createElement('h4');
   heading.textContent=player.name+' · '+player.swings+' reps';
   const grid=document.createElement('div');grid.className='training-heatmap-grid';
   for(const zone of player.zones){
    const cell=document.createElement('div');cell.className='training-heatmap-cell';
    const alpha=.12+.68*(zone.swings/maximum);
    cell.style.backgroundColor='rgba(232,172,72,'+alpha.toFixed(3)+')';
    cell.setAttribute('aria-label','Zone '+zone.number+': '+zone.swings+' actual tee swings');
    const number=document.createElement('span');number.textContent='ZONE '+zone.number;
    const count=document.createElement('strong');count.textContent=String(zone.swings);
    cell.append(number,count);grid.appendChild(cell);
   }
   const legend=document.createElement('p');legend.className='training-heatmap-legend';
   legend.textContent='Darker = fewer recorded reps · Brighter = more';
   panel.append(heading,grid,legend);maps.appendChild(panel);
  }
  $('trainingHeatmaps').replaceChildren(maps);

 }
 function renderRecentPlays(){
  const plays=api.recentPlays(match,8),list=$('recentPlaysList');
  const fragment=document.createDocumentFragment();
  if(!plays.length){
   const empty=document.createElement('li');empty.textContent='No swings recorded yet.';
   fragment.appendChild(empty);
  }
  for(const play of plays){
   const item=document.createElement('li');
   const headline=document.createElement('strong');
   headline.textContent='#'+play.number+' · '+play.batter+' · '+play.team;
   const detail=document.createElement('small');
   detail.textContent=(play.half==='top'?'TOP ':'BOTTOM ')+play.inning+
    ' · Real net zone '+(zones.indexOf(play.zone)+1)+' of 9 · '+play.power+
    ' contact · Simulated '+play.outcome.toUpperCase()+
    (play.runs?' · '+play.runs+' run'+(play.runs===1?'':'s'):'');
   item.append(headline,detail);fragment.appendChild(item);
  }
  list.replaceChildren(fragment);
 }
 function renderBoxScore(){
  const box=api.boxScore(match),body=$('boxScoreRows');
  const fragment=document.createDocumentFragment();
  for(const team of [box.away,box.home]){
   const row=document.createElement('tr');
   const cell=(value,kind)=>{const td=document.createElement('td');td.textContent=String(value);if(kind)td.className=kind;row.appendChild(td);};
   cell(team.name);
   for(let inning=1;inning<=9;inning++)cell(inning<=match.innings||inning<=match.inning?(team.runsByInning[inning]??'–'):'–');
   cell(team.runs,'total');cell(team.hits,'total');cell(team.outs);
   fragment.appendChild(row);
  }
  body.replaceChildren(fragment);
  // Fast-glance stat strip uses the same validated history-derived box score.
  $('quickAwayName').textContent=box.away.name;
  $('quickHomeName').textContent=box.home.name;
  $('quickAwayLine').textContent=[box.away.runs,box.away.hits,box.away.outs].join(' · ');
  $('quickHomeLine').textContent=[box.home.runs,box.home.hits,box.home.outs].join(' · ');

  const lineup=document.createDocumentFragment();
  for(const team of [box.away,box.home]){
   const heading=document.createElement('tr'),head=document.createElement('th');
   head.scope='rowgroup';head.colSpan=9;head.textContent=team.name;
   heading.appendChild(head);lineup.appendChild(heading);
   for(const batter of team.batters){
    const row=document.createElement('tr');
    for(const value of [batter.name,batter.atBats,batter.hits,batter.average,batter.singles,batter.doubles,batter.triples,batter.homeRuns,batter.runsProduced]){
     const cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell);
    }
    lineup.appendChild(row);
   }
  }
  $('lineupStatsRows').replaceChildren(lineup);
 }
 function render(){
  $('setup').classList.toggle('hidden',!!match);
  $('game').classList.toggle('hidden',!match);
  if(!match)return;
  $('awayScore').querySelector('.score-team').textContent=match.away.team;
  $('awayScore').querySelector('.score-points').textContent=match.score[match.away.id];
  $('homeScore').querySelector('.score-team').textContent=match.home.team;
  $('homeScore').querySelector('.score-points').textContent=match.score[match.home.id];
  const recap=api.postgameRecap(match);
  $('postgameRecap').classList.toggle('hidden',!recap);
  // A completed Family Rivalry game can be replayed without touching other saves.
  let rematch=$('rematch');
  if(!rematch){
   rematch=document.createElement('button');
   rematch.id='rematch';rematch.type='button';rematch.className='primary';
   rematch.textContent='PLAY REMATCH · SAME TEAMS';
   rematch.addEventListener('click',()=>{
    if(!match||match.status!=='final')return;
    if(!confirm('Start a new Family Rivalry game with the same teams, lineups, innings and difficulty? Export the final game first if you want to keep it.'))return;
    try{
     const next=api.newMatch(match.home,match.away,match.innings,match.difficulty||'standard');
     if(!persist(next))return; // Never discard final game in memory on a failed write.
     match=next;zone=null;acknowledge=false;lastTurn=null;lastAnimatedAtBatCount=0;window.HitLabAutoFlight?.reset();
     $('event').textContent='New rematch saved. Pass the phone to the away player.';
     for(const button of zoneRoot.children){button.classList.remove('active');button.setAttribute('aria-pressed','false');}
     render();window.scrollTo(0,0);
    }catch(e){$('event').textContent='Rematch unavailable: '+e.message;}
   });
   $('postgameRecap').appendChild(rematch);
  }
  rematch.hidden=!recap;

  if(recap){
   $('recapWinner').textContent=recap.winner+' WIN!';
   $('recapScore').textContent='FINAL · '+recap.winner+' '+recap.winnerRuns+' — '+recap.loser+' '+recap.loserRuns+' · '+recap.innings+' inning'+(recap.innings===1?'':'s');
   $('recapStandout').textContent='Standout hitter: '+recap.standout.name+' ('+recap.standout.team+') · '+recap.standout.hits+' hits · '+recap.standout.homeRuns+' HR · '+recap.standout.runsProduced+' runs produced';
  }
  $('inning').textContent=match.status==='final'?'FINAL':(match.half==='top'?'TOP ':'BOTTOM ')+match.inning+' • '+match.outs+' OUTS';
  $('bases').textContent='Bases occupied: '+(match.bases.map((v,i)=>v?i+1:null).filter(Boolean).join(', ')||'none');
  const diamond=$('game').querySelector('.score-diamond');
  if(diamond){
   for(const marker of diamond.querySelectorAll('[data-base]'))marker.classList.toggle('occupied',!!match.bases[Number(marker.dataset.base)-1]);
   diamond.setAttribute('aria-label', 'Bases occupied: '+(match.bases.map((v,i)=>v?i+1:null).filter(Boolean).join(', ')||'none'));
  }
  const latest=match.atBats[match.atBats.length-1];
  if(latest&&!$('event').textContent.trim()){
   const netIndex=zones.indexOf(latest.zone);
   $('event').textContent='Real tee swing recorded · '+(netIndex>=0?'Net zone '+(netIndex+1)+' of 9':'Saved net impact')+' · '+latest.power+' contact. Simulated game result: '+latest.outcome+'.';
  }
  const field=$('game').querySelector('.simulated-field');
  if(field){
   field.dataset.outcome=latest?.outcome||'';
   if(latest&&match.atBats.length>lastAnimatedAtBatCount){
    const marker=field.querySelector('.outcome-ball');
    if(window.HitLabAutoFlight){window.HitLabAutoFlight.play(field,latest.outcome,visualPlay);}else if(marker){marker.classList.remove('flight-playing');void marker.offsetWidth;marker.classList.add('flight-playing');}
    lastAnimatedAtBatCount=match.atBats.length;
   }
  }
  if($('fieldOutcome'))$('fieldOutcome').textContent=latest?('Last simulated result: '+latest.outcome.toUpperCase()+' · '+latest.runs+' run'+(latest.runs===1?'':'s')):'Awaiting simulated result';
  renderBoxScore();
  renderRecentPlays();
  renderTrainingInsights();
  $('counts').textContent='Real recorded swings: '+match.away.name+' '+match.realSwings[match.away.id]+' | '+match.home.name+' '+match.realSwings[match.home.id];
  const p=active(),i=match.battingOrder[p.id];
  $('batter').textContent='At bat: '+p.lineup[i]+' (#'+(i+1)+')';
  $('practiceBatterHand').textContent=(p.hand==='L'?'LEFT-HANDED':p.hand==='R'?'RIGHT-HANDED':'HANDEDNESS UNSET')+' · '+p.name;
  $('practiceRealSwingCount').textContent='Recorded swings: '+match.realSwings[p.id];
  const now=api.currentTurn(match);
  const token=now.playerId+'-'+now.inning+'-'+now.half;
  if(lastTurn!==token){acknowledge=false;lastTurn=token;$('viewFlight').classList.add('hidden');delete $('viewFlight').dataset.url;if($('flightDialog').open)$('flightDialog').close();$('flightFrame').removeAttribute('src');}
  $('swingPanel').classList.toggle('hidden',match.status==='final'||!acknowledge);
  $('turn').textContent=match.status==='final'?('GAME OVER • WINNER: '+(match.winner===match.home.id?match.home.team:match.away.team)):(acknowledge?('BATTING: '+p.team):('PASS PHONE TO '+p.name.toUpperCase()+' • '+p.team+' — TAP TO CONTINUE'));
  $('turn').disabled=match.status==='final';
  $('record').disabled=!zone||!acknowledge||match.status==='final';
  $('seeLastSwing').classList.toggle('hidden',!latest);
  const impactReview=$('practiceImpactReview');
  impactReview.dataset.ready=String(!!zone&&acknowledge&&match.status==='active');
  impactReview.textContent=zone?('Selected net zone '+(zones.indexOf(zone)+1)+' of 9 · '+$('power').value+' contact · '+(localQaHost&&$('outcome').value!=='auto'?'test-only result override':'game outcome simulated from zone, contact and handedness')):'Select a net-impact zone to record your next real tee swing.';
 }
 $('skipAutoFlight').addEventListener('click',()=>window.HitLabAutoFlight?.skip());
 $('replayAutoFlight').addEventListener('click',()=>window.HitLabAutoFlight?.replay());
 $('turn').addEventListener('click',()=>{if(match&&match.status==='active'){acknowledge=true;render();}});
 $('start').onclick=()=>{
  try{
   const home=api.createProfile({id:'dad',name:$('homeName').value,team:$('homeTeam').value,hand:$('homeHand').value,lineup:getNames('homeLineup')});
   const away=api.createProfile({id:'maddon',name:$('awayName').value,team:$('awayTeam').value,hand:$('awayHand').value,lineup:getNames('awayLineup')});
   const candidate=api.newMatch(home,away,Number($('innings').value),$('difficulty').value);
   if(!persist(candidate)){$('setupError').textContent='Game not started: V7 save unavailable.';return;}
   match=candidate;lastAnimatedAtBatCount=0;window.HitLabAutoFlight?.reset();zone=null;lastTurn=null;acknowledge=false;$('event').textContent='';
   $('setupError').textContent='';render();
  }catch(e){$('setupError').textContent=e.message;}
 };
 const zoneRoot=$('zones');
 for(const [zoneIndex,z] of zones.entries()){
  const b=document.createElement('button');b.textContent=String(zoneIndex+1);b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Net impact zone '+(zoneIndex+1)+' of 9 ('+z+')');b.onclick=()=>{zone=z;for(const el of zoneRoot.children){el.classList.toggle('active',el===b);el.setAttribute('aria-pressed',String(el===b));}render();};b.addEventListener('keydown',e=>{const keys={ArrowRight:1,ArrowLeft:-1,ArrowDown:3,ArrowUp:-3};if(!(e.key in keys))return;e.preventDefault();const next=(zones.indexOf(z)+keys[e.key]+9)%9;zoneRoot.children[next].focus();});zoneRoot.appendChild(b);
 }
 function syncContactOptions(){for(const b of document.querySelectorAll('.contact-quality-options button'))b.setAttribute('aria-pressed',String(b.dataset.contact===$('power').value));}
 for(const b of document.querySelectorAll('.contact-quality-options button'))b.addEventListener('click',()=>{$('power').value=b.dataset.contact;syncContactOptions();if(match)render();});
 $('power').addEventListener('change',()=>{syncContactOptions();if(match)render();});
 syncContactOptions();
 $('outcome').addEventListener('change',()=>{if(match)render();});
 $('seeLastSwing').addEventListener('click',()=>{$('event').scrollIntoView({behavior:'instant',block:'center'});});
 $('record').onclick=()=>{
  if(!match||match.status==='final'||!acknowledge||!zone)return;
  try{
   const old=api.currentTurn(match);
   const simulated=localQaHost&&$('outcome').value!=='auto'
    ?$('outcome').value // Explicit local QA scenario override only.
    :api.resolveSimulatedOutcome(match,{zone,power:$('power').value});
   const executed=window.HitLabExecution.execute('rivalry',match,current=>
     api.recordSwing(current,{zone,power:$('power').value,outcome:simulated}));
   if(executed.observation)window.__hitLabLastTransition=executed.observation;
   if(executed.warning){window.__hitLabTransitionWarning=executed.warning;console.warn('V7 transition observation:',executed.warning);}
   const updatedMatch=executed.next;
   if(!persist(updatedMatch))return;
   visualPlay={before:[...match.bases],after:[...updatedMatch.bases],runs:updatedMatch.atBats[updatedMatch.atBats.length-1].runs};
   match=updatedMatch;
   $('event').textContent='Real tee swing recorded · Net zone '+(zones.indexOf(zone)+1)+' of 9 · '+$('power').value+' contact. Simulated game result: '+simulated+'.';
   $('viewFlight').dataset.url='./preview.html?'+new URLSearchParams({zone,contact:$('power').value,outcome:simulated,hand:(old.playerId===match.home.id?match.home:match.away).hand}).toString();
   $('viewFlight').classList.remove('hidden');
   const handoffRequired=old.playerId!==api.currentTurn(match).playerId||old.half!==match.half;
   if(handoffRequired)acknowledge=false;
   zone=null;for(const el of zoneRoot.children){el.classList.remove('active');el.setAttribute('aria-pressed','false');}
   render();
   // After a third out or a final result, show the live scoreboard and handoff
   // instead of leaving the next player stranded below the fold.
   if(handoffRequired||match.status==='final')window.scrollTo(0,0);
  }catch(e){$('event').textContent=e.message;}
 };
 $('viewFlight').onclick=()=>{
  const url=$('viewFlight').dataset.url;
  if(!url)return;
  $('flightFrame').src=url;
  $('flightDialog').showModal();
 };
 function closeFlight(){
  $('flightDialog').close();
  $('flightFrame').removeAttribute('src');
 }
 $('closeFlight').onclick=closeFlight;
 $('flightDialog').addEventListener('close',()=>{$('flightFrame').removeAttribute('src')});
  $('backup').onclick=()=>{
  const blob=new Blob([JSON.stringify(match,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='hit-lab-v7-multiplayer-prototype.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $('reset').onclick=()=>{
  if(!confirm('Reset this V7 multiplayer prototype? Existing solo careers are untouched.'))return;
  // Never discard the in-memory game until its V7-only save has actually cleared.
  // A failed removal must leave the full game playable and recoverable.
  try{
   localStorage.removeItem(KEY);
   if(localStorage.getItem(KEY)!==null)throw Error('V7 reset verification failed');
  }catch{
   $('event').textContent='V7 match could not be reset. Saved game preserved; free storage or retry.';
   return;
  }
  match=null;zone=null;lastTurn=null;acknowledge=false;lastAnimatedAtBatCount=0;window.HitLabAutoFlight?.reset();
  $('event').textContent='';render();
 };
 setDefaults();
 try{
  const raw=localStorage.getItem(KEY);
  if(raw!==null){
   let parsed,validation;
   try{
    parsed=JSON.parse(raw);
    validation=api.validateMatch(parsed);
    // The UI's fixed setup identities are required by its pass-phone controls.
    if(validation.ok&&(parsed.home.id!=='dad'||parsed.away.id!=='maddon'))
     validation={ok:false,reason:'Unexpected V7 player identities'};
   }catch{validation={ok:false,reason:'Unreadable V7 save JSON'};}
   if(validation.ok){match=parsed;lastAnimatedAtBatCount=parsed.atBats.length;}
   else offerRecovery(raw,validation.reason);
  }
 }catch{$('setupError').textContent='Could not access V7 local storage. Existing saves were not changed.';}
 // Reloaded WebKit may restore the scroll position of the previous batter's
 // net-zone controls. Resume should expose the pass-phone gate, not a stale tap.
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 render();
 window.addEventListener('pageshow',()=>{
  if(match&&match.status==='active'&&!acknowledge)
   requestAnimationFrame(()=>window.scrollTo(0,0));
 });
})();
