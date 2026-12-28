import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=k=>{if(!els.has(k))els.set(k,{innerHTML:'',style:{},classList:{add(){},remove(){}}});return els.get(k)};
  const cx=vm.createContext({navigator:{},AbortController,setTimeout(){},clearTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'file:'},document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get},localStorage:{getItem(){return null}},$:get,UI:{updateStatusbar(){},isEmperorId:()=>false},console,notes:[]});
  const run=s=>vm.runInContext(s,cx);
  for(const f of ['js/content.js','js/rules.js','js/storage.js','js/game.js'])vm.runInContext(readFileSync(f,'utf8'),cx,{filename:f});
  run(`state={turn:6,time:{year:1,month:4,xun:'上旬'},protagonist:{name:'闻人令仪',rankEpithet:'宁'},npcs:{王贵妃:{name:'王贵妃',known:true,spy:{active:true,since:4}}},schemes:[],plots:[],pending:[]};
    Game.bubble=(_k,_n,text)=>notes.push(text);chronicleAdd=t=>notes.push(t);logXunAction=()=>{};
    syncActionState=()=>{};var deductions=[],deltas=[];UI.flashDeltas=rows=>deltas.push(rows);
    globalThis.applyIntrigueFearLoss=(_s,id,n)=>{deductions.push([id,n]);return n};
  `);
  return {run,get};
}
const fact='眼线亲见王贵妃私下递话，托宋嬷嬷替她妹妹留任。';
const goal='让王贵妃撤回对晚晴的指控';
// Fixtures here exercise old saves that already held a leverage card.
function seedOldLeverage(run){
  run(`state.turn=7;state.spyLeverages=[{id:'old-lead',t:'王贵妃旧事',createdTurn:7,
    spyLeverage:{npc:'王贵妃',fact:${JSON.stringify(fact)},goal:''}}];`);
}
function putLead(run){
  seedOldLeverage(run);
  run(`var lead=spyLeverageRows()[0];
    lead.spyLeverage.goal=${JSON.stringify(goal)};
    sceneCtx={who:'王贵妃',intrigue:{key:pendingKey(lead),npc:'王贵妃',goal:lead.spyLeverage.goal,fact:lead.spyLeverage.fact},lines:[]};`);
}
test('玩家主动布局私下办成只结原把柄，不掉派系实力',()=>{
  const {run}=fixture();putLead(run);
  run(`var proof='本宫撤回对晚晴的指控';sceneCtx.lines=[{who:'npc',text:proof}];Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:proof},sceneCtx.lines);`);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.equal(run('deductions.length'),0);
  assert.ok(run("notes.some(x=>x==='布局得手')"));
});
test('没有真让步仍未了，反击按原等级结算一次，公开失势不再叠扣',()=>{
  const {run}=fixture();putLead(run);
  run(`var quit='王贵妃只说改日再议';sceneCtx.lines=[{who:'npc',text:quit}];
    Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:quit,narrative:quit},sceneCtx.lines);`);
  assert.equal(run('spyLeverageRows().length'),1);
  assert.equal(run('spyLeverageRows()[0].spyLeverage.goal'),goal);
  assert.match(run('spyLeverageRows()[0].note'),/没定论/);
  assert.equal(run('deductions.length'),0);
  run(`state.protagonist.attributes={忌惮:20};state.npcs.王贵妃.fear=35;
    sceneCtx.intrigue.settled=false;var proof='管事当场揭穿你在布局';var impact='皇后不再替你作保';
    sceneCtx.lines=[{who:'npc',text:proof},{who:'narr',text:impact}];
    Game.finishPlayerIntrigue({schemeOutcome:'lose',schemeEvidence:proof,schemeImpactSide:'attacker',schemeImpactEvidence:impact},sceneCtx.lines);`);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.equal(run('deductions.length'),0);
  assert.equal(run('state.protagonist.attributes.忌惮'),18);
  assert.equal(run("deltas.length===1&&deltas[0].includes('忌惮 −2')"),true);
  assert.equal(run('state.npcs.王贵妃.fear'),37);
  assert.equal(run('state.relationships.王贵妃.value'),-1);
});
test('原命途场景仍按公开失势判断，不能替证据中未指名的另一方扣分',()=>{
  const {run}=fixture();
  run(`var label='皇后不再替王贵妃作保';var rows=[{who:'narr',text:label}];
    var proof={schemeImpactSide:'attacker',schemeImpactEvidence:label};var roles={attacker:'王贵妃',defender:'player'};`);
  assert.equal(run("settleIntrigueImpact(proof,rows,roles,'pending')"),'');
  assert.equal(run("settleIntrigueImpact({...proof,schemeImpactSide:'defender'},rows,roles,'win')"),'');
  assert.match(run("settleIntrigueImpact(proof,rows,roles,'win')"),/王贵妃 忌惮/);
  assert.equal(run('JSON.stringify(deductions)'),JSON.stringify([['王贵妃',8]]));
});

