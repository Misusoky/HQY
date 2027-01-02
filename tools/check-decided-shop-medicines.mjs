import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const dir=resolve(process.env.HQY_SHOTS||'test-results/decided-medicines');
await mkdir(dir,{recursive:true});
await checkMobile(async({page,width,height,tap,inside})=>{
  await page.evaluate(()=>{
    for(const k of ['screen-main','行囊','物品详情','太医院','个人脉案','行囊/道具','才艺修习'])
      localStorage.setItem('hqy.guide.'+k,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:rankWithGrade('常在'),family:'平民',origin:'京师',
      points:100,silver:30,attributes:{体质:65,才华:60,外貌:60},constitutionBase:65,skills:{书法:20,画艺:20,女红:20,琴艺:20}}).state);
    phase='FOCUS_SELECT';UI.show('#screen-main');state.energy=75;state.turn=12;
    state.time={year:2,month:8,xun:'上旬',era:'景平'};
    state.inventory=['坐胎药','假孕散','明目露'].map(name=>({name,count:1,src:'商城购入',usable:true}));
    callModel=async()=>JSON.stringify({hasEvent:false,narrative:'你取出原物，依游戏设定用了这份药。',changes:[],statePatch:{}});
    Game.maybeIncomingVisit=()=>false;Game._xunStartPop=()=>{};bagPane='prop';bagPaneTouched=true;UI.openSheet('行囊');
  });
  for(const name of ['坐胎药','假孕散','明目露']){
    await tap('.bag-item:has-text("'+name+'")');
    const use='#sheetBody button[onclick*="Game.useItem"]';
    await inside(use);
    await page.screenshot({path:resolve(dir,width+'-'+name+'-detail.png')});
    await tap(use);
    try{await page.waitForFunction(name=>state.shopMedicine?.[name]!=null,name)}
    catch(e){console.error(await page.evaluate(()=>({phase,energy:state.energy,medicine:state.shopMedicine,inventory:state.inventory.map(i=>[i.name,i.count]),visible:[...document.querySelectorAll('.on')].map(x=>[x.id,x.textContent.slice(0,200)]).filter(x=>x[0])})));await page.screenshot({path:resolve(dir,width+'-use-error.png')});throw e}
    await page.waitForFunction(()=>document.querySelector('#actModal')?.classList.contains('on')||phase==='FOCUS_SELECT');
    assert.equal(await page.evaluate(n=>state.inventory.some(x=>x.name===n),name),false);
    // The actual item-use action has completed; return to the same bag via the existing panel.
    await page.evaluate(()=>{document.querySelector('#actModal')?.classList.remove('on');phase='FOCUS_SELECT';UI.openSheet('行囊')});
  }
  assert.equal(await page.evaluate(()=>state.energy),60);
  await page.evaluate(()=>UI.openSheet('太医院'));
  await inside('#sheetBody button[onclick*="examine"]');
  await tap('#sheetBody button[onclick*="examine"]');
  assert.match(await page.locator('#sheetBody').innerText(),/未识破假孕散/);
  assert.equal(await page.evaluate(()=>state.pregnancy),null);
  await page.screenshot({path:resolve(dir,width+'-pulse.png')});
  await page.evaluate(()=>{advanceCourtClock(state);UI.openSheet('太医院')});
  await tap('#sheetBody button[onclick*="examine"]');
  assert.equal(await page.evaluate(()=>state.shopMedicine.假孕散.checks),2);
  await page.evaluate(()=>{advanceCourtClock(state);Math.random=()=>0;UI.openSheet('太医院')});
  await tap('#sheetBody button[onclick*="examine"]');
  assert.match(await page.locator('#sheetBody').innerText(),/假孕已被识破/);
  await page.screenshot({path:resolve(dir,width+'-exposed.png')});
  assert.equal(await page.evaluate(()=>state.pregnancy),null);
  console.log(width+'×'+height,'三药物品详情、使用、扣原件及精力、真实请脉和三次诊脉结果通过');
});
