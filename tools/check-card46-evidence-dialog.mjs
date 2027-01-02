import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,tap,inside})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','mapview','placeview','chatview'])localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:'从五品才人',silver:52,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:52,才华:60,外貌:65},constitutionBase:65,skills:{}}).state);
    state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=80;state.plots=[];state.pending=[];history=[];sceneCtx=null;
    const who=Object.keys(state.npcs).find(k=>state.npcs[k]&&!npcStoryExit(state,k));
    state.schemes=[{id:'case-card46',who,stage:'发难',firedTurn:54,severity:1,
      response:{kind:'allotment',purpose:'silver',aid:[],evidence:[],checked:[]}}];
    phase='FOCUS_SELECT';UI.show('#screen-main');UI.updateStatusbar();gongPane='行事';UI.openSheet('宫务');
  });
  if(await page.locator('.guide-close').count())await tap('.guide-close');
  const btn=page.locator('button[onclick*="checkLayoutEvidence"]').first();
  await btn.waitFor();
  assert.match(await btn.innerText(),/对照收支/);
  const before=await page.evaluate(()=>{
    const pane=document.querySelector('#sheetBody .sheet-spane');
    pane.scrollTop=pane.scrollHeight;
    return {energy:state.energy,cost:LAYOUT_RULES.searchCost,paneTop:pane.scrollTop,odds:responseOdds(pendingResponse()).counter};
  });
  await btn.scrollIntoViewIfNeeded();
  await tap('button[onclick*="checkLayoutEvidence(this.dataset.case,0)"]');
  await page.locator('#evidenceDialog[open]').waitFor();
  const text=await page.locator('#evidenceDialog').innerText();
  assert.match(text,/查证 · 对照收支/);
  assert.match(text,/把「交割簿」调出来逐项核对/);
  assert.match(text,/各宫领出的总数与当日拨银数相合/);
  assert.match(text,/查得「交割簿」 · 成算/);
  assert.match(text,new RegExp('精力 −'+before.cost));
  const after=await page.evaluate(()=>({energy:state.energy,evidence:pendingResponse().response.evidence.length,
    paneTop:document.querySelector('#sheetBody .sheet-spane').scrollTop,odds:responseOdds(pendingResponse()).counter}));
  assert.equal(after.energy,before.energy-before.cost);
  assert.equal(after.evidence,1);
  assert.ok(after.odds>=before.odds);
  if(before.paneTop>0)assert.ok(after.paneTop>0,'关窗前不应弹回顶部 '+JSON.stringify({before,after}));
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-evidence.png')});
  await tap('#evidenceDialog button');
  await page.waitForFunction(()=>!document.querySelector('#evidenceDialog').open);
  const closedTop=await page.evaluate(()=>document.querySelector('#sheetBody .sheet-spane').scrollTop);
  if(before.paneTop>0)assert.ok(closedTop>0,'关窗后应留在原处');
  console.log(width,'查证弹小窗说清过程与结果，精力只扣一次，关窗留在原处不跳顶部');
});