test('点布局不等模型开场，主控先出招；不带走把柄、不代写台词，也不自动补接话',()=>{
  const {run,get}=fixture();
  seedOldLeverage(run);
  run(`var lead=spyLeverageRows()[0];
    phase='FOCUS_SELECT';npcLifeEligible=()=>true;
    globalThis.loadSettings=()=>({apiKey:'mock'});
    UI.closeSheet=()=>{};UI.markHtml=t=>t;
    globalThis.callModel=()=>{throw new Error('开场不应访问模型')};
    Game.openScene=(p,local)=>{notes.push({p,local});sceneCtx={intrigue:local.intrigue,who:p.scene.who,lines:[]};};
    Game.renderActChip=()=>{};`);
  run("Game.pendingIntrigue(pendingKey(lead),'给她点难堪');Game.renderSceneOpts([]);");
  assert.equal(run('lead.spyLeverage.goal'),'给她点难堪');
  assert.equal(run('notes[0].p.scene.where'),'御花园');
  assert.equal(run('notes[0].p.scene.parts[0].type'),'narr');
  assert.equal(run('notes[0].p.scene.parts.length'),1);
  assert.equal(run('notes[0].p.options.length'),0);
  assert.equal(run('notes[0].local.intrigue.npc'),'王贵妃');
  assert.equal(run('spyLeverageRows()[0]===lead'),true);
  assert.match(get('#chatOpts').innerHTML,/你想怎么开口/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/data-refill-replies/);
});

test('给她点难堪只按实际当众落了面子结算，不把私下发火或空口描述算赢',()=>{
  const {run}=fixture();putLead(run);
  run(`sceneCtx.intrigue.goal='给她点难堪';
    const awkward='王贵妃当着席上众人的面向你赔礼。';
    const upset='王贵妃脸色骤变，起身便走。';
    const judge=(text,lines)=>schemeSettlementResult({schemeOutcome:'win',schemeEvidence:text,narrative:text},lines,sceneCtx.intrigue);
  `);
  assert.equal(run("judge(awkward,[{who:'narr',text:awkward}])"),'win');
  assert.equal(run("judge(upset,[{who:'narr',text:upset}])"),'pending');
  assert.equal(run("judge(awkward,[{who:'me',text:awkward}])"),'pending');
  assert.equal(run('judge(awkward,[])'),'pending');
  assert.equal(run("judge(awkward,[{who:'narr',text:'听说'+awkward}])"),'pending');
  assert.match(run('intrigueVerdictPrompt(sceneCtx.intrigue)'),/私下发火.*不算/);
});

