import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function room(){
  const f=fixture();
  f.run(`cleanStart();phase='FOCUS_SELECT';state.energy=80;state.inventory=[];state.pending=[];
    const a='安嫔',b='荣嫔',maid='珠云';state.servantIds=[maid];state.protagonist.maids=[maid];
    for(const id of [a,b,maid]){
      state.npcs[id]={name:id,known:true,rank:id===maid?'宫女':rankWithGrade('嫔'),silver:8,lifeArc:{},profile:{traits:[]}};
      state.relationships[id]={type:'好感',value:43};
    }
    state.npcs[maid].servant={role:'maid',job:'贴身'};
    const posts=[],calls=[],reviewed=[],errors=[];
    let answer;
    const sentence='将三两银子交给安嫔，留她自己添置茶具。',receipt='安嫔将银子收好，向你道了谢。';
    const privatePlan='去见安嫔，先别让她知道我要查朱红笺的事，听听她怎么说。';
    const heard=(line=sentence)=>({kind:'act',request:line,reply:receipt,listener:a});
    const part=(extra={})=>({type:'act',who:a,text:receipt,to:'player',...extra});
    const scene=(order=heard(),parts=[part()],who=a)=>({orderHeard:order,who,state:'ongoing',parts,where:'花厅'});
    const start=(text=sentence,meeting=scene())=>{
      document.getElementById('focusText').value=text;
      answer={narrative:'你在花厅稍坐。',hasEvent:true,scene:meeting,focusWork:{kind:'宫务',quote:text},
        statePatch:{'protagonist.silver':0},dialogueFacts:[{kind:'silver',amount:3,payer:'player',target:a}]};
      Game.customFocus();
    };
    callModel=async (q,opts)=>{
      if(opts.expect==='dialogueReview'){
        reviewed.push(JSON.parse(opts.messages.at(-1).content));
        return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[],playerItemTransfers:[],payments:answer});
      }
      calls.push(q);return JSON.stringify(answer);
    };
    storyInk=()=>null;
    const inspect=async payments=>{
      const ctx=sceneCtx,rows=Game.sceneItemReviewRows(ctx),items=Game.sceneItemCandidates(ctx,rows);
      const entries=dialogueTaskEntries(state,ctx),p={statePatch:{},dialogueCheck:'action'};
      answer=payments;
      await Game.reviewDialogue(p,ctx,rows,entries,items,true);
      Game.settleSceneItemReview(p,ctx,items,rows);
      Game.dialogueTaskResult(p,entries,'',ctx,{review:rows});
    };
    const lines=()=>Game.sceneItemReviewRows(sceneCtx);
    const charge=(extra={})=>({status:'paid',basis:'L2',line:'L3',target:a,amount:3,gift:true,...extra});
    const balance=()=>[state.protagonist.silver,state.npcs[a].silver,state.npcs[maid].silver,state.energy,state.pending.length];
    const input=()=>lines().filter(row=>row.type==='player');
    Game.handleCallErr=e=>errors.push(e);Game.escapeStuck=()=>{throw Error('结算不应中断')};
    Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(...args){posts.push(args)},backHome(){},
      renderActChip(){},scrollChatEnd(){},renderSceneOpts(){},quoteBubble(){}});
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},syncGlobalBar(){},
      renderTurnCard(){},renderSheet(){},actResult(){},markHtml:t=>t});
    toast=schedulePalaceNotices=()=>{};`);
  async function enter(command='start()',change=''){
    f.run(command);
    await new Promise(resolve=>setImmediate(resolve));
    if(f.run('errors.length'))throw f.run('errors[0]');
    if(change)f.run(change);
    f.run("Game.incidentGo();Game.incidentGo()");
    assert.equal(f.run('phase'),'EVENT_CHOICE');
    assert.equal(f.run('calls.length'),1);
  }
  return {...f,enter};
}

