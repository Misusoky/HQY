import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function file(){
  const f=fixture();
  f.run(`cleanStart();state.turn=16;
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    const [a,b,h]=palaceConsortIds(state).filter(courtAvailable);
    if(!h)throw Error('需在册当事人和经手人');
    for(const id of [a,b,h]){state.npcs[id].known=true;state.npcs[id].lifeArc??={}}
    state.npcLife={turn:state.turn,currents:[],news:[]};
    state.energy=80;state.protagonist.silver=60;state.chronicle=[];
    toast=UI.flashDeltas=UI.updateStatusbar=()=>{};
    const plan={pair:{a,b,w:h,reason:'争取主持讲学的机会'},move:'设局',stake:'谁先入席试讲',item:'女学花名册',
      why:'保住讲学的差事',act:'把对手填过的名次换到末页',sign:'朱印少了左下角',seen:'女学花名册到了案前。'};
    const launch=(p=plan)=>{
      const c=courtOpenPlan({turn:state.turn},p);courtMoveOutcome(c,p,0);return c;
    };
    const file=()=>courtCurrents().at(-1),read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const charge=c=>{c.traces[0].checked=true;c.moves.testify=true;c.claim={by:b,against:a,index:0}};
    const marks=()=>[state.npcs[a].lifeArc?.censures?.length||0,!!state.npcs[a].dead,!!state.npcs[b].dead,state.energy,state.protagonist.silver];
    const pass=()=>{state.turn++;tickCourtRivalCase()};
    const origin=(c=file())=>courtTraceOrigin(c,c.traces[0]);`);
  return f;
}

test('出手留原件、持有人与痕迹。取证、告发、读档、再看结案始终同一案，重复收束没有奖惩',()=>{
  const {run,json}=file();
  run("launch();read();const c=file();charge(c);const t=c.traces[0];settleCourtPlan(c)");
  assert.equal(run("origin()&&c.proven&&c.guilty===a"),true);
  const settled=json('[marks(),c.trail.length,c.trail.at(-1).proofKey]');
  assert.equal(settled.at(-1),'trace-0');
  assert.equal(settled[0][0],1);
  run('courtVerdict(c,t);settleCourtPlan(c);tickCourtConsequences(c);read();settleCourtPlan(file())');
  assert.deepEqual(json('[marks(),file().trail.length,file().trail.at(-1).proofKey]'),settled);
});

test('兼容旧卷确有原始出手记录的痕迹，亲验之前的传闻不作已核，呈词本身仍不能定罪',()=>{
  const {run,json}=file();
  run(`const old=launch();delete old.trail[0].traceOrigin;delete old.traces[0].caseId;read();
    const c=file(),t=c.traces[0];`);
  assert.equal(run('origin()&&courtEvidence(c,a)===t&&courtActions(c,b).includes("取证")'),true);
  assert.equal(run('courtActions(c,b).includes("告发")'),false);
  run('c.claim={by:b,against:a,index:0};settleCourtPlan(c)');
  assert.equal(run('c.proven'),false);
  assert.deepEqual(json('marks()'),[0,false,false,80,60]);
});

test('同号冲突、另案借痕、冒名指控、原件与原步骤不符，运行和读档均不能追责',()=>{
  const {run,json}=file();
  run(`const c=launch(),t=c.traces[0];charge(c);
    const baseline=JSON.stringify(state);
    const reset=()=>state=JSON.parse(baseline);
    const rule=()=>{const c=file();if(c.closed==null)settleCourtPlan(c);return [!c.guilty,!c.proven,!!c.closed,marks()]};`);
  for(const change of ["t.by=h","t.target=h","t.holder=a","t.index='0'","t.act='另一件'","t.turn--",
      "t.sign='空白文书'","t.sign=''","t.checked='true'","c.id='异案'","c.item='一封信'",
      "delete c.trail[0].traceOrigin","c.traces.push({...t})","c.traces.push(t)","c.trail[0].act='换一张原稿'",
      "c.claim.index=1","c.claim.by=h","c.claim.against=b","t.caseId='另一案'"]){
    for(const load of [false,true]){
      run(`reset();{const c=file(),t=c.traces[0];${change}};${load?'read()':''}`);
      const actual=json("rule()");
      assert.deepEqual(actual,[true,true,true,[0,false,false,80,60]],change+' reload='+load);
    }
  }
});

test('险情必须能指回原加害人和实际受害人，回包后换案、错人和重复推进不追加身故',()=>{
  const {run,json}=file();
  run(`const c=launch({...plan,move:'逼险',act:'强留对手在雪地久候，命人关闭廊门',sign:'当值门簿上留有两道改笔'});
    const before=JSON.stringify(state);
    const change=fn=>{state=JSON.parse(before);fn(file());pass();tickCourtConsequences(file());pass()};`);
  for(const alter of ["x.hazard.victim=h","x.hazard.by=h","x.hazard.index=2","x.traces[0].turn++","x.trail[0].by=h"]){
    run('change(x=>{'+alter+'})');
    assert.deepEqual(json('marks()'),[0,false,false,80,60]);
    assert.equal(run('!!file().closed&&!file().inquest'),true);
    assert.equal(run('file().trail.length'),2);
  }
});

