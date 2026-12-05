import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=k=>{if(!els.has(k))els.set(k,{innerHTML:'',style:{}});return els.get(k)};
  const ctx=vm.createContext({navigator:{},setTimeout(){},window:{addEventListener(){}},location:{search:''},document:{addEventListener(){},querySelector:get},localStorage:{getItem(){return null}},$:get,UI:{isEmperorId:()=>false},console,notes:[]});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['js/content.js','js/rules.js','js/game.js'])vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
  run(`state={turn:15,time:{year:7,month:12,xun:'上旬'},npcs:{},schemes:[],plots:[]};
    var sc={id:'s1',who:'王贵妃',methodName:'栽赃',stage:'发难',firedTurn:15,fireAt:xunSerial(state.time)};
    state.schemes.push(sc);state.plots.push({id:'s1',schemeId:'s1',stage:'进行中'});
    sceneCtx={who:'王贵妃',scheme:sc,lines:[]};
    Game.bubble=(kind,name,text)=>notes.push(text);Game.recordLine=(who,text)=>sceneCtx.lines.push({who,text});
    Game.sceneParts=()=>null;Game.sayNarrative=(text)=>notes.push(text);Game.recordSceneActivity=()=>{};Game.recordNpcRumor=()=>{};
    chronicleAdd=()=>{};npcMemoryAdd=()=>{};recordNpcActivity=()=>{};canonicalSceneWho=x=>x;
    settleGardenRapport=()=>{};finalize=(p)=>notes.push(p);
  `);
  return {run};
}

test('封匣退走不是揭穿；投骰、假关目及伪兑现不入账，未定的搁下而不是宣告输赢',()=>{
  const {run}=fixture();
  run(`sceneCtx.lines=[{who:'npc',text:'这支步摇是含凉殿领的，你可认得出？'},{who:'me',text:'（结束对话）'}];
    Game._sceneResolve({schemeOutcome:'win',schemeEvidence:'王贵妃命人把匣子照旧封好',narrative:'王贵妃命人把匣子照旧封好，带着管事退出了含凉殿。',mainBeat:'假关目',
      changes:['暗流结果：对方布置败露','书法 +1'],statePatch:{mainBeat:'假关目',plots:[{id:'s1',stage:'已兑现'}]}});
  `);
  assert.equal(run('sc.result'),'shelved');
  assert.equal(run('sc.done'),true);
  assert.equal(run('sc.resolvedTurn'),15);
  assert.equal(run('state.plots[0].stage'),'已作废');
  assert.equal(run('state.plots[0].latest'),null);
  assert.equal(run('adjudicateSchemes(xunSerial(state.time)+3).fire.length'),0);
  assert.equal(run('notes.at(-1).statePatch.plots.length'),0);
  assert.equal(run('notes.at(-1).statePatch.mainBeat'),undefined);
  assert.match(run("notes.filter(x=>typeof x==='string').join('|')"),/暗流结账.*未定胜负，暂且搁下/);
  assert.doesNotMatch(run('JSON.stringify(notes.at(-1).changes)'),/败露/);
});

test('早先已证实，最后只结束对话也能判赢；转述、假引文和收尾补证不能',()=>{
  const {run}=fixture();
  run(`var proof='管事当众承认，奉王贵妃之命调包了步摇';
    var win={schemeOutcome:'win',schemeEvidence:proof};
    var visible=[{who:'npc',text:proof},{who:'me',text:'（结束对话）'}];`);
  assert.equal(run('schemeSettlementResult(win,visible)'),'win');
  assert.equal(run('schemeSettlementResult(win,[{who:"quote",text:proof}])'),'pending');
  assert.equal(run("schemeSettlementResult({...win,narrative:proof},[])"),'pending');
  assert.equal(run("schemeSettlementResult(win,[{who:'npc',text:'如果日后能查到，'+proof}])"),'pending');
  assert.equal(run("schemeSettlementResult({schemeOutcome:'win',schemeEvidence:'并未'+proof},[{who:'narr',text:'并未'+proof}])"),'pending');
  run("sceneCtx.lines=visible;Game._sceneResolve({...win,narrative:'席上静了片刻。'});");
  assert.equal(run('sc.result'),'win');
  assert.equal(run('state.plots[0].stage'),'已兑现');
});

