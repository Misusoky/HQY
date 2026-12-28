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
    Object.assign(UI,{goHome(){},markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},updateStatusbar(){},renderTurnCard(){},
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

function sides(){
  const f=court();
  f.run(`const claimId='p-rivalry-'+now;
    state.relationships[a]={type:'好感',value:35};
    const p={id:claimId,line:'支线',title:'领绢争执',stage:'进行中',earliest:now,latest:null,rumor:true,touch:now,
      note:'有人在值房听说两人先后领过同批绢。',rivalry:{a:one,b:two,sideA:a,sideB:b,cause:'春绢的交割'}};
    state.plots.push(p);
    const opening=(who=a)=>{const m=packet(who);m.scene.parts.push({type:'say',who:who===a?b:a,text:'也请听我说一句。'});
      m.statePatch={relationships:{[a]:100,[b]:99},'protagonist.silver':900,'protagonist.attributes.忌惮':99};
      return m};
    const final=(outcome='helpB')=>({narrative:'你踏出值房。',scene:{state:'resolve'},
      rivalryResult:{id:claimId,outcome,through:'L4',a:{basis:'L4',line:'L5'},b:{basis:'L4',line:'L6'}},
      statePatch:{plots:[{id:p.id,stage:'已兑现',evidence:'罢了。'}],relationships:{[a]:90,[b]:80}}});
    const actions=()=>{
      Game.recordLine('me','我本想向着王贵妃。');
      Game.recordLine('me','看清两处凭据，我愿替陈妃作证。');
      const reply={listeners:[a,b],parts:[{type:'say',who:a,text:'罢了。'},{type:'say',who:b,text:'有你作证，我领情。'}]};
      Game.dialogueAudience(sceneCtx,reply,reply.parts);
      Game.sayParts(reply.parts);
    };
    const watch=()=>[p.stage,state.energy,relNumOf(a),relNumOf(b),state.protagonist.points,state.protagonist.silver];
    const start=()=>{answers.push(opening());return Game.intervene(claimId,'a')};`);
  return f;
}
test('两派互斗先问的一方与最后实际相助的一方可以不同，收场按原行和最终态度结一次',async()=>{
  const {run,json}=sides();
  const original=json('watch()');
  const html=run('UI.sheetPlotDetail(claimId)');
  assert.equal((html.match(/15 精力/g)||[]).length,2);
  const first=run('start()');
  run("Game.intervene(claimId,'b')");
  assert.deepEqual(json('watch()'),original);
  await first;
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('calls.length'),1);
  assert.deepEqual(json('watch()'),['进行中',50,...original.slice(2)]);
  assert.doesNotMatch(run('calls[0][0]'),/当场领情|替她对付/);
  run('Game.incidentGo();actions();answers.push(final())');
  assert.deepEqual(json("Game.sceneItemReviewRows(sceneCtx).map(r=>r.type)"),['say','say','player','player','say','say']);
  await run('Game.sceneEnd()');
  assert.deepEqual(json('errors'),[]);
  assert.match(run("JSON.stringify(calls[1][1].messages)"),/rivalryResult/);
  const [status,energy,x,y,points,money]=json('watch()');
  assert.equal(status,'已兑现');
  assert.equal(energy,50);
  assert.ok(x>=25&&x<=29,x);
  assert.ok(y>=42&&y<=47,y);
  assert.deepEqual([points,money],original.slice(4));
  run("Game.retry();reload();Game.sceneDone();Game.intervene(claimId,'a')");
  assert.deepEqual(json('[state.plots.find(v=>v.id===claimId).stage,state.energy,relNumOf(a),relNumOf(b),calls.length]'),[status,50,x,y,2]);
});

