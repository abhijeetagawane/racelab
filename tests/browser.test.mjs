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
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-output/mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 assert.deepEqual(errors,[]);console.log('Browser tests: four scenarios, download, delay controls, stepping, mobile overflow, no page errors.');
}finally{if(browser)await browser.close();server.close();}
