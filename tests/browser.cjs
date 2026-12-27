'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url'),path=require('node:path'),{chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[],requests=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1100},acceptDownloads:true});
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await page.goto(url);await page.locator('#worstBefore').waitFor();
 async function value(id,expected){assert.equal(await page.locator('#'+id).textContent(),expected,id);}
 await value('worstBefore','1,002');await value('worstAfter','449');await value('spill','3,051');assert.equal(await page.locator('#matrix button').count(),169);
 await page.screenshot({path:'/tmp/ink-register-desktop.png',fullPage:true});
 await page.locator('#aligned').click();await value('beforeCount','0');await value('afterCount','0');
 await page.locator('#offsetX').fill('6');await page.locator('#offsetX').press('Tab');await page.locator('#offsetY').fill('-6');await page.locator('#offsetY').press('Tab');
 await value('beforeCount','1,002');await value('afterCount','449');
 await page.locator('#mapAfter').click();assert.equal(await page.locator('#mapAfter').getAttribute('aria-pressed'),'true');
 const sel=page.locator('#matrix button[aria-pressed=true]');await sel.focus();await sel.press('ArrowLeft');assert.equal(await page.locator('#offsetX').inputValue(),'5');
 await page.locator('#worst').click();assert.equal(await page.locator('#offsetX').inputValue(),'6');
 const json=page.waitForEvent('download');await page.locator('#exportJSON').click();const j=await json;const data=JSON.parse(await fs.readFile(await j.path(),'utf8'));assert.equal(data.worstBefore.before,1002);assert.equal(data.selected.after,449);assert.equal(data.offsets.length,169);assert.equal(data.core,undefined);
 const png=page.waitForEvent('download');await page.locator('#exportPNG').click();const p=await png;const bytes=await fs.readFile(await p.path());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(bytes.readUInt32BE(16)>=700);assert.ok(bytes.readUInt32BE(20)>200);
 await page.locator('#trap').fill('6');await page.locator('#run').click();await value('worstAfter','0');await page.locator('#worstSpread').click();await value('afterCount','0');
 async function plate(w,h,x0,x1){const data=await page.evaluate(({w,h,x0,x1})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.fillStyle='black';ctx.fillRect(x0,2,x1-x0,h-4);return c.toDataURL('image/png').split(',')[1]},{w,h,x0,x1});return Buffer.from(data,'base64');}
 const a=await plate(20,14,2,10),b=await plate(20,14,10,18),bad=await plate(21,14,10,18);
 await page.locator('#fileA').setInputFiles({name:'a.png',mimeType:'image/png',buffer:a});await page.locator('#fileB').setInputFiles({name:'different.png',mimeType:'image/png',buffer:bad});await page.locator('#load').click();await page.waitForFunction(()=>document.querySelector('#fileStatus').textContent.includes('must match'));await value('worstAfter','0');
 await page.locator('#fileB').setInputFiles({name:'b.png',mimeType:'image/png',buffer:b});await page.locator('#load').click();await page.waitForFunction(()=>document.querySelector('#fileStatus').textContent.includes('20 × 14 original'));
 await page.locator('#radius').fill('2');await page.locator('#trap').fill('2');await page.locator('#run').click();await value('worstBefore','12');await value('worstAfter','0');assert.equal(await page.locator('#before').getAttribute('width'),'20');
 await page.locator('#sample').click();await page.locator('#radius').fill('12');await page.locator('#trap').fill('12');await page.locator('#run').click();assert.equal(await page.locator('#matrix button').count(),625);await value('worstAfter','0');
 const mobile=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 mobile.on('pageerror',e=>errors.push(String(e)));mobile.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});await mobile.goto(url);
 assert.equal(await mobile.locator('#worstBefore').textContent(),'1,002');
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.locator('#aligned').click();assert.equal(await mobile.locator('#beforeCount').textContent(),'0');await mobile.locator('#worst').click();
 await mobile.screenshot({path:'/tmp/ink-register-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('PASS: offline desktop and 375px mobile; sample, controls, keyboard, 625 shifts, import/mismatch, JSON/PNG exports, no external HTTP or page errors');
}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
