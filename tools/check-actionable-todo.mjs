import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const dir=resolve(process.env.HQY_SHOTS||'test-results/actionable-todo');
await mkdir(dir,{recursive:true});
await checkMobile(async({page,width,height,tap,inside})=>{
  await page.evaluate(()=>{
    for(const k of ['screen-main','宫务','宫务/行事','待办详情'])localStorage.setItem('hqy.guide.'+k,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:rankWithGrade('常在'),family:'平民',origin:'京师',
      points:100,silver:30,attributes:{体质:65,才华:60,外貌:60},constitutionBase:65,skills:{}}).state);
    phase='FOCUS_SELECT';UI.show('#screen-main');state.turn=12;state.energy=75;
    state.plots=[];state.schemes=[];state.familyHouse=null;
    state.pending=[{id:'old',t:'核对茶具数量',next:'问管事有几套'},
      {id:'return',t:'听管事清账',work:{due:13,next:'核对回话'}}, {id:'drop',t:'核对库房数量'}];
    window.todoCalls=[];
    Game.round1=(msg,focus,cost,opts)=>{todoCalls.push({msg,key:opts._pendingWork.key,cost:opts._pendingWork.cost,finalReply:opts._pendingWork.finalReply})};
    UI.updateStatusbar();UI.openSheet('宫务');
  });
  const acknowledge=async()=>{let idle=0;for(let i=0;i<12&&idle<2;i++){
    await page.waitForTimeout(350);
    if(await page.locator('#questModal.on #questBtn').count()){idle=0;await tap('#questModal.on #questBtn')}
    else idle++;
  }};
  const ledger=page.locator('.focus-group').filter({has:page.locator('.focus-group-title:text-is("待办")')});
  assert.equal(await ledger.count(),1);
  assert.match(await ledger.innerText(),/核对茶具数量/);
  assert.doesNotMatch(await ledger.innerText(),/听管事清账|接下此事/);
  await inside('#sheetBody button.itemrow:has-text("核对茶具数量")');
  await page.screenshot({path:resolve(dir,width+'-list.png')});
  await tap('#sheetBody button.itemrow:has-text("核对茶具数量")');
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  await inside('#sheetBody button:text-is("去办")');
  await inside('#sheetBody button:text-is("移出待办")');
  await page.screenshot({path:resolve(dir,width+'-detail.png')});
  await tap('#sheetBody button:text-is("去办")');
  assert.deepEqual(await page.evaluate(()=>todoCalls.map(c=>[c.key,c.cost,c.finalReply])),[['old',20,false]]);
  assert.equal(await page.evaluate(()=>state.energy),75);
  await page.evaluate(()=>{phase='FOCUS_SELECT';state.turn++;UI.openSheet('宫务')});
  await acknowledge();
  await tap('#sheetBody button.itemrow:has-text("听管事清账")');
  assert.match(await page.locator('#sheetBody').innerText(),/可听回话/);
  await tap('#sheetBody button:text-is("去办")');
  assert.deepEqual(await page.evaluate(()=>todoCalls.map(c=>[c.key,c.cost,c.finalReply])),[['old',20,false],['return',0,true]]);
  await page.evaluate(()=>{phase='FOCUS_SELECT';UI.openSheet('宫务')});
  await acknowledge();
  await tap('#sheetBody button.itemrow:has-text("核对库房数量")');
  await tap('#sheetBody button:text-is("移出待办")');
  assert.equal(await page.evaluate(()=>state.pending.some(p=>p.id==='drop')),false);
  assert.equal(await page.evaluate(()=>state.energy),75);
  console.log(width+'×'+height,'单列表、首击去办、到期回话、移除原单以及不预扣精力通过');
});