test('行事进入当面对白，开场完整交付原文和本人动作供原复核一次入账，不在相见时预扣',async()=>{
  const {run,enter,json}=room();
  await enter();
  assert.match(run("calls[0]"),/orderHeard/);
  assert.deepEqual(json('input()'),[{type:'player',listener:'安嫔',text:'（'+run('sentence')+'）'}]);
  assert.equal(run("posts.filter(x=>x[0]==='me').length"),1);
  assert.equal(run('reviewed.length'),0);
  assert.deepEqual(json('balance()'),[30,8,8,60,0]);
  assert.equal(run("Game.sceneContextBlock().split(sentence).length-1"),1);
  assert.equal(run("Game.sceneContextBlock({review:true}).includes(sentence)"),false);
  assert.deepEqual(json('scenePlayerWords(sceneCtx)'),[]);
  await run('inspect([charge(),charge()])');
  assert.deepEqual(json('balance()'),[27,11,8,60,0]);
  await run('inspect([charge()])');
  assert.deepEqual(json('balance()'),[27,11,8,60,0]);
  assert.equal(run('state.dialogueReceipts.filter(r=>r.kind==="silver").length'),1);
});

test('开场代递只入在途单。原文与当前承接人对齐，复命只到原对象一次',async()=>{
  const {run,json,enter}=room();
  await enter(`const order='把三两银子交给珠云，托她明日带给安嫔。';
    start(order,scene({...heard(order),listener:maid,reply:'珠云收好封套。'},
      [part({who:maid,text:'珠云收好封套。'})],maid))`);
  assert.equal(run('input()[0].listener'),run('maid'));
  await run("inspect([charge({status:'held',carrier:maid,wait:1})])");
  assert.deepEqual(json('balance()'),[27,8,8,60,1]);
  run(`sceneCtx=null;state=normalizeState(JSON.parse(JSON.stringify(state)));state.turn++;
    const row=state.pending[0],quote='珠云复命，银子交到安嫔手里了。';
    const finish=()=>Game.finishProxyGift(row,{status:'received',narrative:quote,quote,id:row.id,
      carrier:maid,target:a,amount:3},{quiet:true})`);
  assert.equal(run('finish()'),true);
  assert.equal(run('finish()'),false);
  assert.deepEqual(json('balance()'),[27,11,8,60,0]);
});

test('原文仅作来意时不作为玩家证词，不进入复核、转场人物、旧标题和新历史',async()=>{
  const {run,json,enter}=room();
  await enter('start(privatePlan,scene(null,[part({type:"say",text:"进来坐坐吧。"})]))');
  assert.deepEqual(json('input()'),[]);
  assert.ok(run('Game.sceneContextBlock().includes(privatePlan)'));
  assert.ok(!run('Game.sceneContextBlock({review:true}).includes(privatePlan)'));
  assert.ok(!run('storyRecordKnown(state,history.at(-1),a)'));
  assert.equal(run("sceneCtx.wantWho=b;Game.sceneContextBlock().includes(privatePlan)"),false);
  run("sceneCtx.wantWho=null;sceneCtx=null;history.push({focus:'吩咐·'+privatePlan,knownTo:[a],turn:state.turn,narrative:'你在花厅稍坐。'})");
  assert.ok(!run("JSON.stringify(buildMessages('问安',{kind:'event',openingWho:a})).includes(privatePlan)"));
});

test('开场听者、引文、来源或人选失效，扮演不能伪造玩家授权',async()=>{
  for(const [order,parts,change] of [
    ['{...heard(),listener:b}'],['{...heard(),request:sentence.slice(0,6)}'],
    ['{...heard(),reply:"收好"}'],['heard()','[part({unverified:true})]'],
    ['heard()','[part({to:b})]'],['heard()','[part({type:"narr"})]'],
    ['heard()','[part({type:"quote"})]'],['heard()','[part({rumor:true})]'],
    ['heard()','[part()]','state.npcs[a]={...state.npcs[a]}'],
    ['heard()','[part()]','state.npcs[a].realName="另一人"']
  ]){
    const {run,json,enter}=room();
    await enter('start(sentence,scene('+order+','+(parts||'[part()]')+'))',change);
    assert.deepEqual(json('input()'),[],[order,parts,change].join('/'));
    assert.deepEqual(json('balance()'),[30,8,8,60,0]);
    assert.equal(run('reviewed.length'),0);
  }
});

