import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,tap,inside})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','mapview','placeview','place/qushui','chatview','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行','chatview/私下往来'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:'从五品才人',silver:52,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:52,才华:60,外貌:65},constitutionBase:65,skills:{}}).state);
    state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=12;state.walkCount=0;state.protagonist.silver=52;state.protagonist.points=240;
    state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:59};
    state.plots=[];state.pending=[];state.schemes=[];history=[];sceneCtx=null;
    phase='FOCUS_SELECT';UI.show('#screen-main');UI.updateStatusbar();Game.enterPlace('qushui');
    routedModelReady=()=>true;configuredApi=()=>({apiKey:'offline',baseUrl:'https://local-rules.test',model:'offline',stream:false});
    window.openings=0;
    callModel=async(_,opts)=>{
      const data=JSON.parse(opts.messages[1].content);
      if(data.scene?.where!=='曲水亭'||data.format?.who!=='fr-yun')throw Error('偶遇地点或人物错误');
      window.openings++;
      return JSON.stringify({...data.format,narrative:'曲水亭外，宁郡王正沿水廊候见。',say:'这里水声清净，才人也来散心？'});
    };
    const stroll=Game.poetryStroll;
    Game.poetryStroll=function(){Game.poetryStroll=stroll;const old=Math.random;try{Math.random=()=>.4;return stroll.call(this)}finally{Math.random=old}};
  });
  await page.locator('#placeview.on').waitFor();
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  const labels=await page.locator('#placeActs button').allTextContents();
  assert.deepEqual(labels.map(t=>t.replace(/\s/g,'')),['闲逛精力10','返回']);
  assert.equal(await page.locator('[data-romance-meet="qushui"]').count(),0);
  assert.equal(await page.evaluate(()=>Romance.ids.find(id=>!Romance.meetingReason(state,id,'qushui'))),'fr-yun');
  await inside('#placeActs button:has-text("闲逛")');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-qushui.png')});
  await tap('#placeActs button:has-text("闲逛")');
  await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&sceneCtx?.romance?.session);
  assert.equal(await page.evaluate(()=>sceneCtx.who),'fr-yun');
  assert.match(await page.locator('#chatBody').innerText(),/水声清净/);
  assert.deepEqual(await page.evaluate(()=>[state.energy,state.walkCount,state.protagonist.attributes.体质,openings]),[2,0,52,1]);
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-meeting.png')});
  console.log(width,'曲水亭仅闲逛/返回，真实点击命中宁郡王、一次请求扣10精力，气血恢复规则不变');
});
