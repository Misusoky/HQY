// Exercise the real settings entry with isolated Chrome storage; all HTTP
// requests are intercepted. No real provider or deployed ink database.
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const DAY=86400000;
const root=resolve('.'),host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try{
 for(const [width,height] of [[320,640],[390,844]]){
  let active=false,claimed=false,funded=false,paid=1000,starts=0,claims=0;
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{for(const k of ['设置','设置/笔墨','设置/笔墨余额','设置/选墨','设置/续写接口'])localStorage.setItem('hqy.guide.'+k,'1')});
  await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin!==host)return r.abort();
    if(url.pathname.startsWith('/api/trial/')){
      const route=url.pathname.split('/').at(-1);
      if(route==='status'){
        const n=paid+(funded&&claimed?200:0);
        return r.fulfill({json:{available:true,active,eligible:!active,enabledInkTypes:['hui','songyan'],
          remaining:active?n*1000:null,ink:active?n:null,redeemEnabled:true,redeemedInk:active?paid:0,inkLimit:null,
          dailyReward:{amount:200,claimed,remaining:claimed?200:0,funded},nextRefillAt:Date.now()+DAY}});
      }
      if(route==='start'){starts++;active=true;return r.fulfill({json:{active:true}})}
      if(route==='daily-claim'){claims++;assert.equal(req.method(),'POST');claimed=true;return r.fulfill({json:{claimed:true,amount:200}})}
      errors.push('Unexpected API '+route);return r.abort();
    }
    const path=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(req.method()==='GET'&&path.startsWith(root+sep)&&existsSync(path)&&statSync(path).isFile())return r.fulfill({path});
    return r.abort();
  });
  await page.goto(host,{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await Trial.refresh();Game.openSettings('笔墨')});
  // Close any first-use coach if this fixture opens one; do not rewrite game UI.
  const close=page.locator('.guide-layer .guide-close');if(await close.isVisible())await close.tap();
  const button=page.locator('#devDailyInkClaim');
  await button.waitFor({state:'visible'});
  assert.equal(await button.innerText(),'免费份额暂已用完');assert.ok(await button.isDisabled());
  assert.equal(starts,0);assert.equal(claims,0);
  funded=true;await page.evaluate(()=>Trial.refresh());
  assert.equal(await button.innerText(),'每日领取 200 笔墨');
  await button.scrollIntoViewIfNeeded();
  const rect=await button.boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=width+1&&rect.height>=30);
  await button.tap();await page.waitForFunction(()=>document.querySelector('#devDailyInkClaim').textContent==='今日已领');
  assert.equal(starts,1);assert.equal(claims,1);assert.ok(await button.isDisabled());
  assert.match(await page.locator('#trialQuotaText').innerText(),/1200/);
  assert.equal(await page.evaluate(()=>Trial.active()),false,'daily claim must not force model selection');
  await page.locator('button[aria-controls="devInkInfo"]').tap();
  const dialog=page.locator('#devInkInfo');assert.ok(await dialog.isVisible());
  assert.match(await dialog.innerText(),/2027年1月1日.*手动领取/);
  const box=await dialog.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1&&box.height<=height);
  await page.locator('#devInkClose').tap();
  // A later server status can suspend the free fund, but the paid balance
  // and exchange entry continue to be shown.
  funded=false;await page.evaluate(()=>Trial.refresh());
  assert.match(await page.locator('#devDailyInkNote').innerText(),/免费份额暂已用完.*兑换笔墨仍可使用/);
  assert.match(await page.locator('#trialQuotaText').innerText(),/1000/);
  assert.ok(await page.locator('button[aria-controls="devInkRedeemDialog"]').isVisible());
  assert.deepEqual(errors,[]);
  await context.close();console.log(width+'×'+height+' 笔墨设置实际领取、当日禁重、资金池暂停和兑换入口通过');
 }
}finally{await browser.close()}
