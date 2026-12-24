// 离线走 v381 待应对档的导入、绘卷、宫务三个真实入口。无需模型接口。
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {execFileSync} from 'node:child_process';
import {resolve,sep} from 'node:path';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=resolve('.'),host='https://dev.hongqiangyin-preview.pages.dev';
const buffer=execFileSync('unzip',['-p','tools/HQY-v381-ch04.zip','*待应对.json']);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try{
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:720},hasTouch:true});
 page.setDefaultTimeout(4500);
 const calls=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.route('**/*',route=>{
   const u=new URL(route.request().url()),file=resolve(base,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
   if(route.request().method()==='POST')calls.push(u.pathname);
   return u.origin===host&&file.startsWith(base+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
 });
 await page.goto(host);
 await page.locator("button:text-is('设置'):visible").first().tap();
 await page.locator('#importFile').setInputFiles({name:'pending.json',mimeType:'application/json',buffer});
 const tap=async s=>{await page.locator(s).first().tap();await page.waitForTimeout(400)};
 const clear=async()=>{
   for(let i=0;i<6;i++){
     const q='.guide-close:visible,#palaceNewsModal.on #palaceNewsClose,#questModal.on button,#promoteModal.on .rm-ops button';
     if(!await page.locator(q).count())break;
     await tap(q);
   }
 };
 await page.waitForFunction(()=>state?.mainLine?.stage===4&&phase==='FOCUS_SELECT');
 await page.waitForTimeout(1000);await clear();
 const snapshot=()=>page.evaluate(()=>JSON.stringify([state.mainLine.stage,state.schemes,state.energy]));
 const before=await snapshot();
 await tap('#hsScroll');await clear();await tap('[data-chapter="4"]');await clear();
 assert.match(await page.innerText('#chatBody'),/尚待裁决/);
 assert.doesNotMatch(await page.innerText('#chatBody'),/董贵妃/);
 assert.equal(await page.locator('#chatInput').count(),0);
 await tap('#goChapterCase');await clear();
 assert.match(await page.innerText('#sheet'),/待应对/);
 assert.equal(await snapshot(),before);
 assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
 console.log('360×720：导入 → 绘卷 → 待应对 → 宫务，未请求模型，原案、精力和进度一致');
}finally{await browser.close()}