function visit(){
  const f=file();
  f.run(`const c=launch(),r=c.trail[0];state.npcMeets={[h]:7};state.relationships[h]=85;
    r.heard=state.turn;
    const cue=courtPrivateCue(h,'',true),quote='我没见着原册。收件的姐姐倒说，那方红印的左下边像叫虫蛀了一口。';
    const report={npc:h,...courtTipRef(cue),quote,source:'say',stage:'done',effective:true,disclosed:true};
    const notes=[];
    Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(k,n,text){if(k==='sys'&&text!=='书房')notes.push(text)},quoteBubble(){},scrollChatEnd(){}});
    Object.assign(UI,{markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},showBusy(){},hideBusy(){},actResult(){},errCard(){}});
    const packet=(courtTip,details={})=>({scene:{state:'ongoing',who:h,where:'书房',courtTip,parts:[{type:'say',who:h,text:quote}],...details},
      _courtCue:cue,_courtVisit:true,_visitId:h,hasEvent:true,changes:[],narrative:'',statePatch:{}});
    const entries=()=>Object.values(state.npcs[h].activityByXun||{}).flat();
    const news=()=>entries().filter(x=>x.storyKey===c.id+'/trace-0');
    const lines=[{who:'me',listener:h,text:'那册子我心里一直犯嘀咕。'},{who:'npc',name:h,text:quote}];
    const talk=()=>sceneCtx={who:h,lines,cast:[h],courtTip:cue};
    const act={...report,kind:'courtTip',basis:'L1',line:'L2',target:'player'};
    const tell=(proof=act)=>settleDialogueRoles(state,{dialogueFacts:[proof]},sceneCtx,Game.sceneItemReviewRows(sceneCtx));`);
  return f;
}

test('私访开场本人可以换说法，同一件传闻按可见原话入档，不能兼报普通近况，读档不重听',()=>{
  const {run,json}=visit();
  const prompt=run('courtCueBrief(cue,true)');
  assert.match(prompt,/scene\.courtTip/);
  assert.match(prompt,/"firsthand":false/);
  assert.doesNotMatch(prompt,/说出「/);
  run(`Game.openScene(packet(report,{npcActivity:{speaker:h,who:h,quote,text:quote,scope:'ordinary',stage:'done',firsthand:true}}));
    Game.hearCourtVisit(cue,0,report);`);
  assert.deepEqual(json('[sceneCtx.courtCaseId,notes,news().length,news()[0]?.text,news()[0]?.proof]'),
    [run('c.id'),['近来 · 传闻'],1,run("npcLifeName(h)+'说，「'+quote+'」'"),false]);
  assert.equal(run("entries().some(x=>x.text===quote)"),false);
  run('sceneCtx.courtTip=null');
  assert.equal(run(`Game.witnessedNews(sceneCtx,Game.sceneItemReviewRows(sceneCtx),{...report,kind:'activity',line:'L1',
    scope:'ordinary',value:quote,target:h,firsthand:true})`),false);
  run('read();talk();Game.hearCourtVisit(cue,0,report)');
  assert.deepEqual(json('[!!courtPrivateCue(h,"",true),news().length,tell(),notes.length]'),[false,1,[],1]);
});

test('没有申报也不按原句猜，开场各类缺证、旁听、转述或已换人均不记私话',()=>{
  const {run,json}=visit();
  run(`Game.openScene(packet(undefined,{parts:[{type:'say',who:h,text:cue.row.tip.line}]}));
    Game.openScene(packet(report,{unverified:true}));
    Game.openScene({...packet(report),visitReception:'waiting'});
    for(const patch of [{caseId:'别案'},{npc:b},{target:a},{firsthand:true},{disclosed:false},{confirmed:false},
        {effective:false},{stage:'refused'},{source:'act'},{quote:quote.slice(0,-1)},{tipKey:'trace-1'}, {rumor:true}]){
      talk();Game.hearCourtVisit(cue,0,{...report,...patch});
    }
    for(const extra of [{cast:[h,b]},{wantWho:b},{banquet:{}},{pendingWork:{}},{envoy:h},{who:a},
      {lines:[...lines,lines[1]]},{lines:[{who:'npc',name:h,text:quote,evidence:[{type:'say',to:a,text:quote}]}]},
      {lines:[{...lines[1],unverified:true}]},{lines:[{...lines[1],closing:true}]}]){
      Object.assign(talk(),extra);Game.hearCourtVisit(cue,0,report);
    }
    talk();r.tip.line+='传来的新说法';Game.hearCourtVisit(cue,0,report);
    r.tip.proof=true;`);
  assert.deepEqual(json('[notes,news(),r.tip.heard,!!courtPrivateCue(h,"",true)]'),[[],[],null,false]);
});

test('逐轮复核同样要求知情人、同案和对应来源。亲验后才在原卷订正，不把同一段再次报成线索',()=>{
  const {run,json}=visit();
  run('talk()');
  for(const mistake of ['{firsthand:true}','{basis:"L2"}','{quote:"截取一句"}','{npc:a}','{line:"L3"}','{caseId:"旧案"}']){
    assert.deepEqual(json('tell({...act,...'+mistake+'})'),[]);
  }
  assert.deepEqual(json('tell()'),[{op:'receipt',text:'近来 · 传闻'}]);
  assert.deepEqual(json('tell()'),[]);
  run(`state.turn++;c.traces[0].checked=true;
    const tip=courtCaseTip(c,c.traces[0],true);
    courtBeat(c,'取证','取回原件','待核','重新核验',[h,b],{tip});
    read();const now=courtPrivateCue(h,'',true);
    const verified='今日上手翻了原册，的确是左下那一角没印全。';
    Object.assign(talk(),{courtTip:now,lines:[lines[0],{who:'npc',name:h,text:verified}]});`);
  assert.deepEqual(json('tell()'),[]);
  assert.deepEqual(json('tell({...act,firsthand:true,quote:verified})'),[{op:'receipt',text:'近来 · 已证实'}]);
  assert.deepEqual(json('[news().length,news()[0].proof,news()[0].earlier.includes(quote),news()[0].text.includes(verified)]'),[1,true,true,true]);
});
