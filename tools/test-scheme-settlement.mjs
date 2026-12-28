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

test('同旬两条旧暗流到期，只将一条转入宫务，另一条等下一旬，无强制戏',()=>{
  const {run}=fixture();
  run(`guardOn=()=>false;schemeHostReluctant=()=>false;sc.firedTurn=null;
    state.protagonist={attributes:{忌惮:15}};state.npcs={王贵妃:{name:'王贵妃'},周嫔:{name:'周嫔'}};
    const sc2={...sc,id:'s2',who:'周嫔'};
    state.schemes.push(sc2);schemeTick();schemeTick();`);
  assert.equal(run("adjudicateSchemes(xunSerial(state.time)).fire.length"),0);
  assert.equal(run("pendingResponse().id"),'s1');
  assert.equal(run('sc2.firedTurn'),null);
  assert.equal(run("resolveResponse(sc);state.turn++;schemeTick();pendingResponse().id"),'s2');
});
test('现场回应「嫔妾收回」可承接前一句指控，旁人和将来式不可代撤',()=>{
  const {run}=fixture();
  const line={who:'npc',name:'朱选侍',text:'（她退开半步，声音低了些）娘娘既这么说，嫔妾收回。只是听雨轩送来的匣，娘娘不查，旁人未必不查。'};
  const player={who:'me',text:'请管事当面把匣带走，朱选侍把对本宫的指控收回。'};
  run(`const p=${JSON.stringify(player)},n=${JSON.stringify(line)},m={who:'朱选侍'};`);
  assert.equal(run("schemeSettlementResult({schemeOutcome:'pending'},[p,n],null,m)"),'defuse');
  assert.equal(run("schemeSettlementResult({},[p,{...n,name:'内侍'}],null,m)"),'pending');
  assert.equal(run("schemeSettlementResult({},[p,{...n,text:'等我回去，嫔妾再收回。'}],null,m)"),'pending');
  assert.equal(run("schemeSettlementResult({},[p,{...n,text:'嫔妾不肯收回。'}],null,m)"),'pending');
  assert.equal(run("schemeSettlementResult({},[p,n,{...n,text:'嫔妾不会收回。'}],null,m)"),'pending');
});
test('拒绝替彩线案作证不挂账；无诏命且来人退下可移除相符旧任务',()=>{
  const {run}=fixture();
  run(`state.npcs.管事={name:'管事',rank:'内侍',known:true};
    state.pending=[{id:'ribbon',t:'听雨轩彩线账亏空',dialogueTask:{npc:'管事',actor:'npc',scope:'ordinary'},work:{who:'管事',due:16}},{id:'mail',t:'回家书'}];
    const p={statePatch:{'pending.add':[{title:'听雨轩彩线账续查'},{title:'给母亲送信'}]},
      taskUpdates:[{id:'T1',op:'done',result:'failed',stage:'withdrawn',line:'L1',source:'player'}]};
    sceneCtx={who:'管事',lines:[{who:'me',listener:'管事',text:'那两束彩线本宫没亲眼见过，不替听雨轩作证。今天不再查这一笔。'},
      {who:'npc',name:'管事',text:'奴才没奉诏命，这就回去回明。'}]};
    const rows=Game.sceneItemReviewRows(sceneCtx);
    guardDialoguePatch(p,sceneCtx);
    bindDialogueEvidence(p,rows);
    settleDialogueTasks(state,p,dialogueTaskEntries(state,sceneCtx),rows,sceneCtx);`);
  assert.equal(run("p.statePatch['pending.add']"),undefined);
  assert.equal(run("state.pending.map(x=>x.id).join()"),'mail');
  assert.equal(run("state.dialogueTaskClosed.length"),1);
  assert.equal(run("state.dialogueTaskClosed[0].id"),'ribbon');
  assert.equal(run("state.dialogueTaskClosed[0].stage"),'withdrawn');
});

test('真实裁决已经在场演出，收尾丢失标签或误标未定也不会翻案',()=>{
  const {run}=fixture();
  run(`var ruling={who:'npc',name:'皇帝',text:'王贵妃伪造证词，罪证确凿。'};
    var confession={who:'npc',name:'管事',text:'管事当众承认，奉王贵妃之命调包了步摇。'};
    var unsound={schemeOutcome:'pending'};`);
  assert.equal(run('schemeSettlementResult(unsound,[ruling],null,sc)'),'win');
  assert.equal(run('schemeSettlementResult(unsound,[confession],null,sc)'),'win');
  assert.equal(run('schemeSettlementResult(unsound,[{...ruling,who:"me"}],null,sc)'),'pending');
  assert.equal(run('schemeSettlementResult(unsound,[{...ruling,name:"宫人"}],null,sc)'),'pending');
  assert.equal(run('schemeSettlementResult(unsound,[{...ruling,text:"若王贵妃伪造证词，罪证确凿再定罪。"}],null,sc)'),'pending');
  assert.equal(run('schemeSettlementResult(unsound,[{...ruling,text:"朕查明你诬陷王贵妃，罪证确凿。"}],null,sc)'),'pending');
  run('sceneCtx.lines=[ruling];Game._sceneResolve({...unsound,narrative:"帝示意散去。"})');
  assert.equal(run('sc.result'),'win');
  assert.equal(run('state.plots[0].stage'),'已兑现');
});

test('状态处分不能冒充胜负，场景中传闻和请示不等于颁旨',()=>{
  const {run}=fixture();
  assert.equal(run('schemeContradictorySanction({scene:{parts:[{type:"say",who:"皇帝",text:"朕命王贵妃降为嫔。"}]}})'),true);
  assert.equal(run('schemeContradictorySanction({narrative:"她听说王贵妃已被赐死。"})'),false);
  assert.equal(run('schemeContradictorySanction({scene:{parts:[{type:"quote",text:"朕命王贵妃降为嫔。"}]}})'),false);
  assert.equal(run('schemeSettlementResult({schemeOutcome:"lose",schemeEvidence:"王贵妃当场被罚俸三个月"},[{who:"narr",text:"王贵妃当场被罚俸三个月"}],null,sc)'),'pending');
});

test('当众确认的胜负实际结算威势，只扣正确一方且用现有规则',()=>{
  const {run}=fixture();
  run(`state.protagonist={attributes:{忌惮:30}};
    state.npcs.王贵妃={name:'王贵妃',rank:'贵妃',fear:50};
    var lines=[{who:'npc',name:'皇帝',text:'王贵妃伪造证词，罪证确凿。'}];
    var result=schemeSettlementResult({schemeOutcome:'pending'},lines,null,sc);
    var change=settleIntrigueImpact({},lines,{attacker:'王贵妃',defender:'player',verifiedPublicLoss:schemeVisibleVerdict(lines,sc).publicLoss},result);`);
  assert.equal(run('result'),'win');
  assert.equal(run('state.npcs.王贵妃.fear'),42);
  assert.equal(run('state.protagonist.attributes.忌惮'),30);
  assert.match(run('change'),/王贵妃 忌惮 −8/);
});