test('真实收场按玩家实录与现有回执结一次，拒绝和结束前改口不扣款',async()=>{
  for(const status of ['paid','refused','cancelled']){
    const {run,json,enter}=room();
    await enter(status==='refused'?`const refusal='安嫔把手推了回去。';start(sentence,
      scene({...heard(),reply:refusal},[part({text:refusal})]))`:'start()');
    if(status==='cancelled')run("Game.recordLine('me','罢了，那银子先收回来。')");
    run(`const closing={narrative:'你与她道别。',hasEvent:true,scene:{who:a,state:'resolve'},
      dialogueCheck:'action',statePatch:{protagonist:{silver:40}}};
      const main=callModel;
      answer=[charge({status:'${status}'})];
      callModel=async (q,o)=>o.expect==='dialogueReview'?main(q,o):(calls.push(q),JSON.stringify(closing));`);
    const job=run('Game.sceneEnd()');
    run('Game.sceneEnd()');
    await job;
    if(run('errors.length'))throw run('errors[0]');
    assert.equal(run('calls.length'),2,status);
    assert.ok(run('reviewed.length')>=1);
    assert.deepEqual(json('balance()'),status==='paid'?[27,11,8,60,0]:[30,8,8,60,0],status);
    run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
    assert.deepEqual(json('balance()'),status==='paid'?[27,11,8,60,0]:[30,8,8,60,0],status);
  }
});

test('开场交物按原件和原听者核实。之后入囊同名物、物件变动或同称换人都不能顶替',async()=>{
  for(const change of ['','state.inventory[0]={...silk}',"silk.src='新收'","state.npcs[a]={...state.npcs[a]}"]){
    const {run,enter}=room();
    await enter(`const silk={name:'青罗帕',count:1,src:'母亲'},request='将青罗帕递给安嫔。',q='安嫔收了帕子。';
      state.inventory=[silk];start(request,scene({...heard(request),reply:q},[part({text:q})]))`);
    if(change)run(change);
    run(`callModel=async ()=>JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],payments:[],itemTransfers:[],
      playerItemTransfers:[{status:'accepted',id:'I1',item:'青罗帕',recipient:a,line:'L2',answerLine:'L3',count:1,gift:true,part:1}]})`);
    await run('inspect([])');
    assert.equal(run('state.inventory.length'),change?1:0,change);
  }
});

test('妙言拟稿仅为当前人参考来意，润色不夹带私下计划，拟好不提交',async()=>{
  const {run,node,enter}=room();
  await enter('start(privatePlan,scene(null))');
  run(`const drafts=[];callModel=async q=>{
    drafts.push(JSON.parse(q));return JSON.stringify({reply:'今儿可有空闲？'});
  }`);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(node('#chatInput').value,'今儿可有空闲？');
  assert.ok(run('drafts[0].未出口的来意.includes(privatePlan)'));
  await run("Game.makeMiaoyan('润色')");
  assert.equal(run('drafts[1].未出口的来意'),undefined);
  assert.equal(run("input().length"),0);
});

test('开场只问清用途、并未接钱。玩家亲自撤回后，即使旧授权再次上报也不能扣',async()=>{
  const {run,json,enter}=room();
  await enter(`const reply='这银子是做什么用的？';
    start(sentence,scene({...heard(),reply},[part({type:'say',text:reply})]))`);
  run("Game.recordLine('me','算了，先把封套收回去。')");
  await run('inspect([charge({status:"withdrawn",line:"L4",npc:a})])');
  assert.deepEqual(json('balance()'),[30,8,8,60,0]);
  assert.equal(run("dialogueStopped(sceneCtx,'silver',a,'L2',1)"),true);
  run("sceneCtx.lines.push({who:'npc',name:a,text:receipt,evidence:[part()]})");
  await run('inspect([charge({line:"L5"})])');
  assert.deepEqual(json('balance()'),[30,8,8,60,0]);
});