test('对方明确撤回或处罚确实执行时按已演结果；不会只按标签判输',()=>{
  const {run}=fixture();
  assert.equal(run("schemeSettlementResult({schemeOutcome:'defuse',schemeEvidence:'王贵妃撤回了指控',narrative:'王贵妃撤回了指控。'},[])"),'defuse');
  assert.equal(run("schemeSettlementResult({schemeOutcome:'lose',schemeEvidence:'你被当场罚俸三个月',narrative:'你被当场罚俸三个月。'},[])"),'lose');
  assert.equal(run("schemeSettlementResult({schemeOutcome:'lose',schemeEvidence:'若是上报，你会被当场罚俸',narrative:'若是上报，你会被当场罚俸。'},[])"),'pending');
  assert.equal(run("schemeSettlementResult({schemeOutcome:'draw',schemeEvidence:'管事已拦住搜宫',narrative:'管事已拦住搜宫。'},[])"),'draw');
});

test('实际收场请求保留全场早先的证据，不把结束按钮当主控的台词',()=>{
  const {run}=fixture();
  run(`phase='EVENT_CHOICE';Game._lastFocus='行事';guardOn=()=>false;craftQuestHint=()=>'';rankBrief=()=>'';
    npcSpyPrompt=()=>'';fmtTime=()=>'腊月上旬';Game.requestScene=(msg)=>notes.push(msg);
    sceneCtx.standalone=true;
    sceneCtx.lines=[{who:'npc',name:'管事',text:'管事当众承认，奉王贵妃之命调包了步摇'},
      ...Array.from({length:44},(_,i)=>({who:'npc',text:'第'+i+'段'}))];
    Game.sceneEnd();`);
  const msg=run('notes.at(-1)');
  assert.match(msg,/本场完整记录/);
  assert.match(msg,/承认，奉王贵妃之命调包了步摇/);
  assert.match(msg,/第43段/);
  assert.doesNotMatch(msg,/"text":"（结束对话）"/);
});

test('旧档已打过但没结论的普通暗流不在旬首重演，也不当漏办扣罚',()=>{
  const {run}=fixture();
  run(`sc.stage='布子';sc.result='pending';sc.pausedAt=xunSerial(state.time)-2;
    sc.fireAt=xunSerial(state.time);sc.firedTurn=null;guardOn=()=>false;`);
  assert.equal(run('adjudicateSchemes(xunSerial(state.time)).fire.length'),0);
  assert.equal(run('sc.result'),'shelved');
  assert.equal(run('sc.resolvedTurn'),13);
  assert.equal(run('state.plots[0].stage'),'已作废');
});

test('同一人另用本名也必须等冷却；命途暗流暂未定论仍保留续演',()=>{
  const {run}=fixture();
  run(`state.protagonist={rank:'妃'};
    state.npcs={王贵妃:{realName:'王玉',name:'王贵妃',rank:'贵妃'},周嫔:{rank:'嫔'}};
    state.relationships={王玉:{type:'仇恨',value:-60},周嫔:{type:'仇恨',value:-40}};
    schemeHostReluctant=()=>false;state.npcGoalCards={王玉:'求势'};
    sc.done=true;sc.result='shelved';sc.stage='已了';
    guardOn=()=>false;`);
  assert.equal(run("schemeHosts(state).some(x=>x.who==='王玉')"),false);
  assert.equal(run("schemeHosts(state).some(x=>x.who==='周嫔')"),true);
  assert.equal(run("state.turn=19;schemeHosts(state).some(x=>x.who==='王玉')"),true);
  run("sc.done=false;sc.mainLine=true;deferSchemeAfterScene(sc);");
  assert.equal(run('sc.result'),'pending');
  assert.equal(run('sc.fireAt-xunSerial(state.time)'),2);
  assert.equal(run('adjudicateSchemes(xunSerial(state.time)+2).fire.length'),1);
});

test('同旬两条到了，只有实际交给本场的一条进入强制戏，不吞掉另一条',()=>{
  const {run}=fixture();
  run(`guardOn=()=>false;schemeHostReluctant=()=>false;sc.firedTurn=null;
    const sc2={...sc,id:'s2',who:'周嫔'};
    state.schemes.push(sc2);`);
  assert.equal(run("adjudicateSchemes(xunSerial(state.time)).fire.map(s=>s.id).join(',')"),'s1');
  assert.equal(run('sc2.firedTurn'),null);
  assert.equal(run("sc.firedTurn=state.turn;adjudicateSchemes(xunSerial(state.time)).fire.map(s=>s.id).join(',')"),'s2');
});
