'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');

test('Skip and Replay buttons stop and restart the same flight without changing the save',async()=>{
 const widths=[[375,667],[390,844],[430,932],[1280,800]];
 for(const [engine,browserType] of [['Chromium',chromium],['WebKit',webkit]]){
  const browser=await browserType.launch();
  try{
   for(const [width,height] of widths){
    const mobile=width<700;
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
    const press=locator=>mobile?locator.tap():locator.click();
    await page.goto('http://127.0.0.1:8765/v7/multiplayer.html');
    await press(page.locator('#start'));
    await press(page.locator('#turn'));
    await press(page.locator('#zones button').nth(4));
    await page.locator('#outcome').selectOption('double');
    await press(page.locator('#record'));
    const ball=page.locator('.simulated-field .outcome-ball');
    const flight=await ball.evaluate(el=>({
     name:getComputedStyle(el).animationName,
     duration:getComputedStyle(el).animationDuration,
     offset:getComputedStyle(el).getPropertyValue('--flight-x').trim(),
     playing:el.classList.contains('flight-playing')
    }));
    assert.equal(flight.name,'hitlab-field-flight',engine+' '+width);
    assert.equal(flight.duration,'0.68s');
    assert.equal(flight.offset,'-54px');
    assert.equal(flight.playing,true);
    const saved=await page.evaluate(()=>localStorage.getItem('warriors-hit-lab-v7-multiplayer-prototype'));
    assert.equal(await page.locator('#skipAutoFlight').isEnabled(),true);
    await page.locator('#skipAutoFlight').click();
    assert.equal(await ball.evaluate(el=>el.classList.contains('flight-playing')),false);
    assert.equal(await ball.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await page.locator('#replayAutoFlight').isEnabled(),true);
    await page.locator('#replayAutoFlight').click();
    assert.equal(await ball.evaluate(el=>el.classList.contains('flight-playing')),true);
    assert.equal(await ball.evaluate(el=>getComputedStyle(el).animationName),'hitlab-field-flight');
    assert.equal(await page.evaluate(()=>localStorage.getItem('warriors-hit-lab-v7-multiplayer-prototype')),saved);
    assert.equal(await page.evaluate(()=>localStorage.getItem('hitlab-v7-visual-prototype-only')),null);
    const lead=await page.locator('.field-fielder.lead').getAttribute('class');
    assert.match(lead,/fielder-rf/);
    await page.close();
   }
  }finally{await browser.close();}
 }
});
