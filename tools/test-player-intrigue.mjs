import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=k=>{if(!els.has(k))els.set(k,{innerHTML:'',style:{},classList:{add(){},remove(){}}});return els.get(k)};
  const cx=vm.createContext({navigator:{},setTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'file:'},document:{addEventListener(){},querySelector:get},localStorage:{getItem(){return null}},$:get,UI:{updateStatusbar(){},isEmperorId:()=>false},console,notes:[]});
  const run=s=>vm.runInContext(s,cx);
  for(const f of ['js/content.js','js/rules.js','js/game.js'])vm.runInContext(readFileSync(f,'utf8'),cx,{filename:f});
  run(`state={turn:6,time:{year:1,month:4,xun:'上旬'},protagonist:{name:'闻人令仪',rankEpithet:'宁'},npcs:{王贵妃:{name:'王贵妃',known:true,spy:{active:true,since:4}}},schemes:[],plots:[],pending:[]};
    Game.bubble=(_k,_n,text)=>notes.push(text);chronicleAdd=t=>notes.push(t);logXunAction=()=>{};
    syncActionState=()=>{};var deductions=[];globalThis.applyIntrigueFearLoss=(_s,id,n)=>{deductions.push([id,n]);return n};
  `);
  return {run,get};
}
const fact='眼线亲见王贵妃私下递话，托宋嬷嬷替她妹妹留任。';
const goal='让王贵妃撤回对晚晴的指控';
test('每个活跃眼线满三旬才可把真实回报变成持久待办，重复和传闻不计',()=>{
  const {run}=fixture();
  assert.equal(run(`createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)})`),null);
  run('state.turn=7');
  assert.equal(run("createSpyLeverage(state,'王贵妃','听说她托嬷嬷给亲眷求情。')"),null);
  assert.match(run(`createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)}).t`),/^把柄·王贵妃/);
  run("state.pending=normalizePending(state.pending,state.turn)");
  assert.equal(run('state.pending[0].spyLeverage.fact'),fact);
  run("applyPendingPatch({remove:[{id:state.pending[0].id}]})");
  assert.equal(run('state.pending.length'),1);
  run('state.turn=9');
  assert.equal(run("createSpyLeverage(state,'王贵妃','她私下扣下了亲眷的出宫回文。')"),null);
  run('state.turn=10');
  assert.equal(run(`createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)})`),null);
  assert.ok(run("createSpyLeverage(state,'王贵妃','她私下扣下了亲眷的出宫回文。')"));
  assert.equal(run('state.pending.length'),2);
});

function putLead(run){
  run(`state.turn=7;var lead=createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)});
    lead.spyLeverage.goal=${JSON.stringify(goal)};
    sceneCtx={who:'王贵妃',intrigue:{key:pendingKey(lead),npc:'王贵妃',goal:lead.spyLeverage.goal,fact:lead.spyLeverage.fact},lines:[]};`);
}
test('玩家主动布局私下办成只结原待办，不掉派系实力',()=>{
  const {run}=fixture();putLead(run);
  run(`var proof='本宫撤回对晚晴的指控';sceneCtx.lines=[{who:'npc',text:proof}];Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:proof},sceneCtx.lines);`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('deductions.length'),0);
  assert.ok(run("notes.some(x=>x==='布局得手')"));
});
test('没有真让步仍未了，更新原条并固定目标；反击牵涉公开失势才扣忌惮',()=>{
  const {run}=fixture();putLead(run);
  run(`var quit='王贵妃只说改日再议';sceneCtx.lines=[{who:'npc',text:quit}];
    Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:quit,narrative:quit},sceneCtx.lines);`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].spyLeverage.goal'),goal);
  assert.match(run('state.pending[0].note'),/没定论/);
  assert.equal(run('deductions.length'),0);
  run(`sceneCtx.intrigue.settled=false;var proof='管事当场揭穿你在布局';var impact='皇后不再替你作保';
    sceneCtx.lines=[{who:'npc',text:proof},{who:'narr',text:impact}];
    Game.finishPlayerIntrigue({schemeOutcome:'lose',schemeEvidence:proof,schemeImpactSide:'attacker',schemeImpactEvidence:impact},sceneCtx.lines);`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('JSON.stringify(deductions)'),JSON.stringify([['player',8]]));
});
test('NPC 发难和玩家布局用同一公开失势判断：不能替证据中未指名的另一方扣分',()=>{
  const {run}=fixture();
  run(`var label='皇后不再替王贵妃作保';var rows=[{who:'narr',text:label}];
    var proof={schemeImpactSide:'attacker',schemeImpactEvidence:label};var roles={attacker:'王贵妃',defender:'player'};`);
  assert.equal(run("settleIntrigueImpact(proof,rows,roles,'pending')"),'');
  assert.equal(run("settleIntrigueImpact({...proof,schemeImpactSide:'defender'},rows,roles,'win')"),'');
  assert.match(run("settleIntrigueImpact(proof,rows,roles,'win')"),/王贵妃 忌惮/);
  assert.equal(run('JSON.stringify(deductions)'),JSON.stringify([['王贵妃',8]]));
});

test('点布局只调用一次生成开场，锁定目标，忽略开场顺手发的奖励',async()=>{
  const {run}=fixture();
  run(`state.turn=7;var lead=createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)});
    phase='FOCUS_SELECT';npcLifeEligible=()=>true;MAX_OUTPUT_TOKENS=500;
    UI.showBusy=()=>{};UI.hideBusy=()=>{};UI.closeSheet=()=>{};
    buildSceneSystem=()=> 'fixture';parsePayload=JSON.parse;
    globalThis.callModel=async (prompt,opts)=>{notes.push([prompt,opts.noRetry]);return JSON.stringify({hasEvent:true,scene:{line:'你有何事？'},statePatch:{silver:1000},changes:['赏银']})};
    Game.openScene=(p,local)=>notes.push({p,local});`);
  await run(`Game.pendingIntrigue(pendingKey(lead),${JSON.stringify(goal)})`);
  assert.equal(run('lead.spyLeverage.goal'),goal);
  assert.equal(run('notes.filter(Array.isArray).length'),1);
  assert.match(run('notes[0][0]'),/不.{0,3}替她提条件|不能替她提条件/);
  assert.equal(run('notes[0][1]'),true);
  assert.equal(run('Object.keys(notes[1].p.statePatch).length'),0);
  assert.equal(run('notes[1].local.intrigue.npc'),'王贵妃');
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

test('旧布局固定目标照旧，新布局能选预设、也能选自己定',()=>{
  const {run,get}=fixture();
  run(readFileSync('js/ui.js','utf8'));
  run(`state.turn=7;const lead=createSpyLeverage(state,'王贵妃',${JSON.stringify(fact)});`);
  assert.match(run("UI.sheetPendingDetail(pendingKey(lead))"),/给她点难堪[\s\S]*逼她当面让一步[\s\S]*自己定/);
  get('input[name="intrigueGoalChoice"]:checked').value='0';
  assert.equal(run('UI.pendingIntrigueGoal()'),'给她点难堪');
  get('input[name="intrigueGoalChoice"]:checked').value='custom';
  get('#intrigueGoal').value='让她把那封信还给我';
  assert.equal(run('UI.pendingIntrigueGoal()'),'让她把那封信还给我');
  run("lead.spyLeverage.goal='之前选的目标'");
  assert.doesNotMatch(run("UI.sheetPendingDetail(pendingKey(lead))"),/type="radio"/);
});
