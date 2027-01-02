import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,height,inside,tap})=>{
  const fill=(selector,value)=>page.locator(selector).fill(value);
  const row='[aria-label="正九品位号"]';
  await page.evaluate(()=>{
    window.answers=[];
    callModel=(raw,opts)=>new Promise((resolve,reject)=>{
      if(opts.expect!=='openingRank')throw Error('开局出现意外请求 '+opts.expect);
      answers.push({data:JSON.parse(raw),opts,resolve:r=>resolve(JSON.stringify(r)),reject});
    });
  });
  await tap('#screen-start button:text-is("开新档")');
  await fill('#createBody input[maxlength="8"]','江洄');
  await tap('#screen-create button:text-is("下一步")');
  await inside('#crEmpPersona');
  assert.equal(await page.locator('#courtRank').textContent(),'');
  assert.equal(await page.locator('#courtRank').isHidden(),true);
  await tap('#courtPresets summary');
  await inside('#courtChips button[data-i="9"]');
  await tap('#courtChips button[data-i="9"]');
  const profile=await page.locator('#crEmpPersona').inputValue();
  assert.match(profile,/私下相处/);
  await tap('#courtCustom');
  await inside(row);
  await fill(row,'奉花、采女');
  await tap('#courtOriginPresets summary');
  await inside('#courtOriginPresets button:text-is("和亲公主")');
  await tap('#courtOriginPresets button:text-is("和亲公主")');
  await inside('#courtFamilyStory');
  const draft=await page.locator('#courtFamilyStory').inputValue();
  assert.match(draft,/雁国/);
  await inside('#courtRankConfirm');
  await tap('#courtRankConfirm');
  assert.equal(await page.locator('#courtRankConfirm').isDisabled(),true);
  assert.equal(await page.evaluate(()=>answers[0].data.choices.find(c=>c.grade==='正九品').title),'奉花');
  await fill(row,'尚仪');
  assert.equal(await page.evaluate(()=>answers[0].opts.signal.aborted),true);
  await tap('#courtRankConfirm');
  await tap('#screen-court .create-back');
  await page.evaluate(()=>{
    if(!answers[1].opts.signal.aborted)throw Error('退出未取消拟定');
    answers[1].resolve({grade:'正四品'});
    answers[0].resolve({grade:'正四品'});
  });
  await tap('#screen-create button:text-is("下一步")');
  assert.equal(await page.locator('#courtFamilyStory').inputValue(),draft);
  assert.equal(await page.locator('#crEmpPersona').inputValue(),profile);
  assert.equal(await page.locator(row).inputValue(),'尚仪');
  assert.equal(await page.locator('#courtRankResult').textContent(),'');
  await tap('#courtRankConfirm');
  await page.evaluate(()=>answers[2].reject(Error('模拟断线')));
  await page.locator('#courtRankResult:has-text("未能拟定")').waitFor();
  const confirm='#screen-court .create-foot button';
  await inside(confirm);
  await tap(confirm);
  await tap(confirm);
  assert.equal(await page.evaluate(()=>answers.length),4);
  await page.evaluate(()=>answers[3].resolve({grade:'正九品',family:[]}));
  await page.locator('#courtRankResult:has-text("尚仪")').waitFor();
  await inside('#courtRankResult');
  assert.match(await page.locator('#courtRankResult').textContent(),/起始忌惮 8\D/);
  assert.match(await page.locator('#courtRankResult').textContent(),/尚仪（正九品）.*2 位已故/);
  await tap(confirm);
  await page.locator('#dreamModal.on #dreamOps button').first().waitFor();
  assert.equal(await page.evaluate(()=>state.protagonist.attributes.忌惮),8);
  assert.deepEqual(await page.evaluate(()=>[state.protagonist.name,state.protagonist.rank,state.courtTable.正九品.names,
    !!state.openingRoute,noOpeningGift(state),state.familyHouse.people.map(k=>k.status),familyResidenceAvailable(state),
    state.world.emperor.persona,state.tutorialOpening.phase]),
    ['江洄','正九品采女',['尚仪'],false,false,['已故','已故','下落未明'],false,profile,'story']);
  for(let i=0;i<12&&await page.locator('#dreamOps button[onclick*="_dreamNext"]').count();i++)
    await tap('#dreamOps button[onclick*="_dreamNext"]');
  await inside('#dreamOps button[data-destiny="fan"]');
  await tap('#dreamOps button[data-destiny="fan"]');
  const points=await page.evaluate(()=>state.protagonist.points);
  await tap('#dreamConfirm');
  await page.waitForFunction(()=>phase==='FOCUS_SELECT');
  assert.deepEqual(await page.evaluate(()=>[state.mainLine.id,state.protagonist.points,!!state.tutorialOpening,answers.length]),['fan',points+100,false,4]);
  await page.reload({waitUntil:'domcontentloaded'});
  await tap('#btnContinue');
  await page.waitForFunction(()=>phase==='FOCUS_SELECT');
  assert.deepEqual(await page.evaluate(()=>[state.protagonist.points,state.mainLine.id,!!state.openingRoute,applyOpeningBuff('fan')||'']),[points+100,'fan',false,'']);
  assert.match(await page.locator('#tbRank').textContent(),/尚仪/);
  console.log(width+'×'+height,'开局、改表、逆序回包、返回、重试、实际入册、定志、刷新通过');
});