test('把柄详情先选目的，成算在目的和证据之间',()=>{
  const {run,get}=fixture();
  run(readFileSync('js/ui.js','utf8'));
  seedOldLeverage(run);
  run('var lead=spyLeverageRows()[0]');
  const html=run("UI.sheetLeverageDetail(pendingKey(lead))");
  const selector=html.match(/<select id="intrigueGoalChoice"[^>]*>[\s\S]*?<\/select>/)?.[0];
  assert.ok(selector);
  assert.match(selector,/class="leverage-goal-choice" aria-label="选布局目的"/);
  assert.deepEqual([...selector.matchAll(/<option value="([^"]*)"/g)].map(m=>m[1]),['','fear','favor','silver','health','help','custom']);
  assert.match(html,/让她少几分忌惮[\s\S]*让她少几分宠爱[\s\S]*让她帮自己办件事[\s\S]*自定义[\s\S]*施压成算[\s\S]*证据 0\/3/);
  const css=readFileSync('css/game.css','utf8');
  assert.match(css,/\.leverage-goal-choice\{[^}]*-webkit-appearance:none[^}]*border-radius:2px[^}]*background:var\(--card\)/);
  assert.match(css,/\.leverage-goal-choice:focus-visible\{outline:2px solid/);
  assert.equal((html.match(/施压成算/g)||[]).length,1);
  assert.doesNotMatch(html,/沿用原目的|给她点难堪|逼她当面让一步/);
  get('#intrigueGoalChoice').value='custom';
  get('#intrigueGoal').value='让她把那封信还给我';
  assert.equal(run('leverageGoalSpec(lead,UI.pendingIntrigueGoal()).goal'),'让她把那封信还给我');
  run("lead.spyLeverage.goal='之前选的目标'");
  assert.match(run("UI.sheetLeverageDetail(pendingKey(lead))"),/自定义[\s\S]*上次目的：之前选的目标/);
});

test('成算区分把柄和目标的关联，旁证加成，真正亮证和出价才改变场上反应',()=>{
  const {run}=fixture();seedOldLeverage(run);
  run(`var card=spyLeverageRows()[0],wish={id:'favor',text:''};
    var irrelevant=leveragePressureChance(card,wish);
    card.spyLeverage.fact='王贵妃调换御前进献的簿册，原簿可查';
    var fit=leveragePressureChance(card,wish);
    card.evidence=[{title:'值房登记',text:'御前进献的簿册记着她更换时辰'}];
    var more=leveragePressureChance(card,wish);
    var mark={npc:'王贵妃',goalKind:'favor',goal:'让她少几分宠爱',fact:card.spyLeverage.fact,evidence:card.evidence,pressure:{chance:more,roll:50}};
    var silence=leverageScenePressure(mark,[{who:'npc',text:'御前进献的簿册不在了'}]);
    var pressure=leverageScenePressure(mark,[{who:'me',text:'我亲眼见王贵妃调换御前进献的簿册，求陛下撤回御前召见。'}]);`);
  assert.ok(run('more>fit&&fit>irrelevant'));
  assert.equal(run('silence.shown'),0);
  assert.equal(run("leverageInPlay(mark,[{who:'me',text:'王贵妃，王贵妃。'}]).shown"),0);
  assert.ok(run('pressure.shown>0&&pressure.offered&&pressure.chance>silence.chance'));
});

