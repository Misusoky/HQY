import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';
await checkMobile(async({page,width,tap})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','mapview'])localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:'从五品才人',silver:186,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:65,才华:60,外貌:65},constitutionBase:65,skills:{}}).state);
    state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=72;state.protagonist.silver=186;state.protagonist.points=240;
    history=[];sceneCtx=null;phase='FOCUS_SELECT';UI.show('#screen-main');UI.updateStatusbar();Game.enterPlace('garden');
  });
  await page.locator('#placeview.on').waitFor();
  // 手动打开实际引导，不调用模型、不执行闲逛。
  if(!await page.locator('.guide-layer').count())await tap('#placeview .guide-open');
  await page.waitForSelector('.guide-layer .guide-copy');
  let found=false;
  for(let i=0;i<4;i++){
    const copy=await page.locator('.guide-copy').innerText();
    assert.doesNotMatch(copy,/成年/);
    if(/奉召入园/.test(copy)){
      assert.match(copy,/王爷.*侍卫/);
      const info=await page.locator('.guide-copy').evaluate(el=>{const r=el.closest('.panel-guide').getBoundingClientRect();return [r.left,r.right,r.top,r.bottom,innerWidth,innerHeight,el.scrollHeight-el.clientHeight]});
      assert.ok(info[0]>=-1&&info[1]<=info[4]+1&&info[2]>=-1&&info[3]<=info[5]+1&&info[6]<=1,JSON.stringify(info));
      if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-guide.png')});
      found=true;break;
    }
    await tap('.guide-advance');
  }
  assert.ok(found,'未找到实际偶遇引导');
  assert.equal(await page.evaluate(()=>state.energy),72);
  await tap('.guide-close');
  assert.equal(await page.locator('#placeActs button:has-text("闲逛")').count(),1);
  console.log(width,'实际御花园引导去掉成年标签；查看不耗精力、布局完整');
});
