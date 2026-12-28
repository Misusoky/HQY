import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function court(){
  const f=fixture();
  f.run(`cleanStart();toast=schedulePalaceNotices=()=>{};
    const a='王贵妃',b='陈妃',c='郑常在',maid='灵芝',turn=18;
    state.turn=turn;state.time={year:2,month:4,xun:'下旬',era:'和熙'};state.energy=65;
    const now=xunSerial(state.time);
    const lady=(name,realName,rank,faction)=>({name,realName,known:true,rank:rankWithGrade(rank),fear:75,faction,profile:{traits:['谨慎']}});
    const one='芳华一系',two='明玉一系';
    state.npcs={皇帝:{rank:'皇帝',name:'皇帝',known:true},[a]:lady(a,'王和仪','贵妃',one),
      [b]:lady(b,'陈丹宜','妃',two),[c]:lady(c,'郑蕙','常在',one),[maid]:{name:maid,rank:'宫女',known:true}};
    state.relationships={皇帝:{type:'宠爱',value:8},[a]:{type:'仇恨',value:-60},[b]:{type:'好感',value:32},[c]:{type:'好感',value:15}};
    state.mainLine=null;state.world.factionLeaders=[];state.openingWoo=null;
    state.factions=[{name:one,leader:a,members:[c],attitude:'敌对',esc:1},{name:two,leader:b,members:[],attitude:'观望'}];
    state.schemes=[];state.pending=[];state.plots=[];state.plotMeta={graceTurn:1,npcVisitRollTurn:turn};
    state.npcLife={turn,news:[],slots:[]};state.schemeMeta={tickTurn:turn};
    const A=()=>state.factions.find(f=>f.name===one),B=()=>state.factions.find(f=>f.name===two);
    const schedule=()=>Object.assign(A(),{step:'借掌灯的事扣下画室支用',stepLine:'敌对',stepNow:now,
      lastMove:now,stepNext:'本旬画室的灯油仍未领到',stepGoal:'阻挠画室供给',notes:[{text:'先前那回挫败的风声'}]});
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const packet=(who=a)=>({hasEvent:true,narrative:'',changes:[],statePatch:{},
      scene:{who,where:'回廊',state:'ongoing',parts:[{who,type:'say',text:'画室的灯油，今日先别领了。'}]}});
    const quote='前番虽说落空，今日这笔支用我已经按下了。';
    const claim=(more={})=>({name:one,who:a,line:'L3',quote,outcome:'landed',...more});
    const errors=[],calls=[],answers=[],notes=[];
    callModel=async(msg,o)=>{
      if(o.expect==='dialogueReview')return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],payments:[],itemTransfers:[]});
      calls.push([msg,o]);if(!answers.length)throw Error('未提供模拟回应');
      return JSON.stringify(answers.shift())
    };
    Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(...x){notes.push(x)},quoteBubble(){},scrollChatEnd(){},
      handleCallErr(e){errors.push(e.stack)},errBackHome(){phase='FOCUS_SELECT'}});
    Object.assign(UI,{markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},updateStatusbar(){},renderTurnCard(){},
      showBusy(){},hideBusy(){},flashDeltas(){},actResult(){},errCard(x){errors.push(x)}});
    const rows=()=>[{type:'say',who:a,text:'画室的灯油，今日先别领了。'},{type:'player',listener:a,text:'请把话讲清楚。'},
      {type:'say',who:a,text:quote}];`);
  return f;
}

test('单次排期、重复调用、读档、跳过本旬。计划和含胜负字样的笔记都不算真实得手',()=>{
  const {run,json}=court();
  run('const picked=factionTick();const plan=JSON.stringify(picked);factionTick()');
  assert.equal(run('picked===A()&&JSON.stringify(A())===plan'),true);
  assert.deepEqual(json('factionHostileEvidence(A())'),{near:0,mid:0});
  run('schedule();reload();factionTick()');
  assert.equal(run('currentFactionMove(state)===A()'),true);
  assert.deepEqual(json('[A().stepNext,A().esc]'),['本旬画室的灯油仍未领到',1]);
  run("state.turn++;state.time.month++;factionTick()");
  assert.deepEqual(json("[A().step,A().esc,factionHostileEvidence(A()).near]"),['',1,0]);
  run("A().notes=[{text:'她已得手，众人私下都这么说'}];state.turn++;state.time.month++;factionTick()");
  assert.equal(run('A().esc'),1);
});

test('原步骤、实际说话人、原行、听者、转述、退场、情报知情范围均须对应，终态只结一次',()=>{
  for(const wrong of ["cl.name=two","cl.who=b","cl.line='L2'","cl.quote='今日这笔'","cl.outcome='yes'",
    "rs[2].to=b","rs[2].unverified=true","rs[2].rumor=true","rs[2].type='quote'","rs[2].type='narr'",
    "A().step='另一件事'","state.npcs[a].left=true","A().defunct=true","state.time.month++","reload()"]){
    const {run}=court();
    run("const ref=factionStepSnapshot(state,schedule()),cl=claim(),rs=rows();"+wrong);
    assert.equal(run('settleFactionMove(state,ref,cl,rs)'),false,wrong);
    assert.equal(run('A().esc'),1,wrong);
  }
  for(const [outcome,expected] of [['attempted',1],['foiled',0],['landed',2]]){
    const {run,json}=court();
    run("const ref=factionStepSnapshot(state,schedule()),cl=claim({outcome:'"+outcome+"'})");
    assert.equal(run('settleFactionMove(state,ref,cl,rows())'),true);
    assert.equal(run('settleFactionMove(state,ref,cl,rows())'),false);
    run('reload()');
    assert.deepEqual(json('[A().esc,A().step,factionHostileEvidence(A()).near]'),[expected,'',1]);
  }
});

test('旬首实录连到收场，主场排期不注入单独拜访，不擅领普通任务奖励',async()=>{
  const {run,json}=court();
  run("schedule();answers.push(packet());const work=Game._xunStartPop()");
  await run('work');
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('calls.length'),1);
  assert.match(run('calls[0][0]'),/本轮派系来意/);
  assert.equal(run("calls[0][0].split('借掌灯的事扣下画室支用').length"),2);
  assert.doesNotMatch(run("adjudicatePlots(true,{kind:'act',casualVisit:true}).text"),/按下画室|借掌灯|本旬有一派/);
  run("Game.incidentGo();Game.recordLine('me','请把话讲清楚。');sceneCtx.lines.push({who:'npc',name:a,text:quote});const balance=state.protagonist.points");
  assert.equal(run("Game.sceneItemReviewRows(sceneCtx)[2].text"),run('quote'));
  run("answers.push({scene:{state:'resolve'},narrative:'你走出回廊。',factionResult:claim()})");
  await run('Game.sceneEnd()');
  assert.deepEqual(json('errors'),[]);
  assert.match(run("JSON.stringify(calls[1][1].messages)"),/本场派系核验/);
  assert.deepEqual(json('[A().esc,A().step,state.energy,state.protagonist.points-balance]'),[2,'',65,0]);
});

test('玩家刚拒绝来客，不另派一系敲门。已定节宴不冒充受邀主场',()=>{
  for(const setup of ["state.plotMeta.npcVisitHit={id:b,reason:'来请安'}","state.time.month=5;state.time.xun='上旬';A().stepNow=xunSerial(state.time)"]){
    const {run,json}=court();
    run("schedule();let daily=0;Game.offerGateVisit=(who,yes)=>{yes(false);return true};Game._runNpcLife=()=>daily++;"+setup+";Game._xunStartPop()");
    assert.deepEqual(json('[daily,calls.length]'),[1,0]);
  }
});
