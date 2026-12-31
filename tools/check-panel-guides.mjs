import assert from 'node:assert/strict';
import {driver} from '../tests/hqx/driver.mjs';
import {caseSteps,saveText} from '../tests/hqx/fixtures.mjs';
import {offlinePhone} from '../tests/hqx/device.mjs';

const g=driver(43,{},'Archive');g.play();g.income();
const initial=saveText(g);
const {early}=caseSteps();

await offlinePhone('guides',async f=>{
  const {page,find,save,go,home,shot,tap,act,choose,close}=f,rows=[];
  const dump=()=>page.evaluate(()=>Archive.exportText());
  const marks=()=>page.evaluate(()=>Archive.guideMarks());
  async function check(area,label,manual=false){
    const stub=find('#'+area+'Tips'),target=find(({place:'#placeActs',sheet:'#sheetBody',fit:'#fitting'})[area]+' [data-guide-target]');
    await stub.waitFor();
    assert.equal(await target.count(),1,label);
    assert.equal(await find('.hqx-guide-light:visible').count(),1,label);
    assert.equal(await find('.guided-control').count(),0,label);
    assert.equal(await target.isVisible(),true);
    assert(await target.isEnabled()||manual);
    const initial=await dump();
    const old=await marks();
    await stub.locator('.guide-where').tap();
    await page.waitForTimeout(400);
    await shot(label);
    const a=await stub.boundingBox(),b=await target.boundingBox();
    const title=await stub.locator('.guide-where').innerText();
    const intersect=(a,b)=>Math.min(a.x+a.width,b.x+b.width)>Math.max(a.x,b.x)&&Math.min(a.y+a.height,b.y+b.height)>Math.max(a.y,b.y)+1;
    assert(!intersect(a,b),'提示挡操作 '+label);

    assert.equal(initial,await dump());
    assert.deepEqual(old,await marks());
    rows.push({label,title});return title;
  }
  assert.equal(await find('.guide-stub:visible').count(),0);
  await save(initial);
  assert.equal(await find('.guide-stub:visible').count(),0);
  const original=await dump();
  await tap('#hsIntrigue');await check('sheet','筹谋');
  await tap('#sheetTips .guide-dismiss');
  assert.equal((await marks()).length,1);
  await choose('待核');
  assert.equal(await find('#sheetTips:visible').count(),0);
  assert(!(await marks()).some(x=>x.includes('待核')));
  await close();await tap('[data-tab="宫谱"]');await choose('关系网');await act('open-查探名单');await check('sheet','查探');
  await tap('#sheetTips .guide-dismiss');await close();
  assert.equal(original,await dump());
  await tap('#hsDressing');await check('fit','试穿');await tap('#fitTips .guide-dismiss');
  await find('#fitting [data-key="hair"]:enabled').tap();
  await check('fit','发型');await tap('#fitTips .guide-dismiss');
  assert(await find('#fitReview').isVisible());await tap('#fitReview');
  await check('fit','发型回看',true);await tap('#fitTips .guide-dismiss');await tap('#fitting [data-local="undress"]');
  assert.equal(original,await dump());
  await go('六宫');await check('place','到六宫');
  await act('open-六宫');const name=await check('sheet','拜访');
  await tap('#sheetTips .guide-dismiss');assert(!(await find('#sheetTips').isVisible()));
  const seen=await marks();
  await tap('#sheetReview');assert.equal(await check('sheet','回看',true),name);
  await tap('#sheetTips .guide-dismiss');assert.deepEqual(seen,await marks());await close();
  await act('open-六宫');assert(!(await find('#sheetTips').isVisible()));
  await close();await home();await save(early);
  await tap('#hsIntrigue');await choose('待核');await check('sheet','有待核案');
  await act('case-file');await check('sheet','卷宗');await close();
  await tap('[data-local="settings"]:visible');await choose('阅读');await choose('首次操作提示');
  await close();
  await tap('[data-tab="宫谱"]');assert(!(await find('#sheetTips').isVisible()));
  await tap('#sheetReview');await check('sheet','关闭首见后仍可查',true);await close();
  await tap('[data-local="settings"]:visible');await choose('阅读');await choose('重新看提示');await close();
  assert.deepEqual(await marks(),[]);
  await page.reload({waitUntil:'domcontentloaded',timeout:30000});await tap('#btnContinue');
  assert.equal(await find('.guide-stub:visible').count(),0);
  await page.setViewportSize({width:320,height:568});
  await tap('[data-tab="宫谱"]');await check('sheet','窄屏人物');
  const heights=[];
  for(const key of ['后宫','宫人','家族','关系网']){
    await choose(key);
    heights.push((await find('#sheet').boundingBox()).height);
  }
  assert(Math.max(...heights)-Math.min(...heights)<2);
  await close();
  await go('内务府');await check('place','窄屏内务府');
  if(await find('#placeTips .guide-dismiss:visible').count())await tap('#placeTips .guide-dismiss');
  await act('open-暗流账');await check('sheet','窄屏待核');
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
  console.log('逐步定位、回看、空态保留、首次开关、重置、续档、窄屏与固定高度',rows.length,heights);
  return {rows,heights};
});
