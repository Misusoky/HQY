import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';
const baseline=process.env.BASELINE==='1';
await checkMobile(async({page,width,tap,inside})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','butterflyDialog','butterflyDialog/初遇','butterflyDialog/问答','butterflyDialog/手册','butterflyDialog/附档'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:'从五品才人',silver:52,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:52,才华:60,外貌:65},constitutionBase:65,skills:{琴:20}}).state);
    state.turn=57;Object.assign(state.time,{era:'建武',year:3,month:6,xun:'上旬',fastMonth:false});
    state.energy=90;state.protagonist.silver=52;state.protagonist.points=240;state.butterflyKnown=true;
    state.inventory=[{name:'宫花一匣',count:2,kind:'首饰',note:'不发送的物品私注'}];
    state.familyHouse.mail=[{text:'不发送的家书'}];
    phase='FOCUS_SELECT';history=[{narrative:'不发送的历史'}];sceneCtx=null;
    saveSettings({...loadSettings(),apiKey:'mock-secret',baseUrl:'https://guide.invalid/v1',model:'mock-model',bgm:false});
    UI.show('#screen-main');UI.goHome();
    window.guideCalls=[];
    callModel=async(question,opts)=>{
      guideCalls.push({question,messages:opts.messages,endpoint:opts.approvedEndpoint});
      return JSON.stringify({status:'answer',answer:'当前行囊里有宫花一匣，可以查看行囊。'});
    };
  });
  await page.locator('#homePan[data-room-ready]').waitFor();await page.waitForTimeout(150);
  await page.evaluate(()=>RoomPan.revealHotspot('#hsButterfly'));
  await tap('#hsButterfly');
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  await page.locator('#butterflyDialog[open]').waitFor();
  assert.equal(await page.locator('#butterflyUseSave').isChecked(),false);
  await page.locator('#butterflyQuestion').fill('我现在有哪些物品？');
  await tap('#butterflyUseSave');
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  const boxes=page.locator('#butterflyDialog input[type="checkbox"]:visible');
  if(baseline){
    assert.equal(await boxes.count(),6);
    assert.match(await page.locator('#butterflyStatus').innerText(),/勾选本次要附上的栏目/);
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-choice.png')});
    console.log(width,'原版勾选后另显示五项复选框');
    return;
  }
  assert.equal(await boxes.count(),1);
  assert.equal(await page.locator('#butterflySaveChoices').count(),0);
  assert.equal(await page.locator('#butterflyAsk').isEnabled(),true);
  assert.doesNotMatch(await page.locator('#butterflyStatus').innerText(),/勾选.*栏目/);
  await inside('#butterflyAsk');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-choice.png')});
  await tap('#butterflyDialog .guide-open');
  await page.locator('.guide-copy').waitFor();
  const guide=await page.locator('.guide-copy').innerText();
  assert.match(guide,/勾选「结合当前存档回答」/);assert.doesNotMatch(guide,/勾选.*栏目/);
  await tap('.guide-close');
  await tap('#butterflyAsk');
  const preview=()=>page.locator('#butterflyReviewPayload').textContent();
  const raw=await preview(),data=JSON.parse(raw).游戏信息;
  assert.deepEqual(Object.keys(data),['状态与资源','行囊','待办和命途','才艺与功课','宫谱和子女']);
  assert.equal(data.状态与资源.银两,52);assert.equal(data.行囊[0].件数,2);
  assert.doesNotMatch(raw,/mock-secret|不发送的/);
  assert.equal(await page.evaluate(()=>guideCalls.length),0);
  await inside('#butterflySendApproved');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-preview.png')});
  await page.evaluate(()=>state.inventory[0].count--);
  await tap('#butterflySendApproved');
  assert.equal(await page.evaluate(()=>guideCalls.length),0);
  assert.match(await page.locator('#butterflyStatus').innerText(),/重新预览/);
  await tap('#butterflyAsk');const updated=await preview();
  assert.equal(JSON.parse(updated).游戏信息.行囊[0].件数,1);
  await tap('#butterflySendApproved');
  await page.locator('#butterflyAnswer:visible').waitFor();
  const result=await page.evaluate(()=>({calls:guideCalls,points:state.protagonist.points,saved:JSON.parse(localStorage.getItem(SV.cur)).state.protagonist.points}));
  assert.equal(result.calls.length,1);assert.equal(result.calls[0].messages.at(-1).content,updated);
  assert.equal(result.calls[0].endpoint,'https://guide.invalid/v1/chat/completions');
  assert.equal(result.points,238);assert.equal(result.saved,238);
  assert.doesNotMatch(JSON.stringify(result.calls),/mock-secret|不发送的/);
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-answer.png')});
  await tap('#butterflyDialog .sheet-close');await tap('#hsButterfly');
  assert.equal(await page.locator('#butterflyUseSave').isChecked(),false);
  console.log(width,'一项复选框；五类脱敏字段与预览一致；存档改变需重预览；一次确认扣2积分；复开默认不附档');
});
