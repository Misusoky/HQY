import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';
await checkMobile(async({page,width,inside,tap})=>{
  await page.evaluate(()=>{
    for(const k of ['screen-main','宫务','宫务/行事'])localStorage.setItem('hqy.guide.'+k,'1');
    state=normalizeState(buildHeqinOpening());state.energy=100;state.protagonist.silver=20;
    state.tutorialOpening=false;state.palaceOffice={};state.shortChance=null;
    phase='FOCUS_SELECT';Game.enterMain(true);state.plotMeta.visitThisTurn=state.turn;
    state.bargain=null;
  });
  const dismiss=async()=>{await page.waitForTimeout(480);for(let i=0;i<6&&await page.locator('.guide-close').isVisible();i++){
    console.log(width,await page.locator('.guide-head strong').allTextContents());await tap('.guide-close');await page.waitForTimeout(180)}};
  const shot=async name=>{if(process.env.HQY_SHOTS)await page.screenshot({path:process.env.HQY_SHOTS+'/'+width+'-'+name+'.png'})};
  await tap('#screen-main [data-tab="宫务"]');await dismiss();
  const height=()=>page.locator('#sheet').evaluate(e=>e.offsetHeight),h=await height();
  await tap('#sheet [data-choice="xun-house"]');await dismiss();
  assert.equal(await height(),h);await inside('#sheet .choice-actions button:first-child');await shot('choice');
  await tap('#sheet .choice-actions button:first-child');await dismiss();
  assert.equal(await page.evaluate(()=>state.energy),90);
  await tap('#sheet .backbtn');await dismiss();assert.equal(await height(),h);
  assert.equal(await page.locator('#sheet [data-choice="xun-house"]').count(),0);
  await tap('#sheet [data-chance]');await dismiss();await shot('chance');
  await tap('#sheet [onclick^="Game.chooseChance(true"]');await dismiss();
  assert.equal(await page.evaluate(()=>state.shortChance.status),'taken');
  await inside('#sheet [onclick^="Game.pursueChance"]');await shot('taken');
  await tap('#sheet [onclick^="Game.pursueChance"]');await dismiss();
  assert.equal(await page.locator('#sheetTitle').innerText().then(x=>x.includes('核查宫务')),true);
  await page.evaluate(()=>{
    UI.closeSheet();Game.leavePlace();phase='FOCUS_SELECT';
    const people=palaceConsortIds(state).filter(k=>!npcStoryExit(state,k)&&!/皇后/.test(k)).slice(0,2);
    for(const id of palaceConsortIds(state)){
      state.npcs[id].known=people.includes(id);
      state.npcs[id].silver=15;
      state.relationships[id]={type:'好感',value:25};
    }
    state.bargain=null;Bargain.offer();
    routedModelReady=()=>true;
    callModel=async(data,opts)=>{
      const t=JSON.parse(data);
      if(!opts.privateLife||t.本次来信==='慢回话')return new Promise(resolve=>window.slowReply=resolve);
      return JSON.stringify({reply:t.本次来信==='你自己去见她不好吗？'?'想先问问她愿不愿见，免得冒昧登门。':t.本次回应});
    };
    gongPane='行事';UI.openSheet('宫务');
  });
  await dismiss();
  const button=id=>'#sheet [data-deal-action="'+id+'"]';
  const move=async id=>{await tap(button(id));await dismiss()};
  await tap('#sheet [data-choice="xun-terms"]');await dismiss();await shot('terms');
  await page.fill('#sheet [data-deal] textarea','你自己去见她不好吗？');await move('talk');
  assert.match(await page.innerText('#sheetBody'),/免得冒昧/);
  await move('check');await move('press');await shot('press');
  const before=await page.evaluate(()=>[state.energy,state.protagonist.silver]);
  await move('accept');await shot('promise');
  await tap('#sheet .backbtn');await dismiss();
  await tap('#sheet [data-promise]');await dismiss();
  assert.deepEqual(await page.evaluate(()=>[state.energy,state.protagonist.silver]),before);
  await move('send');await shot('done');
  assert.deepEqual(await page.evaluate(()=>[state.energy,state.protagonist.silver]),[before[0]-5,before[1]+5]);
  await page.evaluate(()=>{state.turn+=3;Bargain.offer();UI.renderSheet('待办详情','xun-terms')});
  await dismiss();await page.fill('#sheet [data-deal] textarea','慢回话');await tap(button('talk'));
  await page.evaluate(()=>{UI.closeSheet();state=normalizeState(JSON.parse(JSON.stringify(state)));window.slowReply('{"reply":"迟到了。"}')});
  await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>state.bargain.lines.length),0);
  console.log(width,'OK');
});