test('点选、改口、收场提示和单边知情不能代替双方见证。劝和也要双方应允',async()=>{
  for(const change of ["q.outcome='refused'","q.outcome='withdrawn'","q.outcome='suggested'","q.id='旧事'",
    "q.through='L3'","q.a.line='L6'","q.b.basis='L3'","q.a.line='L1'","sceneCtx.lines[3].listeners=[a]",
    "sceneCtx.lines[4].rumor=true","sceneCtx.lines[5].unverified=true","sceneCtx.lines[5].who='quote'",
    "Game.recordLine('me','作证一事先算了。')","state.npcs[b].left=true","p.rivalry={...p.rivalry}","A().leader=c",
    "B().defunct=true","state.turn++","reload()"]){
    const {run,json}=sides();
    run('const ref=rivalryMeeting(state,p,"a");const q=final().rivalryResult;sceneCtx={who:a,cast:[a,b],lines:[{who:"npc",name:a,text:"怎么了？"},{who:"npc",name:b,text:"请讲。"}]};actions();'+change);
    assert.equal(run('applyIntervention(ref,q,Game.sceneItemReviewRows(sceneCtx))'),null,change);
    assert.deepEqual(json('watch().slice(0,4)'),['进行中',65,35,32],change);
  }
  for(const outcome of ['peace','withdrawn']){
    const {run,json}=sides();
    await run('start()');
    run(`Game.incidentGo();Game.recordLine('me','我来打听一下。');Game.recordLine('me','可愿就此说开？');
      const r={listeners:[a,b],parts:[{type:'say',who:a,text:'我愿意。'},{type:'say',who:b,text:'好。'}]};
      Game.dialogueAudience(sceneCtx,r,r.parts);Game.sayParts(r.parts);answers.push(final('${outcome}'))`);
    await run('Game.sceneEnd()');
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('watch().slice(0,4)'),[outcome==='peace'?'已兑现':'进行中',50,35,32]);
  }
});

test('争执会面的精力仅在选定本人真实出现后扣，原物、原人和原期限在重试时重验',async()=>{
  for(const setup of ["state.energy=14","state.npcs[a]={...state.npcs[a]}","state.npcs[b].dead=true",
    "p.stage='已作废'","B().leader=c","state.plots=[{...p}]","state.turn++","cancelInFlight()","state=normalizeState(JSON.parse(JSON.stringify(state)))",
    "wrong","quote","none"]){
    const {run}=sides();
    run(`let respond;callModel=()=>new Promise(resolve=>respond=v=>resolve(JSON.stringify(v)));
      const ready=Game.intervene(claimId,'a')`);
    if(!['wrong','quote','none'].includes(setup))run(setup);
    run(setup==='wrong'?'respond(packet(b))':setup==='quote'?"{const v=packet();v.scene.parts[0].type='quote';respond(v)}":
      setup==='none'?"respond({narrative:'今日没见到人。'})":"respond(opening())");
    await run('ready');
    assert.equal(run('state.energy'),setup==='state.energy=14'?14:65,setup);
  }
  const {run,json}=sides();
  await run("Game.intervene(claimId,'b')");
  assert.deepEqual(json('[state.energy,calls.length,errors.length]'),[65,1,1]);
  await run("B().defunct=true;Game.retry()");
  assert.deepEqual(json('[state.energy,calls.length]'),[65,1]);
});

test('互斗按传闻自然过期，普通剧情不得冒办、重开、延期或越级领奖。任一派瓦解则销案',()=>{
  const {run,json}=sides();
  run(`const before=state.protagonist.points;
    const done={id:claimId,stage:'已兑现',evidence:'原案结束。'};
    applyPatch({plots:[done]});state.plots=mergePlots(state.plots,[{...done,stage:'已作废'}],now)`);
  assert.deepEqual(json('[p.stage,state.protagonist.points-before]'),['进行中',0]);
  assert.equal(run("plotChangesFor({narrative:'原案结束。',statePatch:{plots:[done]}}).length"),0);
  run("state.time.month+=3;const adj=adjudicatePlots(true)");
  assert.equal(run("adj.stale.length+plotUrgency().stale.length"),0);
  assert.equal(run("plotBucketOf(p)"),'rumor');
  run("state.time.month++;autoExpireStalePlots(adj)");
  assert.equal(run('p.stage'),'已作废');
  const other=sides();
  other.run('retireFaction(state,B())');
  assert.equal(other.run('p.stage'),'已作废');
});
