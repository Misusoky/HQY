import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,tap,inside})=>{
  const shot=async name=>{if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-'+name+'.png')})};
  await page.evaluate(()=>{
    for(const key of ['screen-main','位份','布局','布局/眼线','布局/把柄','把柄详情','把柄详情/御前呈证','chatview','chatview/布局','宫谱','宫谱/宗室宿卫','NPC详情'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,age:20,rank:'从一品皇贵妃',silver:724,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:68,才华:60,外貌:65,忌惮:82},constitutionBase:65,skills:{琴:20}}).state);
    state.protagonist.rank='从一品皇贵妃';state.protagonist.age=20;
    state.turn=82;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=100;state.protagonist.attributes.忌惮=82;
    state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:88};
    state.rankProg={merit:5};
    const queen=occupyingQueen(state)||'皇后赵氏';
    state.npcs[queen]={...state.npcs[queen],name:queen,rank:'正一品皇后',known:true,spy:{active:true,since:1}};
    window.fixtureQueen=queen;
    const incident=COURT_INTEL_TRIVIAL.find(x=>x.level===2);
    const row=recordSpyIntel(queen,incident.report,incident);
    state.noticeRunId='queen';
    for(let i=0;i<100&&layoutPercent(layoutSeed(state,row.id,row.createdTurn),'spy-investigation')>=SPY_INVESTIGATION_CHANCE;i++)state.noticeRunId='queen'+i;
    settleSpyInvestigation(row);
    const card=spyLeverageRows().find(x=>x.spyLeverage.npc===queen);
    window.fixtureKey=pendingKey(card);
    const prince=Romance.person(state,'fr-yun');
    prince.first={turn:state.turn,place:'garden'};prince.stage='secret';
    phase='FOCUS_SELECT';history=[];sceneCtx=null;
    saveSettings({...loadSettings(),apiKey:'mock-secret',baseUrl:'https://guide.invalid/v1',model:'mock-model',bgm:false});
    UI.show('#screen-main');UI.goHome();
  });
  const dismiss=async()=>{for(let i=0;i<3;i++){await page.waitForTimeout(180);if(await page.locator('.guide-close:visible').count())await tap('.guide-close:visible');else break}};
  await page.locator('#homePan[data-room-ready]').waitFor();
  await tap('.tstat.rank');await dismiss();
  const rank=page.locator('#sheetBody');
  for(const word of ['当前位份','皇贵妃','晋位条件','晋位窗口','宠爱','忌惮','子嗣','功绩'])assert.match(await rank.innerText(),new RegExp(word));
  assert.doesNotMatch(await rank.innerText(),/请废皇后|前往布局|宠爱看帝前|中宫仍在位，可继续积攒实绩/);
  assert.equal(await rank.locator('[data-queen-path]').count(),0);
  await shot('rank-before');await tap('#sheet .sheet-close');
  // 从真正的宫谱入口看已结识王爷。
  await tap('#screen-main button:has-text("宫谱")');await dismiss();
  const contacts=page.locator('[data-romance-registry]');
  await contacts.waitFor({state:'visible'});
  assert.doesNotMatch(await contacts.innerText(),/相识后可在此看近况、递信或相约/);
  assert.match(await contacts.innerText(),/宁郡王/);
  await inside('[data-romance-id="fr-yun"]');await dismiss();await shot('registry');
  await tap('[data-romance-id="fr-yun"]');await dismiss();
  assert.match(await page.locator('#sheetBody').innerText(),/宁郡王/);
  await tap('#sheet .sheet-close');
  // 从住处布局入口进入真实把柄详情，点原有御前呈证按钮。
  await page.evaluate(()=>RoomPan.revealHotspot('#hsIntrigue'));
  await tap('#hsIntrigue');await dismiss();
  await tap('#sheetBody .sheet-snav button:has-text("把柄")');await dismiss();
  const key=await page.evaluate(()=>fixtureKey);
  await tap('#sheetBody button[data-key="'+key+'"]');await dismiss();
  assert.equal(await page.locator('[data-petition]').isEnabled(),true);
  await inside('[data-petition]');await shot('petition');
  await tap('[data-petition]');await dismiss();
  const mark=await page.evaluate(()=>({petition:sceneCtx.intrigue.petition,who:sceneCtx.who,judge:emperorSceneId()}));
  assert.equal(mark.petition,true);assert.equal(mark.who,mark.judge);
  // 模拟已经演出的玩家呈证与皇帝正式裁断，走原结算，不请求真实接口。
  const result=await page.evaluate(()=>{
    const m=sceneCtx.intrigue,order={who:'npc',name:m.judge,text:queenDecree(m.npc)},proof={who:'me',text:m.fact};
    Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:order.text},[proof,order]);
    const copy=normalizeState(JSON.parse(JSON.stringify(state)));
    return {exit:npcStoryExit(copy,fixtureQueen),queen:occupyingQueen(copy),player:rankTitleOf(copy.protagonist.rank),count:spyLeverageRows(copy).length,next:promotionResult(rankLadder(copy))};
  });
  assert.equal(result.exit,'冷宫');assert.ok(!result.queen);assert.equal(result.player,'皇贵妃');assert.equal(result.next,'皇后');assert.equal(result.count,0);
  await shot('queen-result');
  console.log(width,'位份页指定说明消失、宫谱人物详情正常、从布局把柄御前呈证并裁断废后、读档保留空缺和把柄消费');
});
