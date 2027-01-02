// 本地合成档：已达成两个结局时，绘卷是唯一结局入口。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {samples} from './rules-samples.mjs';
import {checkMobile} from './rules-browser-fixture.mjs';

const sample=samples().find(x=>x.name.startsWith('08-')).data;
const shots=process.env.HQY_SHOTS;
if(shots)mkdirSync(shots,{recursive:true});
await checkMobile(async({page,width,height,inside,tap})=>{
  await page.evaluate(data=>{
    for(const k of ['screen-main','宫务','宫务/行事','宫务/承宠'])
      localStorage.setItem('hqy.guide.'+k,'1');
    const rec=readSave(data);
    restoreSave(rec);
    phase='FOCUS_SELECT';
    Game.resumeSavedGame(false);
    callModel=()=>{throw Error('绘卷无须模型生成')};
    UI.updateStatusbar();
  },sample);
  const gov='#screen-main .tabbar .tab[data-tab="宫务"]';
  const scroll='#hsScroll';
  const badge=scroll+' .hs-dot';
  const ready=()=>page.evaluate(()=>LifeEndings.available(state));
  const shot=async name=>{if(shots)await page.screenshot({path:resolve(shots,width+'-'+name+'.png')})};
  const waitGuide=async()=>{
    await page.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>requestAnimationFrame(resolve))});
    if(await page.locator('#panelGuide .guide-close:visible').count())await tap('#panelGuide .guide-close:visible');
  };
  for(let i=0;i<8&&await page.locator('#questModal.on #questBtn').count();i++)await tap('#questBtn');
  if(await page.locator('#palaceNewsModal.on').count()){
    await waitGuide();
    await tap('#palaceNewsClose');
  }
  assert.deepEqual(await ready(),['together','quiet']);
  await page.locator(scroll+'[data-scroll-unread]').waitFor();
  assert.equal(await page.locator(badge).isVisible(),true);
  assert.equal(await page.locator('.tab[data-tab="宫务"][data-scroll-unread]').count(),0);
  assert.doesNotMatch(await page.locator(gov).getAttribute('aria-label'),/结局/);
  await page.locator(scroll).scrollIntoViewIfNeeded();
  await page.locator('#achievementNotice').waitFor({state:'hidden',timeout:10000});
  await shot('home-unread');

  await tap(gov);
  await waitGuide();
  assert.equal(await page.locator('#sheetBody .sheet-snav button.on').textContent(),'行事');
  assert.doesNotMatch(await page.locator('#sheetBody').innerText(),/可达成结局/);
  assert.equal(await page.locator('#sheetBody .scroll-notice').count(),0);
  await shot('palace-actions');
  await tap('#sheetBody .sheet-snav button:text-is("承宠")');
  await waitGuide();
  await tap('#sheet .sheet-close');
  // 未读结局不应把宫务页签强制改为行事。
  await tap(gov);
  assert.equal(await page.locator('#sheetBody .sheet-snav button.on').textContent(),'承宠');
  await tap('#sheet .sheet-close');
  await tap(scroll);
  await waitGuide();
  assert.equal(await page.locator('#fanScrollDialog').evaluate(el=>el.open),true);
  assert.equal(await page.locator('#fanScrollBody .scroll-ending').count(),7);
  assert.equal(await page.locator('#fanScrollBody button:text-is("选择此结局")').count(),2);
  assert.equal(await page.locator(scroll+'[data-scroll-unread]').count(),0);
  assert.deepEqual(await ready(),['together','quiet']);
  assert.equal(await page.evaluate(()=>!!state.butterflyEnd),false);
  await inside('#fanScrollBody');
  await shot('scroll-progress');
  await tap('#fanScrollBody button:text-is("成就")');
  await waitGuide();
  await shot('scroll-awards');
  await tap('#fanScrollDialog .sheet-close');
  await page.locator('#fanScrollDialog').waitFor({state:'hidden'});
  assert.equal(await page.locator(badge).isVisible(),false);
  assert.deepEqual(await ready(),['together','quiet']);
  console.log(width+'×'+height, '住处绘卷未读红点、宫务行事、独立页签、七项结局条件、两项可选及成就页通过');
});