test('宠爱只认皇帝当场对她撤回恩典，未亮证和改日不算，结算只扣一次',()=>{
  const {run}=fixture();seedOldLeverage(run);
  run(`var item=spyLeverageRows()[0];state.npcs.王贵妃.favor=30;
    var mark={key:pendingKey(item),npc:'王贵妃',judge:'皇帝',goalKind:'favor',goal:'让她少几分宠爱',
      evidenceCount:2,fact:'王贵妃调换御前进献的簿册'};
    var proof='王贵妃的事已有实据，朕撤回今日的御前召见。';
    var petition={who:'me',text:'王贵妃调换御前进献的簿册，请陛下撤回召见。'};
    var p={schemeOutcome:'win',schemeEvidence:proof};
    var played=[petition,{who:'npc',name:'皇帝',text:proof}];
    sceneCtx={intrigue:mark,lines:played};`);
  assert.equal(run('leverageGoalWin(p,played.slice(1),mark)'),false);
  assert.equal(run("leverageGoalWin(p,[petition,{who:'npc',name:'王贵妃',text:proof}],mark)"),false);
  assert.equal(run('leverageGoalWin(p,played,mark)'),true);
  run('Game.finishPlayerIntrigue(p,played);Game.finishPlayerIntrigue(p,played);');
  assert.equal(run('state.npcs.王贵妃.favor'),28);
  assert.equal(run('state.relationships.王贵妃.value'),-1);
  assert.equal(run('deductions.length'),0);
  assert.equal(run('spyLeverageRows().length'),0);
});

test('办事目标必须具体，真实归还才算；隔天答应和旁人代答不算',()=>{
  const {run}=fixture();seedOldLeverage(run);
  run(`var item=spyLeverageRows()[0],mark={npc:'王贵妃',goalKind:'help',goalText:'还给我御前的花帖',fact:'你知道她把御前的花帖换了名签'};
    var me={who:'me',text:'你把御前的花帖换了名签。还给我御前的花帖。'};
    var proof='王贵妃把御前的花帖还给了你。';
    var later='王贵妃答应明日把御前的花帖还给我。';`);
  assert.equal(run("leverageGoalSpec(item,{id:'help',text:''})"),null);
  assert.equal(run("leverageGoalWin({schemeOutcome:'win',schemeEvidence:proof},[me,{who:'narr',text:proof}],mark)"),true);
  assert.equal(run("leverageGoalWin({schemeOutcome:'win',schemeEvidence:later},[me,{who:'narr',text:later}],mark)"),false);
  assert.equal(run("leverageGoalWin({schemeOutcome:'win',schemeEvidence:proof},[me,{who:'npc',name:'别人',text:proof}],mark)"),false);
  assert.equal(run("normalizeSpyLeverage({...item.spyLeverage,goalKind:'custom',goal:'请她在司衣坊撤回这道指控'}).goalKind"),'custom');
});

test('已有目的也能重新开一场，减少忌惮只在实录坐实后影响对应妃嫔',()=>{
  const {run}=fixture();seedOldLeverage(run);
  run(`var item=spyLeverageRows()[0];item.spyLeverage.goal='让她在这件事上让一步';
    item.spyLeverage.fact='王贵妃私递宫中原信给外人';state.npcs.王贵妃.fear=36;state.protagonist.attributes={忌惮:20};
    phase='FOCUS_SELECT';npcLifeEligible=()=>true;globalThis.loadSettings=()=>({apiKey:'mock'});
    UI.closeSheet=()=>{};Game.openScene=(p,local)=>{sceneCtx={intrigue:local.intrigue,who:p.scene.who,lines:[]};};
    Game.pendingIntrigue(pendingKey(item),{id:'fear',text:''});
    var proof='王贵妃当着席上众人的面向你赔礼。';
    var me={who:'me',text:'你私递宫中原信给外人，眼下应当当众改口，还我清白。'};
    var win={schemeOutcome:'win',schemeEvidence:proof};
    var played=[me,{who:'narr',text:proof}];`);
  assert.equal(run('sceneCtx.intrigue.goal'),'让她少几分忌惮');
  assert.equal(run('item.spyLeverage.goalKind'),'fear');
  assert.equal(run("leverageGoalWin(win,[{who:'narr',text:proof}],sceneCtx.intrigue)"),false);
  run('Game.finishPlayerIntrigue(win,played);');
  assert.equal(run('deductions.length'),0);
  assert.equal(run('state.npcs.王贵妃.fear'),34);
  assert.equal(run('state.protagonist.attributes.忌惮'),22);
  assert.equal(run('spyLeverageRows().length'),0);
});

