import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function visit(){
  const f=fixture();
  f.run(`cleanStart();
    const friend='周嫔',enemy='王贵妃';
    state.npcs={[friend]:{name:friend,realName:'周婉',rank:'从四品 嫔',known:true,profile:{traits:[]}},
      [enemy]:{name:enemy,realName:'王玉容',rank:'正二品 贵妃',known:true,fear:63,profile:{traits:[]}}};
    state.protagonist.rank='正六品 美人';state.turn=7;state.energy=63;
    state.relationships={[friend]:{type:'好感',value:47},[enemy]:{type:'仇恨',value:-40}};
    state.schemes=[];state.pending=[];state.plots=[];state.factions=[];state.npcLife={news:[]};
    state.servantIds=[];state.xunBook=null;state.courtCrisis={};state.inventory=[];state.spyLeverages=[];
    const sc={id:'sc-7-5',who:enemy,method:'allotment',severity:1,stage:'布子',clues:[]};
    state.schemes.push(sc);openResponse(sc);
    const aid=()=>pendingResponse()?.response.aid,odds=()=>responseOdds(pendingResponse()).counter;
    const issue=RESPONSE_CASES[sc.response.kind].title,title='这桩'+issue+'，能否请你代我呈辩？也劳你顺道问问新花茶几时有。';
    const reply='我替你递上去，花茶的事也替你问问。';
    const focus=(who=friend)=>{
      sceneCtx={who,visitId:who,cast:[who],lines:[{who:'npc',name:who,text:'请坐。'}],ledger:[],round:1,meta:{where:'花厅'}};
      phase='EVENT_CHOICE';
    };focus();
    const offer=()=>dialogueAidOptions(state,sceneCtx,sceneCtx.who);
    const help=(more={})=>({kind:'caseAid',npc:sceneCtx.who,effective:true,line:'L3',basis:'L2',part:1,ref:'A7',
      stage:offer()?.reply==='婉拒'?'refused':'done',action:offer()?.reply,...more});
    const speech=(text=reply)=>({dialogueCheck:'action',scene:{state:'ongoing',who:sceneCtx.who,
      parts:[{type:'say',who:sceneCtx.who,to:'player',text}]},narrative:'',statePatch:{},options:[]});
    const audit=(a=help(),more={})=>({dialogueFacts:a?[a]:[],taskUpdates:[],dialogueGifts:[],payments:[],itemTransfers:[],...more});
    const request=Game.requestScene,answers=[],calls=[],errors=[],messages=[];let response;
    Object.assign(Game,{requestScene(...args){return response=request.apply(this,args)},chatBusy(){},bubble(...v){messages.push(v)},
      renderSceneOpts(){},scrollChatEnd(){},handleCallErr(e){errors.push(e.stack)}});
    Object.assign(UI,{flashDeltas(){},closeSheet(){},renderSheet(){},updateStatusbar(){},renderTurnCard(){},goHome(){},markHtml:x=>x});
    toast=schedulePalaceNotices=()=>{};routedModelReady=()=>false;
    callModel=async(msg,opts)=>{
      calls.push({msg,expect:opts.expect,messages:opts.messages});
      if(!answers.length)throw new Error('没有额外模拟回包');
      return JSON.stringify(await answers.shift());
    };
    const send=(words=title)=>{Game.sceneRound(words);return response};
    const rows=()=>[{type:'say',who:sceneCtx.who,to:'player',text:'请坐。'},
      {type:'player',listener:sceneCtx.who,text:title},{type:'say',who:sceneCtx.who,to:'player',text:reply}];
    const settle=(v=help(),data=rows())=>{const result={dialogueFacts:[v]};
      bindDialogueEvidence(result,data);return settleDialogueRoles(state,result,sceneCtx,data)};
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const old=odds();`);
  return f;
}

