import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';import {serve} from '../server.mjs';
const {server,url}=await serve(0);let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByRole('button',{name:'01 Stale search',exact:true}).waitFor();await mkdir('test-output',{recursive:true});
 for(const [name,id] of [['01 Stale search','search'],['02 Double submit','checkout'],['03 Stale optimistic state','optimistic'],['04 Lost acknowledgement','upload']]){
  await page.getByRole('button',{name,exact:true}).click();
  const e=await page.evaluate(()=>{const x=window.raceLab.getState();return window.raceLab.replay(x.a,x.b,10000)});
  assert.equal(e.brokenPass,false);assert.equal(e.fixedPass,true);assert.equal(await page.locator('#bad-flag').innerText(),'FAILED');assert.equal(await page.locator('#good-flag').innerText(),'PASS');
  await page.screenshot({path:'test-output/'+id+'.png',fullPage:true});
  const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export test'}).click();const download=await dl;assert.equal(download.suggestedFilename(),'racelab-'+id+'.spec.mjs');await download.saveAs('test-output/'+download.suggestedFilename());
 }
 await page.getByRole('button',{name:'01 Stale search',exact:true}).click();await page.getByRole('button',{name:'Reverse arrival order'}).click();await page.evaluate(()=>{let x=window.raceLab.getState();window.raceLab.replay(x.a,x.b,10000)});
 assert.equal(await page.locator('#bad-flag').innerText(),'PASS');await page.getByRole('button',{name:'Reset delays'}).click();await page.getByRole('button',{name:'Next event'}).click();assert.equal(await page.locator('#timeLabel').innerText(),'0 ms');
 await page.getByRole('button',{name:'Play experiment'}).click();await page.waitForFunction(()=>window.raceLab.getState().done,{},{timeout:8000});assert.equal(await page.locator('#bad-flag').innerText(),'FAILED');
 await page.context().grantPermissions(['clipboard-read','clipboard-write']);
 await page.goto(url+'?case=checkout');assert.equal(await page.locator('#title').innerText(),'Two clicks, two orders');
 await page.locator('#delayA').fill('1730');await page.locator('#delayB').fill('460');await page.getByRole('button',{name:'Next event'}).click();await page.getByRole('button',{name:'Next event'}).click();
 await page.getByRole('button',{name:'Copy replay link'}).click();const shared=await page.locator('#shareUrl').inputValue();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),shared);const before=await page.evaluate(()=>window.raceLab.getState());assert.equal(new URL(shared).searchParams.get('t'),'180');assert.equal(before.a,1730);assert.equal(before.b,460);
 const mobile=await browser.newPage({viewport:{width:390,height:844}});mobile.on('pageerror',e=>errors.push(e.message));await mobile.goto(shared);assert.deepEqual(await mobile.evaluate(()=>window.raceLab.getState()),before);await mobile.waitForTimeout(300);assert.deepEqual(await mobile.evaluate(()=>window.raceLab.getState()),before);assert.equal(await mobile.getByRole('button',{name:'Play experiment'}).isVisible(),true);
 await mobile.getByRole('button',{name:'Copy replay link'}).click();assert.equal(await mobile.locator('#shareUrl').inputValue(),shared);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 for (const query of ['?case=checkout&a=wat&b=400&t=0','?case=checkout&a=99999&b=400&t=0','?case=checkout&a=100&b=400&t=100000','?case=checkout&a=100&b=400','?case=bogus&a=500&b=600&t=0']) {
  await mobile.goto(url+query);const state=await mobile.evaluate(()=>window.raceLab.getState());assert.equal(state.t,-1);assert.equal(state.a,state.id==='checkout'?950:1200);assert.equal(state.b,state.id==='checkout'?280:350);
 }
 await mobile.goto(url+'?case=upload&a=1200&b=350&t=600');assert.equal(await mobile.evaluate(()=>window.raceLab.getState().t),600);assert.equal(await mobile.locator('#delayA').isDisabled(),true);await mobile.close();
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-output/mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 assert.deepEqual(errors,[]);console.log('Browser tests: four scenarios, download, delay controls, stepping, replay link round-trip, malformed links, paused shared state, mobile overflow, no page errors.');
}finally{if(browser)await browser.close();server.close();}
