import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';

const baseline=process.env.BASELINE==='1';
const sizes=[[320,568],[375,812],[390,844],[430,932]];
await checkMobile(async({page,width,tap,inside})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','宫务','宫务/行事','宫务/装潢'])localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,age:20,rank:'从一品皇贵妃',silver:684,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:68,才华:60,外貌:65},constitutionBase:65,skills:{琴:20}}).state);
    state.protagonist.rank='从一品皇贵妃';state.turn=82;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.protagonist.silver=684;state.protagonist.points=240;state.energy=56;
    state.decor={current:'zixiao',unlocked:['suju','qingling','zixiao','xuanlu','zhuwei','bisha']};
    phase='FOCUS_SELECT';history=[];sceneCtx=null;UI.show('#screen-main');UI.goHome();
  });
  await page.locator('#homePan[data-room-ready]').waitFor();
  const dismiss=async()=>{for(let i=0;i<3;i++){await page.waitForTimeout(150);if(await page.locator('.guide-close:visible').count())await tap('.guide-close:visible');else break}};
  await tap('#screen-main [data-tab="宫务"]');await dismiss();
  await tap('#sheetBody .sheet-snav button:text-is("装潢")');await dismiss();
  await page.locator('.decorgrid').waitFor();
  const geometry=()=>page.locator('.decorgrid .decorcard').evaluateAll(async els=>Promise.all(els.map(async card=>{
    const thumb=card.querySelector('.dc-thumb'),c=card.getBoundingClientRect(),t=thumb.getBoundingClientRect();
    const style=getComputedStyle(thumb),img=new Image();
    img.src=thumb.style.backgroundImage.slice(5,-2);await img.decode();
    return {name:card.querySelector('.dc-name').textContent,width:t.width,height:t.height,top:t.top-c.top,cardHeight:c.height,
      aspect:style.aspectRatio,background:style.backgroundSize,natural:[img.naturalWidth,img.naturalHeight]};
  })));
  const rows=await geometry();
  assert.deepEqual(rows.map(r=>r.name),['素居','青绫','紫绡','玄炉','朱帷','碧纱']);
  console.log(width,JSON.stringify(rows));
  assert.ok(rows.every(r=>r.natural[0]===320&&r.natural[1]===180&&r.aspect==='16 / 9'&&r.background==='contain'));
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+(baseline?'-before':'-after')+'.png')});
  if(baseline)return;
  const equal=rows=>['height','top'].every(k=>Math.max(...rows.map(x=>x[k]))-Math.min(...rows.map(x=>x[k]))<1);
  assert.ok(equal(rows),'six thumbnails must align');
  assert.ok(rows.every(r=>Math.abs(r.width/r.height-16/9)<.03));
  for(const [i,id] of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha'].entries()){
    const selector=`.decorcard[onclick="Game.pickDecor('${id}')"]`;
    await inside(selector);
    await tap(selector);
    await page.waitForFunction(id=>state.decor.current===id,id);
    assert.equal(await page.locator(selector+'.on').count(),1);
    const after=await geometry();
    assert.ok(equal(after));
    for(let i=0;i<6;i++)for(const k of ['width','height','top','cardHeight'])assert.ok(Math.abs(rows[i][k]-after[i][k])<1,rows[i].name+' '+k+' jumped');
    assert.equal(await page.evaluate(()=>state.protagonist.silver),684);
    assert.equal(await page.evaluate(()=>state.energy),56);
  }
  console.log(width,'all six previews aligned; changing all six did not move or resize buttons, charge silver or consume energy');
},sizes);