test('构思弹窗不开场，不调用模型；换句保留玩家文字，确认后只带入私下打算',()=>{
  const {run,get}=fixture();seedOldLeverage(run);
  get('#intriguePlanText').focus=()=>{};
  run(`var lead=spyLeverageRows()[0];phase='FOCUS_SELECT';npcLifeEligible=()=>true;
    globalThis.loadSettings=()=>({apiKey:'mock'});UI.closeSheet=()=>{};
    UI.openNativePopup=d=>{d.open=true};UI.closeNativePopup=d=>{d.open=false;Game.clearIntriguePlan()};
    globalThis.callModel=()=>{throw new Error('打开弹窗或换示例不该调模型')};
    Game.openScene=(p,opts)=>notes.push({p,opts});
    Game.openIntriguePlan(pendingKey(lead),{id:'favor',text:''});`);
  assert.match(get('#intriguePlanGoal').textContent,/少几分宠爱/);
  assert.match(get('#intriguePlanExample').textContent,/御前/);
  assert.equal(run('notes.length'),0);
  assert.equal(run('lead.spyLeverage.goal'),'');
  get('#intriguePlanText').value='到御前出示原簿，再请陛下裁断。';
  const first=get('#intriguePlanExample').textContent;
  run('Game.cycleIntriguePlan()');
  assert.notEqual(get('#intriguePlanExample').textContent,first);
  assert.equal(get('#intriguePlanText').value,'到御前出示原簿，再请陛下裁断。');
  run('Game.confirmIntriguePlan()');
  assert.equal(get('#intriguePlanDialog').open,false);
  assert.equal(run('JSON.stringify(notes.map(x=>x.opts.intrigue.privatePlan))'),'["到御前出示原簿，再请陛下裁断。"]');
  assert.doesNotMatch(run('JSON.stringify(notes[0].p.scene.parts)'),/出示原簿/);
  assert.equal(run('lead.spyLeverage.goalKind'),'favor');
});

test('构思草稿走其他用途，模型回包不覆盖后来输入，也不替玩家布局',async()=>{
  const {run,get}=fixture();seedOldLeverage(run);
  run(`var lead=spyLeverageRows()[0];phase='FOCUS_SELECT';
    const valid=()=>true;globalThis.loadSettings=()=>({apiKey:'mock'});
    UI.openNativePopup=d=>{d.open=true};
    globalThis.watchDraftEditor=()=>({controller:null,release(){}});
    globalThis.parseMiaoyanReply=x=>x;
    globalThis.callModel=(msg,opts)=>{notes.push({msg,lane:opts.modelLane});return new Promise(r=>globalThis.resolveDraft=r)};
    Game.openIntriguePlan(pendingKey(lead),{id:'fear',text:''});`);
  const first=run('Game.suggestIntriguePlan()');
  assert.equal(run('notes[0].lane'),'other');
  assert.match(run('notes[0].msg'),/让她少几分忌惮/);
  get('#intriguePlanText').value='我自己改好的一句。';
  run("resolveDraft('我去找当时在场的宫人核实。')");
  await first;
  assert.equal(get('#intriguePlanText').value,'我自己改好的一句。');
  assert.equal(run('lead.spyLeverage.goal'),'');
  assert.equal(get('#intriguePlanSuggest').disabled,false);
});