test('拜访时自由求援与按钮按同一人同一案计成算。合在一起说的另一桩委托仍能单独成立',async()=>{
  const {run,json}=visit();
  const other=visit();
  const actual=other.run("askResponseAid(state,sc,friend)");
  assert.equal(actual.role,'代递申辩');
  await run(`const duty=(topic,part)=>({op:'accept',decision:'accepted',effective:true,nonSilver:true,basis:'L2',line:'L3',topic,part,scope:'inquiry',wait:2});
    answers.push(speech(),audit(help(),{taskUpdates:[duty('代递申辩',1),duty('查问新茶',2)]}));send()`);
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('calls.length'),2);
  assert.equal(run('calls[1].expect'),'dialogueReview');
  assert.equal(run('aid().length'),1);
  assert.deepEqual(json('[aid()[0].role,aid()[0].points,aid()[0].speech]'),[actual.role,actual.points,run('reply')]);
  assert.equal(run('odds()'),other.run('odds()'));
  assert.equal(run('state.pending.length'),1);
  assert.match(run('pendText(state.pending[0])'),/查问新茶/);
  assert.match(run("JSON.stringify(messages)"),/应对成算/);
  assert.equal(run("offer().asked"),true);
  assert.doesNotMatch(run("dialogueFactPrompt(state,sceneCtx)"),/应对成算|个百分点/);
  assert.doesNotMatch(run('JSON.stringify(offer())'),/王贵妃|王玉容|sc-7-5/);
  assert.match(run('calls[0].msg'),/caseAid\.title/);
  assert.match(run('calls[1].messages[0].content'),/kind:caseAid/);
  await run('Game.askCaseHelp(sc.id)');
  run('settle();reload();settle()');
  assert.equal(run('aid().length'),1);
  assert.equal(run('odds()'),other.run('odds()'));
  assert.equal(run('state.pending.length'),1);
});

test('先问按钮再追问，或改用别名、当面换人，不再加成。涉案本人可以明确拒绝',async()=>{
  const {run,json}=visit();
  await run('Game.askCaseHelp(sc.id)');
  const total=run('odds()');
  assert.ok(total>run('old'));
  run("settle();sceneCtx.who='周婉';settle();sceneCtx.who=enemy;settle()");
  assert.equal(run('aid().length'),1);
  assert.equal(run('offer()'),undefined);
  run('focus(enemy)');
  assert.equal(run('offer().reply'),'婉拒');
  await run("answers.push(speech('我不会替你出面。'),audit());send()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('aid().length'),2);
  assert.deepEqual(json('[aid()[1].id,aid()[1].role,aid()[1].points,odds()]'),['王贵妃','婉拒',0,total]);
  assert.equal(run('state.pending.length'),0);
});

test('只打听、未决定、撤回、原案错位和无效引用均不替本人作保',()=>{
  for(const change of [
    "v.stage='withdrawn'","v.stage='proposed'","v.action='出面作保'","v.stage='refused'","v.effective=false",
    "v.ref='A6'","v.line='L1'","v.basis='L3'","v.part=0","v.npc=enemy","data[2].to=enemy",
    "data[1].listener=enemy","data[2].who=enemy","data[2].rumor=true","data[2].type='act'",
    "sceneCtx.departed=[friend]","sceneCtx.incense={who:friend,remaining:1}","sceneCtx.visitId=enemy",
    "sceneCtx.wantWho=enemy","state.turn++","sc.done=true","state.npcs[friend].left=true"
  ]){
    const {run}=visit();
    run(`const v=help(),data=rows();${change};settle(v,data)`);
    assert.equal(run('sc.response.aid.length'),0,change);
  }
});

test('不拿主叙事的自动表态结算。复核无决定或同一行自相矛盾不占用次数',async()=>{
  for(const decision of ['audit(null)','audit(null,{dialogueFacts:[help(),help({stage:"refused",action:"婉拒"})]})']){
    const {run,json}=visit();
    await run(`answers.push({...speech('这件事我先听听。'),dialogueFacts:[help()]},${decision});send('你听到的是哪一宗？')`);
    assert.deepEqual(json('errors'),[]);
    assert.equal(run('aid().length'),0);
    assert.equal(run('offer().asked'),false);
  }
});

test('复核期间案卷替换、资格变化或读档，迟回包不能改新卷或原卷',async()=>{
  for(const change of [
    "state.schemes=[JSON.parse(JSON.stringify(sc))]","sc.response={...sc.response}",
    "state.relationships[friend].value=-40","reload()","sc.done=true","sceneCtx.who=enemy"
  ]){
    const {run,json}=visit();
    const pending=run(`let resume;const grant=audit();answers.push(speech(),new Promise(r=>resume=r));send()`);
    await new Promise(r=>setImmediate(r));
    assert.equal(run('calls.length'),2);
    run(change+';resume(grant)');
    await pending;
    assert.deepEqual(json('errors'),[]);
    assert.equal(run("sc.response.aid.length+state.schemes[0].response.aid.length"),0,change);
  }
});
