import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';
const baseline=process.env.BASELINE==='1';
await checkMobile(async({page,width,tap,inside})=>{
  const ids=await page.evaluate(()=>{
    for(const key of ['screen-main','mapview','place/liugong','六宫'])localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:rankWithGrade('才人'),silver:52,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:65,才华:60,外貌:65},constitutionBase:65,skills:{}}).state);
    state.turn=56;Object.assign(state.time,{era:'建武',year:3,month:5,xun:'上旬',fastMonth:false});
    state.energy=76;state.protagonist.silver=52;state.protagonist.points=240;
    const candidates=palaceConsortIds(state).filter(id=>residenceLiving(state,id)&&rankTitleOf(state.npcs[id].rank)!=='皇后');
    const [a,b]=candidates;
    for(const id of candidates)if(residenceParts(state,residenceOf(state,id))?.palace==='含凉殿')state.npcs[id].residence='披香殿侧殿';
    state.world.residence='长信宫侧殿';state.world.mainPalace='长信宫';state.location=state.world.residence;
    Object.assign(state.npcs[a],{realName:'唐婉清',rank:rankWithGrade('贵嫔'),residence:'含凉殿正殿',known:true});
    Object.assign(state.npcs[b],{realName:'顾盼儿',rank:rankWithGrade('美人'),residence:'含凉殿侧殿',known:true});
    state.relationships[a]={type:'好感',value:42};
    state.relationships[b]={type:'好感',value:-8};
    state.xunBook={turn:state.turn,visits:[],actions:[]};
    history=[];sceneCtx=null;phase='FOCUS_SELECT';
    saveSettings({...loadSettings(),apiKey:'mock',baseUrl:'https://model.invalid/v1',model:'mock',bgm:false});
    UI.show('#screen-main');UI.updateStatusbar();Game.enterPlace('liugong');
    return [a,b];
  });
  const dismiss=async()=>{if(await page.locator('.guide-close').isVisible())await tap('.guide-close')};
  await page.locator('#placeview.on').waitFor();await dismiss();
  const open=async()=>{await tap('#placeActs [data-palace="含凉殿"]');await page.locator('#sheet.on').waitFor();await dismiss();};
  await open();
  const rows=page.locator('#sheetBody .palace-resident');
  assert.equal(await rows.count(),2);
  assert.match(await rows.nth(0).innerText(),/唐婉清[\s\S]*正四品[\s\S]*正殿 · 拜访 20精力/);
  assert.match(await rows.nth(1).innerText(),/顾盼儿[\s\S]*正六品[\s\S]*侧殿 · 拜访 20精力/);
  assert.equal(await rows.nth(0).isEnabled(),true);assert.equal(await rows.nth(1).isEnabled(),true);
  for(let i=0;i<2;i++)await inside('#sheetBody .palace-resident:nth-of-type('+(i+1)+')');
  assert.equal(await page.evaluate(()=>state.energy),76);
  if(baseline){
    assert.equal(await page.locator('.palace-affinity').count(),0);
  }else{
    assert.deepEqual(await rows.locator('.palace-affinity').allTextContents(),['好感 42','好感 -8']);
    const geometry=await rows.evaluateAll(rs=>rs.map(r=>{
      const a=r.querySelector('.palace-affinity').getBoundingClientRect(),b=r.querySelector('.nr-main').getBoundingClientRect(),
        c=r.querySelector('.nr-rel').getBoundingClientRect(),d=r.getBoundingClientRect();
      return {ok:a.left>=b.right-1&&a.right<=d.right+1&&a.top>=d.top-1&&c.bottom<=d.bottom+1&&r.querySelector('.nr-rel').scrollWidth<=r.querySelector('.nr-rel').clientWidth+1,a:a.toJSON(),b:b.toJSON(),c:c.toJSON(),d:d.toJSON(),sw:r.querySelector('.nr-rel').scrollWidth,cw:r.querySelector('.nr-rel').clientWidth};
    }));
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,'after-'+width+'.png')});
    assert.ok(geometry.every(g=>g.ok),JSON.stringify(geometry));
  }
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,(baseline?'before-':'after-')+width+'.png')});
  if(!baseline){
    await tap('#sheet .sheet-close');
    await page.evaluate(([a,b])=>{state.relationships[a].value=0;state.relationships[b]={type:'仇恨',value:-35};state.xunBook.visits=[b]},ids);
    await open();
    assert.deepEqual(await rows.locator('.palace-affinity').allTextContents(),['好感 0','仇恨 35']);
    assert.equal(await rows.nth(1).isDisabled(),true);
    assert.match(await rows.nth(1).innerText(),/本旬已拜访/);
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,'updated-'+width+'.png')});
    await tap('#sheet .sheet-close');
    await page.evaluate(([a])=>{delete state.relationships[a]},ids);
    await open();
    assert.equal(await rows.nth(0).locator('.palace-affinity').innerText(),'好感 —');
    if(await page.locator('#sheet .guide-open').isVisible()){
      await tap('#sheet .guide-open');
      await page.locator('.guide-copy').waitFor();
      assert.match(await page.locator('.guide-copy').innerText(),/右侧可查看当前好感/);
      await dismiss();
    }
    assert.equal(await page.evaluate(()=>state.energy),76);
  }
  console.log(width,baseline?'原版两行缺少好感度':'实时好感、仇恨、零值、无记录、已拜访、20精力与窄屏布局通过');
});