test('新版布局按成色、证据与守方状态结一次，命中失败都进暗流账，重进不能重抽',()=>{
 const {run}=fixture();seedOldLeverage(run);
 run(`state.npcs.王贵妃.favor=35;state.npcs.王贵妃.fear=36;state.protagonist.attributes={忌惮:20};
   var item=spyLeverageRows()[0],wish=leverageGoalSpec(item,{id:'favor'});
   var low=layoutOdds(item);
   item.spyLeverage.quality=90;
   var high=layoutOdds(item);
   item.evidence=[{title:'值房登记',text:'不可显示的密记'}];
   var withEvidence=layoutOdds(item);
   for(let i=0;i<10000;i++){item.id='test-hit-'+i;
     if(layoutRoll(state,item.id,item.createdTurn,withEvidence).won)break}
   var receipt=resolveLeverageLayout(state,item,wish);
   var duplicate=resolveLeverageLayout(state,item,wish);
   var persisted=JSON.parse(JSON.stringify(state));
   normalizeLayoutResults(persisted);
   var first=receipt;
   state.spyLeverages=[{id:'next',createdTurn:8,spyLeverage:{npc:'王贵妃',fact:'原案',quality:20}}];
   var secondItem=state.spyLeverages[0];
   for(let i=0;i<10000;i++){secondItem.id='test-miss-'+i;
     if(!layoutRoll(state,secondItem.id,secondItem.createdTurn,layoutOdds(secondItem)).won)break}
   var missed=resolveLeverageLayout(state,secondItem,leverageGoalSpec(secondItem,{id:'fear'}));
 `);
 assert.ok(run('withEvidence>high&&high>low'));
 assert.equal(run('first.status'),'success');
 assert.equal(run('duplicate'),null);
 assert.equal(run('persisted.layoutResults[0].status'),'success');
 assert.equal(run('first.effect'),'主控忌惮 +2 · 王贵妃宠爱 −2 · 对主控好感 −1');
 assert.equal(run('state.npcs.王贵妃.favor'),33);
 assert.equal(run('persisted.npcs.王贵妃.fear'),36);
 assert.equal(run('missed.status'),'failure');
 assert.equal(run('missed.effect'),'王贵妃忌惮 +2 · 主控忌惮 −2 · 对主控好感 −1');
 assert.equal(run('state.relationships.王贵妃.value'),-2);
 assert.equal(run('state.layoutResults.length'),2);
 assert.equal(run('spyLeverageRows().length'),0);
 assert.match(run('sceneReplyArchive(state,"王贵妃")[0].text'),/未能办成/);
 run(`state.spyLeverages=[{id:'fake',createdTurn:9,spyLeverage:{npc:'王贵妃',fact:'伪造的值房回条',forgery:{quality:20}}}];
   var fake=state.spyLeverages[0];
   for(let i=0;i<10000;i++){fake.id='test-exposed-'+i;
     var seed=layoutSeed(state,fake.id,fake.createdTurn);
     if(!layoutRoll(state,fake.id,fake.createdTurn,layoutOdds(fake)).won&&layoutPercent(seed,'败露')<32)break}
   var caught=resolveLeverageLayout(state,fake,leverageGoalSpec(fake,{id:'fear'}));`);
 assert.equal(run('caught.status'),'exposed');
 assert.equal(run('caught.effect'),'王贵妃忌惮 +2 · 主控忌惮 −2 · 对主控好感 −1');
 assert.equal(run('state.relationships.王贵妃.value'),-3);
});

test('新布局输入仍可自定；证据只展标题，直接结算按钮不再启动聊天',()=>{
 const {run}=fixture();
 run(readFileSync('js/ui.js','utf8'));seedOldLeverage(run);
 run(`var item=spyLeverageRows()[0]; item.evidence=[{title:'值房登记',text:'此处不要把原文直接展开'}]`);
 const markup=run('UI.sheetLeverageDetail(pendingKey(item))');
 assert.match(markup,/证据 1\/3[\s\S]*值房登记/);
 assert.doesNotMatch(markup,/此处不要把原文直接展开|openIntriguePlan/);
 assert.match(markup,/Game\.settleLeverageNow/);
 assert.match(markup,/自定义/);
});

