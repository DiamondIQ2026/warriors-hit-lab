'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '../v7/animation/auto-flight.js'), 'utf8');
assert(src.includes('Never calculates outcomes'), 'Module must document no outcome calculation');
assert(!src.includes('recordSwing'), 'Module must not call recordSwing');
assert(!src.includes('localStorage'), 'Module must not touch storage');
assert(src.includes('prefers-reduced-motion'), 'Reduced-motion support required');
console.log('G001 isolation checks passed');

const vm=require('vm');
const classes=()=>{const s=new Set();return {add:x=>s.add(x),remove:x=>s.delete(x),contains:x=>s.has(x)};};
const listeners=new Set();
const ball={classList:classes(),style:{setProperty(){},removeProperty(){}},addEventListener:(n,f)=>listeners.add(f),removeEventListener:(n,f)=>listeners.delete(f)};
const field={dataset:{},classList:classes(),querySelector:s=>s==='.outcome-ball'?ball:null,querySelectorAll:()=>[]};
const buttons={skipAutoFlight:{},replayAutoFlight:{}};
let reduced=false;
const window={matchMedia:()=>({matches:reduced})};
vm.runInNewContext(src,{window,document:{getElementById:id=>buttons[id]},setTimeout:()=>1,clearTimeout:()=>{}});
const api=window.HitLabAutoFlight;
for(const outcome of ['single','double','triple','homer','out']){
 api.play(field,outcome);assert.equal(field.dataset.outcome,outcome);assert(ball.classList.contains('flight-playing'));assert.equal(listeners.size,1);
 api.skip();assert.equal(listeners.size,0);assert(!ball.classList.contains('flight-playing'));assert(!buttons.replayAutoFlight.disabled);
 api.replay();assert(ball.classList.contains('flight-playing'));
 for(const fn of [...listeners])fn({target:ball});
 assert.equal(listeners.size,0);assert(!buttons.replayAutoFlight.disabled);
}
api.play(field,'single');api.play(field,'double');assert.equal(listeners.size,1);
reduced=true;api.play(field,'homer');assert.equal(listeners.size,0);assert(!ball.classList.contains('flight-playing'));
api.reset();assert(buttons.replayAutoFlight.disabled);
console.log('G001 controller lifecycle checks passed');
