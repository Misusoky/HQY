// 离线走 v381 待应对档的导入、绘卷、暗流账、宫务四个真实入口。无需模型接口。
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
 await page.goto(host,{waitUntil:'domcontentloaded'});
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
 const snapshot=()=>page.evaluate(()=>JSON.stringify([state.mainLine,state.turn,state.schemes,state.energy,state.protagonist.silver,state.inventory]));
 const before=await snapshot();
 assert.equal(await page.evaluate(()=>!!pendingResponse()),true);
 // 旧章节入口已退场。绘卷不可再唤出对话或泄露幕后人，未裁决的原案须在两个现役入口可查。
 await tap('#hsScroll');await clear();
 assert.equal(await page.locator('#fanScrollDialog [data-chapter]').count(),0);
 assert.doesNotMatch(await page.innerText('#fanScrollBody'),/第四章|董贵妃|私换当值/);
 assert.equal(await page.locator('#chatInput').count(),0);
 await tap('#fanScrollDialog .sheet-close');
 await tap('#hsIntrigue');await clear();
 await tap('#sheetBody .sheet-snav button:text-is("暗流账")');await clear();
 assert.match(await page.innerText('#sheetBody'),/本旬待应对[\s\S]*幕后人 · 未明/);
 assert.doesNotMatch(await page.innerText('#sheetBody'),/董贵妃/);
 assert.equal(await snapshot(),before);
 await tap('#sheet .sheet-close');
 await tap('button.tab[data-tab="宫务"]:visible');await clear();
 assert.equal(await page.locator('#sheetBody .layout-case:has-text("待应对")').count(),1);
 assert.doesNotMatch(await page.innerText('#sheetBody'),/董贵妃/);
 assert.equal(await snapshot(),before);
 assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
 console.log('360×720：导入 → 绘卷 → 暗流账 → 宫务待应对，未请求模型，原案、精力和进度一致');
}finally{await browser.close()}
