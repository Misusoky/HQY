// 旬首从同一份模拟回包到本旬新鲜事、人物近来与大事记。所有界面和存档使用当前前端。
import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,tap,width,height,inside})=>{
  const evaluate=fn=>page.evaluate(fn);
  const result=await page.evaluate(async width=>{
    for(const k of ['screen-main','宫谱','NPC详情'])localStorage.setItem('hqy.guide.'+k,'1');
    let seed=247;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const proto={name:'江洄',adult:true,rank:'正七品常在',family:'平民：市井人家',origin:'京师',silver:60,points:100,
      attributes:{体质:65,才华:60,外貌:65},constitutionBase:65,skills:{}};
    state=normalizeState(buildOpeningWorld(proto).state);
    history=[];state.turn=16;state.chronicle=[];state.tutorialDone=true;state.butterflyGreetingHandled=true;
    state.noticeRunId='audit-court-'+width;state.energy=80;state.protagonist.silver=60;
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    const [a,b,h]=palaceConsortIds(state).filter(courtAvailable);
    for(const id of [a,b,h]){unlockNpc(id,'初识');state.npcs[id].lifeArc??={}}
    const [A,B,H]=[a,b,h].map(k=>npcLifeName(k));
    const item='女学花名册',stake='谁能举荐第一位讲授';
    const mode=width===320?'设局':'结盟',via=mode==='设局'?'构陷对手':'请经手人声援';
    const step={stage:'出手',via,itemKind:'文书',stakeKind:'推举',mark:mode==='设局'?'实痕':'',nextMove:'争取'};
    const plan={pair:1,move:mode,stake,item,why:'舍不得老师多年的心血',
      act:mode==='设局'?A+'将'+item+'里'+B+'的那一页浸在砚池里':A+'拿着'+item+'请'+H+'明日为她说句公道话',
      seen:item+'送到了书房',sign:mode==='设局'?'第三页右下角还粘着半片荷叶':'',next:'亲去向御前说明原委',step,
      news:A+'要留着'+item+'的名次，'+B+'坚持另考。',ifSigned:'另一结局：已画押担保。',ifRefused:'另一结局：已拒绝。'};
    state.npcLife={turn:state.turn,slots:[],news:[],currents:[],deliberation:{turn:state.turn,cast:[a,b,h],roll:0,
      pairs:[{a,b,w:h,reason:'两宫正为女学讲授的人选争执。',moves:['争取','设局','结盟','要挟','试探']}]}};
    startMainLine('fan',true);Game.enterMain(true);saveXunStart();
    let asks=0,ink=0,prompt='';
    routedModelReady=()=>true;
    callModel=async(_,opts)=>{
      if(opts.expect!=='privateLife')throw Error('预期仅请求旬首谋划');
      asks++;prompt=opts.messages.at(-1).content;opts.deferInk.acceptInk=()=>ink++;
      return JSON.stringify({narrative:'',statePatch:{courtPlan:plan,'protagonist.silver':1000}});
    };
    await Promise.all([Game._runNpcLife(),Game._runNpcLife()]);
    const c=courtCurrents().at(-1),r=c?.trail[0];
    return {id:c?.id,item,via,mode,source:r?.source,proposal:r?.step?.via,reason:r?.fallback,
      asks,ink,prompt,payment:state.protagonist.silver,success:r?.success,read:r?.heard??null,
      before:UI.sheetChronicle(),unread:state.npcLife.news.length,actor:a};
  },width);
  assert.equal(result.source,'谋划',result.reason);
  assert.equal(result.proposal,result.via);
  assert.deepEqual([result.asks,result.ink,result.success,result.payment,result.read],[1,1,true,60,null]);
  assert.doesNotMatch(result.before,/女学花名册/);
  assert.match(result.prompt,/step.stage填出手/);
  assert.match(result.prompt,/请经手人作保\/请经手人声援/);
  const body='#palaceNewsModal.on #palaceNewsBody',card=body+' .court-account';
  const bulletin=await page.locator(card).innerText();
  assert.match(bulletin,/女学花名册.*坚持另考/);
  assert.doesNotMatch(bulletin,/荷叶|砚池|心血|另一结局/);
  if(result.mode==='结盟'){
    assert.match(bulletin,/替.*说了话，却没有签字担保/);
    assert.equal(await page.locator(body+' .court-guarantee').count(),0);
  }
  await inside(card);
  const before=await evaluate(()=>JSON.stringify(state));
  const guides=page.locator('.guide-close');
  await guides.waitFor();
  const titles=[];
  for(let i=0;i<10;i++){
    const advance=page.locator('.guide-advance');
    await advance.waitFor();
    const last=await advance.innerText()==='知道了';
    titles.push(await page.locator('.guide-head strong').innerText());
    await inside('.panel-guide');
    await tap('.guide-advance');
    if(last)break;
  }
  // test-intrigue-tutorial 的现行首引规则。有经过时只讲该案，不再叠加无经过时的「自主暗流」提示。
  const example=await page.locator(card).getAttribute('data-court-example');
  assert.deepEqual(titles,[example?'想插手这件事？':'这件事可以先记下']);
  assert.equal(await guides.count(),0,'全部说明都已看完');
  assert.equal(await evaluate(()=>JSON.stringify(state)),before,'翻阅提示不能签收、增减数值或再办一次');
  await page.reload({waitUntil:'domcontentloaded'});
  await tap('#btnContinue');
  assert.equal(await page.locator(card).innerText(),bulletin);
  if(await guides.isVisible())await tap('.guide-close');
  assert.equal(await evaluate(()=>courtCurrents().at(-1).trail[0].heard??null),null);
  await tap('#palaceNewsClose');
  assert.deepEqual(await evaluate(()=>{
    Game.closePalaceNews();
    const c=courtCurrents().at(-1),r=c.trail[0];
    return [c.id,c.trail.length,r.heard,state.protagonist.silver,visibleChronicle(state).filter(e=>e.text===r.notice).length,
      Object.values(state.npcs[c.actor].activityByXun||{}).flat().filter(e=>e.storyKey?.startsWith(c.id+'/')).length];
  }),[result.id,1,16,60,1,1]);
  await tap('#globalbar .gb-time');
  const visible=await page.locator('#sheetBody .tl').innerText();
  assert.match(visible,/女学花名册/);
  assert.doesNotMatch(visible,/荷叶|砚池|心血|另一结局/);
  await page.reload({waitUntil:'domcontentloaded'});
  await tap('#btnContinue');
  await page.waitForFunction(()=>phase==='FOCUS_SELECT');
  assert.deepEqual(await evaluate(()=>[courtCurrents().at(-1).trail.length,state.npcLife.news.length,
    !!document.querySelector('#palaceNewsModal.on'),state.npcLife.briefingReadTurn]),[1,0,false,16]);
  const stored=await evaluate(()=>{
    for(const key of ['宫务','宫务/行事','宫务/自由出手','宫务/封条'])localStorage.setItem('hqy.guide.'+key,'1');
    const c=courtCurrents().at(-1);c.moves.protect=true;
    return [state.protagonist.silver,state.energy,c.trail.length,c.moves];
  });
  await tap('button.tab[data-tab="宫务"]:visible');
  const draft=page.locator('#focusText');
  await draft.waitFor();
  if(await guides.isVisible())await tap('.guide-close');
  for(const text of ['','毁掉女学花名册','女学花名册由谁收着？','先别动，等我回来再说。']){
    await draft.fill(text);
    const cost=await page.locator('#focusCost').innerText(),risk=await page.locator('#focusRisks').textContent();
    assert.equal((cost+risk).split('已有封条').length,2,'只显示一份封条风险');
    assert.doesNotMatch(cost,/未认出|只接话|已经扣除/);
    await inside('#focusCost');
    if(risk)await inside('#focusRisks');
    assert.deepEqual(await evaluate(()=>{
      const c=courtCurrents().at(-1);
      return [state.protagonist.silver,state.energy,c.trail.length,c.moves];
    }),stored);
  }
  console.log(width+'×'+height,result.mode,result.via,'同旬一次，指引、未读刷新、签收、再读档通过');
});
