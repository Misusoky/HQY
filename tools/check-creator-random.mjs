import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,height,inside,tap})=>{
  await tap('#screen-start button:text-is("开新档")');
  await page.locator('#createBody input[maxlength="8"]').fill('江洄');
  const attrs='button[aria-label="随机投掷属性"]',skills='button[aria-label="随机投掷才艺"]';
  const snapshot=()=>page.evaluate(()=>({name:cr.name,family:cr.family,origin:cr.origin,attrs:cr.attrs,base:cr.constitutionBase,skills:cr.skills,ap:crAllocSpent(),sp:crSkillSpent()}));
  await inside(attrs);
  for(const selector of [attrs,skills]){
    const box=await page.locator(selector).boundingBox();
    assert.ok(box.height>=44&&box.width>60);
  }
  const before=await snapshot();
  await tap(attrs);
  const after=await snapshot();
  assert.equal(after.name,'江洄');
  assert.equal(after.family,before.family);
  assert.equal(after.origin,before.origin);
  assert.deepEqual(after.skills,before.skills);
  assert.equal(after.ap,10);
  assert.equal(after.base,after.attrs.体质);
  assert.equal(after.attrs.孕率,Math.round(after.attrs.体质/2));
  assert.equal(await page.locator('#createBody .cr-alloc .cr-step:not(:disabled)').count(),Object.keys(after.attrs).filter(k=>['体质','才华','外貌'].includes(k)&&after.attrs[k]>60).length);
  await inside(skills);
  await tap(skills);
  const ready=await snapshot();
  assert.equal(ready.sp,40);
  assert.deepEqual(ready.attrs,after.attrs);
  assert.ok(Object.keys(ready.skills).length>=1&&Object.keys(ready.skills).length<=2);
  await tap(skills);
  assert.notDeepEqual((await snapshot()).skills,ready.skills);
  await page.locator('#createBody .cr-skills .cr-skill-item').last().scrollIntoViewIfNeeded();
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-skills.png')});
  await inside(attrs);
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-attrs.png')});
  const rolled=await snapshot();
  const minus='#createBody .cr-alloc .cr-step[aria-label$="减一点"]:not(:disabled)';
  const btn=page.locator(minus).first(),label=await btn.getAttribute('aria-label');
  await btn.tap();
  assert.equal((await snapshot()).ap,9);
  await tap('button[aria-label="'+label.replace('减','加')+'"]');
  assert.deepEqual(await snapshot(),rolled);
  await tap('#screen-create button:text-is("下一步")');
  assert.equal(await page.locator('#courtRank').isHidden(),true);
  assert.equal(await page.locator('#courtRank').textContent(),'');
  await inside('#courtDefault');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-court.png')});
  await tap('#screen-court .create-back');
  assert.deepEqual(await snapshot(),rolled);
  await tap('#screen-create button:text-is("下一步")');
  await inside('#screen-court .create-foot button');
  await tap('#screen-court .create-foot button');
  await page.locator('#dreamModal.on #dreamOps button').first().waitFor();
  const actual=await page.evaluate(()=>({
    name:state.protagonist.name,grade:addressGrade(state.protagonist.rank),
    values:[state.protagonist.attributes.体质,state.protagonist.attributes.才华,state.protagonist.attributes.外貌],
    base:state.protagonist.constitutionBase,
    expectedGrade:addressGrade(CR_FAMILIES[cr.family].rank),
    skillsMatch:Object.entries(cr.skills).every(([k,v])=>state.protagonist.skills[skillKeyIn(state.protagonist.skills,k)]===v)
  }));
  assert.deepEqual(actual,{name:'江洄',grade:actual.expectedGrade,
    values:[rolled.attrs.体质,rolled.attrs.才华,rolled.attrs.外貌],base:rolled.base,
    expectedGrade:actual.expectedGrade,skillsMatch:true});
  assert.equal(await page.evaluate(()=>state.protagonist.attributes.忌惮===openingFearByRank(state.protagonist.rank)),true);
  console.log(width+'×'+height,'随机属性、随机才艺、手动加点、返回及实际入宫通过');
});