test('模型等在结算之后，只能润色剧情；反写胜负或状态不生效',async()=>{
 const {run,get}=fixture();seedOldLeverage(run);
 run(readFileSync('js/model.js','utf8'));
 assert.throws(()=>run(`parseLayoutStory('{"status":"success","reply":"模型试图说她已经办成了这件事。"}','failure')`));
 assert.match(run(`parseLayoutStory('{"status":"failure","reply":"她把信推回案边，说自己不会改主意。"}','failure')`),/不会改主意/);
 get('#layoutResultDialog').dataset={};get('#layoutResultDialog').isConnected=true;
 run(`var item=spyLeverageRows()[0];phase='FOCUS_SELECT';npcLifeEligible=()=>true;
   globalThis.loadSettings=()=>({apiKey:'mock'});
   courtDetained=()=>false;disguiseActive=()=>false;
   UI.closeSheet=()=>{};UI.openNativePopup=d=>{d.open=true};
   saveActionProgress=()=>{notes.push('saved');return true};
   globalThis.callModel=(request,opts)=>{
     notes.push({request,lane:opts.modelLane});
     // 第一次非法改判后，游戏会要求同一案卷纠正一次。两次都返回同一拒收样本。
     if(globalThis.resolveScene)return Promise.resolve(globalThis.invalidRuling);
     return new Promise(r=>globalThis.resolveScene=r);
   };
   var wait=Game.settleLeverageNow(pendingKey(item),{id:'custom',text:'让她撤回对晚晴的指控'});`);
 assert.equal(run('spyLeverageRows().length'),0);
 assert.equal(run('state.layoutResults.length'),1);
 assert.match(run('JSON.stringify(notes)'),/saved.*"lane":"story"/);
 const before=run('state.layoutResults[0].story');
 assert.equal(get('#layoutResultStory').textContent,'');
 run(`resolveScene(globalThis.invalidRuling=JSON.stringify({status:state.layoutResults[0].status==='success'?'failure':'success',reply:'模型试图替玩家改掉刚才的布局胜负。',changes:{silver:999}}))`);
 await run('wait');
 assert.equal(get('#layoutResultStory').textContent,before);
 assert.notEqual(run('state.silver'),999);
 assert.equal(run('state.layoutResults.length'),1);
});

test('亲查入册和宫人复命都立即进入施压成算，消息未回不先加分',()=>{
 const {run}=fixture();
 run(readFileSync('js/ui.js','utf8'));
 seedOldLeverage(run);
 run(`var item=spyLeverageRows()[0];
   state.npcs.王贵妃.rank='贵妃';state.energy=90;state.protagonist.attributes={'慧心':100};
   var before=layoutOdds(item);
   var initial=UI.leverageGoalHtml(item,pendingKey(item));
   var inPerson=collectLeverageEvidence(state,item,null,()=>0);
   var after=layoutOdds(item);
   var afterHtml=UI.leverageGoalHtml(item,pendingKey(item));
   state.npcs.春韶={name:'春韶',rank:'宫女',known:true,servant:{role:'maid',wisdom:90,status:'在岗'}};
   state.servantIds=['春韶'];
   var assigned=collectLeverageEvidence(state,item,'春韶',()=>0);
   var waiting=layoutOdds(item);
   tickLeverageEvidence(state);var stillWaiting=layoutOdds(item);
   state.turn++;tickLeverageEvidence(state);var returned=layoutOdds(item);
   var afterMaid=UI.leverageGoalHtml(item,pendingKey(item));`);
 assert.equal(run('inPerson.found'),true);
 assert.equal(run('after-before'),11);
 assert.match(run('initial'),new RegExp('id="intrigueChance"[^>]*>'+run('before')+'%'));
 assert.match(run('afterHtml'),new RegExp('id="intrigueChance"[^>]*>'+run('after')+'%'));
 assert.equal(run('assigned.queued'),true);
 assert.equal(run('waiting'),run('after'));
 assert.equal(run('stillWaiting'),run('after'));
 assert.equal(run('returned-after'),11);
 assert.match(run('afterMaid'),new RegExp('id="intrigueChance"[^>]*>'+run('returned')+'%'));
});
