// 离线手机尺寸回归：真实进入修习菜单，走棋局及结算；只用临时存档，不发真实接口请求。
import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,tap,width,height})=>{
  await page.evaluate(()=>{
    for(const k of ['screen-main','才艺修习','修习练法'])localStorage.setItem('hqy.guide.'+k,'1');
    state=normalizeState(buildHeqinOpening());
    phase='FOCUS_SELECT';UI.show('#screen-main');
    state.energy=80;state.pregnancy=null;
    state.protagonist.skills=Object.fromEntries(SKILL_POOL.map(k=>[CR_SKILLNAME[k],55]));
    Game.openSkills();
  });
  await tap('.skillcell:has(.sk-name:text-is("棋"))');
  await tap('#sheetBody button:has-text("独自修习")');
  await tap('#goSkip');
  await page.waitForSelector('#actModal.on');
  const result=await page.locator('#actBody').innerText();
  assert.match(result,/棋.*(?:长进|进益|提高)/);
  assert.doesNotMatch(result,/收势|指节|调息|脚下生风|宫人路过/);
  assert.equal(await page.evaluate(()=>state.energy),65);
  assert.ok(await page.evaluate(()=>state.protagonist.skills[CR_SKILLNAME.棋]>55));
  assert.ok(await page.evaluate(()=>document.querySelector('#actBody').scrollWidth<=document.querySelector('#actBody').clientWidth+1));
  console.log(width+'×'+height+' 棋局跳过后实际修习结算、文案与排版通过');
},[[320,568],[390,844]]);
