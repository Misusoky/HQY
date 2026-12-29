// node --require ./tools/dialogue-no-network.cjs --test tools/test-chamber-romance.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const scripts=['content','rules','social-visits','storage','model','ui','game'].map(file=>
  new vm.Script(readFileSync('js/'+file+'.js','utf8'),{filename:'js/'+file+'.js'}));
function fixture(){
  const store=new Map(),elements=new Map(),calls=[],answers=[];
  const get=key=>{
    if(!elements.has(key))elements.set(key,{style:{},value:'',classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return elements.get(key);
  };
  const context=vm.createContext({console,AbortController,TextDecoder,clearTimeout,setTimeout(){},queueMicrotask(){},
    window:{addEventListener(){}},location:{search:''},navigator:{},
    document:{querySelector:get,querySelectorAll:()=>[],addEventListener(){},documentElement:{dataset:{}}},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  for(const script of scripts)script.runInContext(context);
  const run=src=>vm.runInContext(src,context);
  const read=src=>JSON.parse(run('JSON.stringify('+src+')'));
  context.fake=async(_,opts)=>{
    calls.push(opts);
    const next=answers.shift();
    if(!next)throw Error('离线无回包');
    return JSON.stringify(await (typeof next==='function'?next(opts):next));
  };
  run("let seed=152;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)");
  run("state=normalizeState(buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',attributes:{体质:60,忌惮:12},skills:{琴:20},silver:60,emperorPersona:EMP_PRESETS[1].text}).state)");
  run("delete state.tutorialOpening;phase='FOCUS_SELECT';state.turn=20;state.pregnancy=null;state.energy=65;state.postpartumUntil=0;history=[]");
  run("state.relationships[emperorKey()].value=52;state.emperor.intimacy=46;state.emperor.privateMood='还在犹豫要不要赔礼';state.emperor.memories=[{xun:'上旬',type:'分歧',open:true,text:'你等到夜深，他未赴约。'}]");
  run("callModel=fake;UI.flashDeltas=UI.updateStatusbar=UI.syncGlobalBar=UI.closeSheet=()=>{};UI.markHtml=s=>s;toast=()=>{}");
  run("Game.bubble=Game.chatBusy=Game.setChatBg=Game.scrollChatEnd=Game.backHome=Game.renderActChip=()=>{};Game.renderSceneOpts=()=>{phase='EVENT_CHOICE';$('#chatInput').value=''}");
  run("Game.finishXun=()=>{state.turn++;phase='FOCUS_SELECT';saveXunStart()};Game.homeLocation=()=>'桂宫';const n=()=>chamberCurrent();let marks=0,rolls=0;rankBreakRoll=()=>{marks++;return true};conceptionChance=()=>{rolls++;return 1}");
  run("saveXunStart(); const summon=()=>{state.nightForce=state.turn;const v=resolveNight(state.turn);Game.resumeChamber(v);Game.saveChamber();saveActionProgress(false,'chamber');return v}");
  run("const reload=()=>{cancelInFlight();sceneCtx=null;state=normalizeState(loadCurrent().state);if(n())Game.resumeChamber(n())};const step=()=>n().step;const choose=x=>Game.chamberAnswer(x,step())");
  const open=async (fields={})=>{
    answers.push(speech('朕还想着前次那盘棋。',fields));
    await run('summon();Game.openChamberScene()');
    assert.equal(run("n()?.phase"),'together');
    assert.match(run('n().lines.at(-1).text'),/那盘棋/);
  };
  const say=async(text,reply)=>{
    answers.push(reply);
    await run('Game.sceneRound('+JSON.stringify(text)+')');
  };
  return {run,read,get,open,say,calls,answers,context};
}
function speech(text,fields={},more={}){
  const chamber={phase:'together',action:'none',player:'none',emperor:'none',mood:'想赔礼又怕唐突',
    actions:['hand','hug','share'],...fields};
  return {narrative:'',scene:{who:'皇帝',state:chamber.phase==='morning'?'resolve':'ongoing',
    parts:[{who:'皇帝',type:'say',text}],chamber},...more};
}
const invite=action=>({action,player:'none',emperor:'invite'});
const accepts=action=>({action,player:'request',emperor:'accept'});
const morning=(outcome,bond,patch)=>speech('天亮了，朕记着你昨夜的话。',{phase:'morning',outcome,bond,actions:[]},{statePatch:patch});

test('未成年人、缺龄、矛盾年龄与不适宜的状态一律不能靠传召道具绕开',()=>{
  const {run}=fixture();
  assert.equal(run("crRollAll();Object.hasOwn(cr,'age')"),false);
  run('const original=JSON.stringify(state)');
  for(const change of ['state.protagonist.age=17','delete state.protagonist.age','state.protagonist.age=true',
    'state.world.emperor.age=17','delete state.world.emperor.age','state.npcs.皇帝.age=15','state.npcs[state.world.emperor.name]={age:16}',
    'state.protagonist.attributes.体质=29','state.postpartumUntil=21','state.emperor.absence={reason:"外出"}',
    'state.pregnancy={startTurn:19,confirmed:true,month:1,dueTurn:39}']){
    run('state=JSON.parse(original);'+change+';state.nightForce=state.turn');
    assert.notEqual(run('resolveNight(state.turn).kind'),'me',change);
    assert.equal(run('n()'),null,change);
    assert.equal(run('rolls'),0,change);
  }
  run("state=JSON.parse(original);state.protagonist.age=17;state.npcs.皇帝.age=16;applyPatch({'protagonist.age':19,protagonist:{age:23},'world.emperor.age':25});applyDossier([{npc:'皇帝',age:25}])");
  assert.equal(run('state.protagonist.age'),17);
  assert.equal(run('state.npcs.皇帝.age'),16);
  assert.equal(run("const other=Object.keys(state.npcs).find(id=>nightNpcEligible(id,state.npcs[id]))||'宫人';nightNpcEligible(other,{age:16})"),false);
  run('state=JSON.parse(original);state.protagonist.age="18";state.world.emperor.age=18');
  assert.equal(run('nightSummonAllowed()'),true);
});

test('传召锁在当旬，起因、真实关系、私下记忆、两种寝殿动线入模，不把夜话写入普通存档摘要',async()=>{
  for(const visit of [false,true]){
    const {run,read,open,calls}=fixture();
    run('Math.random=()=>'+(visit?'0.75':'0.25'));
    await open();
    const prompt=calls[0].messages[0].content;
    const info=JSON.parse(prompt.split('【本场信息】\n')[1]);
    assert.equal(info.location,visit?run('state.world.residence'):'养心殿');
    assert.equal(info.when,'入夜');
    assert.equal(info.time,run('fmtTime()'));
    assert.match(info.reason,/传召/);
    assert.doesNotMatch(info.reason,/承恩香/);
    assert.match(info.route,visit?/驾临/:/奉召/);
    assert.equal(info.emperor.relationship.favor,52);
    assert.equal(info.emperor.relationship.inti,46);
    assert.match(prompt,/你等到夜深/);
    assert.match(prompt,/还在犹豫要不要赔礼/);
    assert.equal(info.emperor.persona,run('emperorPersonaText(state)'));
    assert.equal(run('resolveNight(20)===n()'),true);
    assert.deepEqual(read('[state.turn,state.bedchamber.seq,mlFavor(state),mlIntimacy(state),marks,rolls]'),[20,0,52,46,0,0]);
    assert.doesNotMatch(run("JSON.stringify(compactState(state,'拜访').bedchamber)"),/赔礼|那盘棋|actions|active/);
    assert.equal(run("loadCurrent().xunStart.state.turn"),20);
    run('Game.advanceXun();Game.sceneDone();Game._sceneResolve({statePatch:{"emperor.intimacy":3}})');
    assert.equal(run('state.turn'),20);
    assert.equal(run('mlIntimacy(state)'),46);
  }
});

test('语义来自结构化回话。同一字句可是转述或请求，最终仍要本人确认，迟疑和撤回立即生效',async()=>{
  const {run,read,open,say,get}=fixture();
  await open();
  const phrase='他问：“你愿意牵手吗？”';
  await say(phrase,speech('那人后来怎么答的？'));
  assert.equal(run('chamberOffer(n())'),null);
  await say(phrase,speech('朕愿意。',accepts('hand')));
  assert.equal(run('chamberOffer(n()).action'),'hand');
  assert.equal(run('n().events.length'),0);
  get('#chatInput').value='且慢。';
  await run("choose('accept')");
  assert.equal(run('n().events.length'),0);
  get('#chatInput').value='';
  run("const old=step();choose('hesitate');Game.chamberAnswer('accept',old)");
  assert.equal(run('n().distance'),'player');
  await say('风又起了。',speech('那再亲近一点？',invite('hug')));
  assert.equal(run('chamberOffer(n())'),null);
  await say('现在可以了么？',speech('好。',accepts('hug')));
  run("const one=step();choose('accept');Game.chamberAnswer('accept',one);choose('withdraw');choose('withdraw')");
  assert.deepEqual(read('n().events.map(e=>e.result)'),['hesitate','mutual','withdraw']);
  assert.equal(run('n().distance'),'player');
  assert.deepEqual(read('[mlIntimacy(state),mlFavor(state),rolls,marks]'),[46,52,0,0]);
});

test('帝可以拒绝、犹豫、改意，直到重新邀请前反复点选或强行回复都不能推进',async()=>{
  for(const response of ['decline','hesitate','withdraw']){
    const {run,open,say}=fixture();
    await open();
    await say('今夜靠近些好吗？',speech('容朕再想想。',{action:'hug',player:'request',emperor:response}));
    assert.equal(run('n().actions.length'),0);
    assert.equal(run('chamberOffer(n())'),null);
    await say('抱一抱呢？',speech('朕听见了。',{action:'hug',player:'request'}));
    assert.equal(run('n().distance'),'emperor');
    await say('继续吧。',speech('好。',accepts('hug')));
    assert.equal(run('chamberOffer(n())'),null);
    await say('聊聊那盘棋。',speech('朕这会想牵你的手，成吗？',invite('hand')));
    assert.equal(run('chamberOffer(n()).action'),'hand');
    run("choose('decline')");
    assert.equal(run('n().events.at(-1).result'),'decline');
    assert.equal(run('mlIntimacy(state)'),46);
  }
});

test('熟悉前不越级亲吻。真实牵手后可询问，确认单次吻也不能用于共寝',async()=>{
  const {run,read,open,say}=fixture();
  run('state.emperor.intimacy=5');
  await open();
  assert.equal(run("chamberChoices(n()).includes('kiss')"),false);
  await say('靠近些？',speech('好。',accepts('kiss')));
  assert.equal(run('chamberOffer(n())'),null);
  await say('冷么？',speech('借你的手一暖，可好？',invite('hand')));
  run("choose('accept')");
  assert.equal(run("chamberChoices(n()).includes('kiss')"),true);
  await say('现在呢？',speech('朕愿意。',accepts('kiss')));
  assert.equal(run("chamberRest(n(),'shared',step())"),false);
  run("choose('accept')");
  assert.deepEqual(read('n().events.map(e=>e.action)'),['hand','kiss']);
  assert.equal(run("chamberRest(n(),'shared',step())"),false);
  assert.equal(run('state.bedchamber.log.length'),0);
});

test('回包字段越界、换人、换地点、越级收场、矛盾意愿、无可见同意均退回，不推断台词语义',async()=>{
  const {run,open,context}=fixture();
  await open();
  const base=speech('好。',accepts('hand'));
  for(const patch of [{state:'resolve'},{who:'皇后'},{where:'御花园'},{when:'白日'},{entered:'贵妃'},{transition:'leave'},
    {exit:true},{handoff:'内侍'},{listeners:['太后']},{cast:['皇帝','内侍']},{speakers:['皇帝','皇后']},
    {parts:[{who:'你',type:'say',text:'好。'}]},{parts:[{who:'皇帝',type:'act',text:'点头。'}]},
    ...[{action:['hand']},{player:'decline'},{emperor:'invite'},{action:'none'},{phase:'morning'},{mood:''},{actions:['invalid']},
      {location:'御书房'},{when:'正午'},{outcome:'shared'},{player:'accept'},{emperor:'obey'},{actions:'hand'}]
      .map(fields=>({chamber:{...base.scene.chamber,...fields}}))]){
    context.response={scene:{...base.scene,...patch}};
    assert.equal(run('chamberResponse(response,n())'),null,JSON.stringify(patch));
  }
  context.response=base;
  assert.equal(run("chamberResponse(response,n(),'hug')"),null);
  assert.ok(run("chamberResponse(response,n(),'hand')"));
  assert.equal(run("chamberRest(n(),'shared',step())"),false);
});

test('真实共寝才入侍寝账。含蓄转场后先存，等晨话时读档和迟到回复均不重掷、不过两旬',async()=>{
  const {run,read,open,say,answers,calls}=fixture();
  await open();
  await say('今夜留下可好？',speech('朕也愿意。',accepts('share'),{
    changes:['宠爱 +50'],statePatch:{'relationships.皇帝.value':99,'emperor.intimacy':90,pregnancy:{confirmed:true}}}));
  assert.deepEqual(read('[mlFavor(state),mlIntimacy(state),state.pregnancy,rolls]'),[52,46,null,0]);
  run('reload()');
  assert.equal(run('chamberOffer(n()).action'),'share');
  let release;
  answers.push(new Promise(resolve=>{release=resolve}));
  run('Math.random=()=>0.2');
  const request=run("choose('accept')");
  assert.match(JSON.stringify(calls.at(-1).messages),/shared/);
  assert.match(JSON.stringify(calls.at(-1).messages),/次日清晨/);
  assert.deepEqual(read('[state.turn,n().phase,mlFavor(state),marks,rolls,state.bedchamber.seq]'),[20,'rest',55,1,1,1]);
  assert.deepEqual(read('[state.pregnancy.startTurn,state.pregnancy.confirmTurn,state.pregnancy.confirmed]'),[20,21,false]);
  assert.equal(run("loadCurrent().state.bedchamber.active.phase"),'rest');
  assert.equal(run("loadCurrent().state.bedchamber.log[0].kind"),'me');
  assert.match(run("n().lines.map(l=>l.text).join(' ')"),/你与帝一同歇下。/);
  run("choose('accept');Game.restChamber('shared',step());Game.departChamber();reload()");
  assert.equal(run('n().phase'),'morning');
  release(morning('shared',null,{'emperor.privateMood':'过期内容'}));
  await request;
  assert.notEqual(run('state.emperor.privateMood'),'过期内容');
  run('reload();Game.departChamber();Game.departChamber()');
  assert.deepEqual(read('[state.turn,mlFavor(state),mlIntimacy(state),marks,rolls,state.bedchamber.log.length]'),[21,55,46,1,1,1]);
  assert.equal(run('n()'),null);
  assert.equal(calls.length,3);
});

test('快进下从共寝当旬计孕期，先请脉，跨年读档后按实过月份分娩一次',async()=>{
  const {run,read,open,answers}=fixture();
  run("state.time={...state.time,month:8,xun:'下旬',fastMonth:true};state.fastPace=true");
  await open(invite('share'));
  answers.push(morning('shared',{kind:'same'}));
  await run("choose('accept')");
  run(`const passMonth=()=>{
    const prev=xunSerial(state.time);
    state.turn++;
    state.time=advanceTime(state.time,requestedFastPace(state));
    paceRememberDate(state,prev);
    state=normalizeState(JSON.parse(JSON.stringify(state)));
  };
  const children=state.heirs.length;
  Game.finishXun=passMonth;Game.departChamber()`);
  assert.deepEqual(read('[state.turn,state.pregnancy.startTurn,state.pregnancy.confirmed,pregnancyTimeLeft(state,state.pregnancy)]'),
    [21,20,false,9]);
  assert.equal(run('confirmPregnancy().month'),1);
  assert.equal(run('confirmPregnancy()'),null);
  run("state.protagonist.attributes.体质=80;pickNightPartner=()=>({kind:'alone'})");
  for(let i=1;i<=9;i++){
    assert.equal(run("resolveNight(state.turn).pregnancy.month"),i);
    assert.equal(run('pregnancyTimeLeft(state,state.pregnancy)'),10-i);
    assert.equal(run('nightSummonAllowed()'),false);
    run('passMonth()');
  }
  assert.ok(run('resolveNight(state.turn).birth.name'));
  run('state=normalizeState(JSON.parse(JSON.stringify(state)));resolveNight(state.turn)');
  assert.deepEqual(read('[state.turn,state.pregnancy,state.heirs.length-children,state.postpartumUntil,marks,rolls]'),[30,null,1,33,1,1]);
});

test('截宠以最终人选为准，成败及另召他人都不在读档时重复掷点或记账',async()=>{
  for(const win of [true,false]){
    const {run,read,answers,calls}=fixture();
    run(`const other=Object.keys(state.npcs).find(id=>nightNpcEligible(id));
      state.relationships[other]={value:40,type:'好感'};
      state.chamberIntel={plan:{turn:20,chief:chamberChief(),kind:'npc',target:other,status:'attempted',
        chance:50,roll:${win?5:90},win:${win},bondLoss:2}};
      let npcRolls=0;npcLifeConceive=id=>{if(id===other)npcRolls++};
      const first=resolveNight(20);
      resolveNight(20);
      state=normalizeState(JSON.parse(JSON.stringify(state)));
      const again=resolveNight(20)`);
    assert.ok(run('other'));
    assert.deepEqual(read('[first.kind,again.kind,again.intercept.success,chamberIntelCurrent().settled.pick.kind]'),
      [win?'me':'npc',win?'me':'npc',win,win?'me':'npc']);
    assert.deepEqual(read('[layoutRelation(state,other).value,npcRolls,state.bedchamber.log.length,rolls,marks]'),
      win?[38,0,0,0,0]:[40,1,1,0,0]);
    if(win){
      assert.equal(run('n().source'),'intercept');
      answers.push(speech('今夜坐坐。'));
      await run('Game.resumeChamber(again);Game.openChamberScene()');
      assert.match(calls[0].messages[0].content,/改了原定的牌子/);
      await run("Game.restChamber('separate',step())");
      assert.deepEqual(read('[layoutRelation(state,other).value,state.bedchamber.last.kind,rolls,marks]'),[38,'company',0,0]);
    }else{
      assert.equal(run('state.bedchamber.last.who===other'),true);
      assert.equal(run('n()'),null);
      assert.equal(calls.length,0);
    }
  }
});

test('同一拥抱的细节随当晚神态改变，只在确认后出现，刷新不重演',async()=>{
  const variants=new Set();
  for(const manner of ['quiet','gentle','playful']){
    const {run,open}=fixture();
    await open({...invite('hug'),manner});
    run('reload()');
    assert.equal(run('n().events.length'),0);
    assert.equal(run('chamberOffer(n()).manner'),manner);
    run("choose('accept');reload()");
    const line=run("n().lines.findLast(l=>l.who==='narr').text");
    assert.match(line,/^你/);
    variants.add(line);
    assert.equal(run("n().events.filter(e=>e.result==='mutual').length"),1);
  }
  assert.equal(variants.size,3);
});

test('辞召、只聊天、拥抱后分寝均不判共寝，拒绝不减宠爱或知心',async()=>{
  for(const result of ['declined','quiet','hug','withdraw']){
    const {run,read,open,answers}=fixture();
    if(result==='declined'){
      run('summon();Game.closeDawn();Game.closeDawn()');
      assert.equal(run('state.turn'),21);
    }else{
      await open(result==='quiet'?{}:invite('hug'));
      if(result!=='quiet'){
        run("choose('accept')");
        if(result==='withdraw')run("choose('withdraw')");
        answers.push(morning('shared',null,{'emperor.privateMood':'伪造'}));
      }
      await run("Game.restChamber('separate',step())");
      assert.equal(run('n().phase'),'morning');
      assert.notEqual(run('state.emperor.privateMood'),'伪造');
      assert.match(run('n().lines.at(-1).text'),result==='withdraw'?/停下/:result==='hug'?/亲近/:/晨间风凉/);
      run('Game.departChamber()');
    }
    assert.deepEqual(read('[mlFavor(state),mlIntimacy(state),marks,rolls,state.pregnancy,state.bedchamber.seq]'),[52,46,0,0,null,1]);
    assert.equal(run('state.bedchamber.last.kind'),result==='declined'?'declined':'company');
    assert.equal(run("state.bedchamber.log.filter(r=>r.kind==='me').length"),0);
  }
});

test('再次赴召只取上次真实经历。记得你曾叫停，不把上回的拥抱当成今晚的意愿',async()=>{
  const {run,open,answers,calls}=fixture();
  await open(invite('hug'));
  run("choose('accept');choose('withdraw')");
  answers.push(morning('separate',{kind:'same'}));
  await run("Game.restChamber('separate',step())");
  run("Game.departChamber();state.time=advanceTime(state.time);state=normalizeState(JSON.parse(JSON.stringify(state)))");
  answers.push(speech('今晚朕想先听你说。'));
  await run('summon();Game.openChamberScene()');
  const info=JSON.parse(calls.at(-1).messages[0].content.split('【本场信息】\n')[1]);
  assert.match(info.previous.record,/分寝/);
  assert.match(JSON.stringify(info.emperor.memories),/拥抱。你示意先停下/);
  assert.deepEqual(info.events,[]);
  assert.equal(run('chamberOffer(n())'),null);
  run("choose('accept')");
  assert.equal(run('n().events.length'),0);
  assert.equal(run('rolls'),0);
});

test('次晨只承认紧邻的双方谈心原话，修复须有未解旧事。只执行一次，绝对值和额外补丁无效',async()=>{
  for(const [kind,expect,mode] of [['understanding',47],['repair',48],['dispute',45],['same',46],
    ['repair',46,'noIssue'],['repair',46,'wrongIssue'],['understanding',46,'invented'],['dispute',46,'decline'],['repair',46,'wrongReply']]){
    const {run,read,open,say,answers,context}=fixture();
    if(mode==='noIssue')run('state.emperor.memories=[]');
    await open();
    const player='那晚我真的很失望。',emperor='怨朕没去赴约。';
    await say(player,speech(emperor,mode==='decline'?{action:'hug',player:'decline'}:{}));
    const bond=context.bond={kind,issue:mode==='wrongIssue'?'别的事':'你等到夜深，他未赴约。',player:mode==='invented'?'根本没说的话':player,emperor:mode==='wrongReply'?'朕还想着前次那盘棋。':emperor};
    const giftless=run('state.inventory.length');
    answers.push(morning('separate',bond,{'emperor.intimacy':99,'relationships.皇帝.value':98,'inventory.add':[{name:'金簪'}],
      'bedchamber.active':{},'pregnancy.confirmed':true,'protagonist.age':28,'protagonist.silver':2000}));
    await run("Game.restChamber('separate',step())");
    run("chamberBond(n(),bond);Game.finishChamberMorning(n(),{});reload()");
    assert.deepEqual(read('[mlIntimacy(state),mlFavor(state),state.pregnancy,state.inventory.length,state.protagonist.age,state.protagonist.silver]'),
      [expect,52,null,giftless,19,60],kind+' '+mode);
  }
});

test('发送新的自由输入后旧邀请立即失效，暂离、迟到回包、未通过的回包和再入均不替玩家决定',async()=>{
  const {run,open,say,answers,get,calls}=fixture();
  await open(invite('share'));
  let release;
  answers.push(new Promise(resolve=>{release=resolve}));
  const late=run("Game.sceneRound('我想再想想。')");
  assert.equal(run('loadCurrent().state.bedchamber.active.offer'),undefined);
  run("Game.closeChat()");
  assert.equal(calls.at(-1).signal.aborted,true);
  assert.equal(run('loadCurrent().state.bedchamber.active.paused'),true);
  run('reload()');
  assert.equal(run('phase'),'CHAMBER');
  await run('Game.openChamberScene()');
  assert.equal(run('chamberOffer(n())'),null);
  assert.equal(run("n().lines.some(l=>l.who==='me')"),false);
  release(speech('这句已经迟了。',accepts('share')));
  await late;
  assert.doesNotMatch(run('JSON.stringify(n())'),/已经迟了/);
  await say('这段话可以重写。',{scene:{state:'resolve',who:'皇帝'},narrative:'你辞别回宫。'});
  assert.equal(get('#chatInput').value,'这段话可以重写。');
  assert.equal(run('n().phase'),'together');
  assert.equal(run("n().lines.some(l=>l.who==='me')"),false);
  assert.equal(run('state.bedchamber.log.length'),0);
});

test('晨话可主动略过，旧模型或请求失败时只补本地反馈。迟来的补丁没权限改心绪和夜账',async()=>{
  const {run,read,open,answers}=fixture();
  await open(invite('share'));
  let release;
  answers.push(new Promise(resolve=>{release=resolve}));
  const late=run("choose('accept')");
  run('Game.skipChamberMorning();Game.skipChamberMorning()');
  const after=read('[n().lines,mlFavor(state),state.emperor.privateMood]');
  assert.equal(run('n().phase'),'morning');
  release(morning('shared',null,{'emperor.privateMood':'已变更'}));
  await late;
  assert.deepEqual(read('[n().lines,mlFavor(state),state.emperor.privateMood]'),after);
  assert.equal(run('rolls'),1);
  assert.equal(run('state.bedchamber.seq'),1);
});

test('旧档已结夜报不重开，过期、缺龄、残缺或最终另召他人的夜话都不回到亲密选择',async()=>{
  const {run,open,read}=fixture();
  await open(invite('share'));
  run('const snapshot=JSON.stringify(state)');
  for(const change of ['state.turn++','state.world.emperor.name="新人"','state.protagonist.age=17','delete state.protagonist.age',
    'n().lines=null','n().phase="morning"','n().visit=false;n().where="御花园"','n().visit=true;n().where="御花园"','n().step=0',
    'state.chamberIntel={plan:{turn:20,chief:chamberChief(),kind:"me",status:"pending",settled:{pick:{kind:"npc",id:"他人"}}}}',
    'state.bedchamber.log.push({turn:20,kind:"npc",who:"他人"})']){
    run('state=JSON.parse(snapshot);'+change+';state=normalizeState(state)');
    assert.equal(run('state.bedchamber.active'),undefined,change);
  }
  run("state=JSON.parse(snapshot);state.bedchamber.log.push({turn:20,kind:'company',who:state.protagonist.name});state=normalizeState(state)");
  assert.deepEqual(read('[n().phase,n().outcome,chamberOffer(n())]'),['rest','separate',null]);
  run("state=JSON.parse(snapshot);delete state.bedchamber.active;state.turn++;state.xunDawn={kind:'me',where:'养心殿',turn:20,favor:3};state.bedchamber.log=[state.bedchamber.last={turn:20,kind:'me',who:state.protagonist.name}];state=normalizeState(state);UI.dawnReport(state.xunDawn)");
  assert.equal(run('n()'),null);
  assert.equal(run('Game._chamberReport'),null);
  assert.deepEqual(read('[state.xunDawn.favor,state.bedchamber.log.length,rolls,marks]'),[3,1,0,0]);
});

test('模型无权通过普通剧情补丁、嵌套补丁或伪造邀约跳到共寝',async()=>{
  const {run,read,open,say}=fixture();
  await open();
  const before=read('[mlFavor(state),state.protagonist.age,state.pregnancy,marks,rolls,state.bedchamber.last]');
  run("applyPatch({'bedchamber.active.phase':'morning',bedchamber:{log:[{kind:'me'}]},'nightForce':20,postpartumUntil:31,'xunDawn.kind':'me','protagonist.age':20,'pregnancy.confirmed':true})");
  assert.equal(run('state.postpartumUntil'),0);
  await say('不急。',speech('再坐会吧。',{},{
    sceneAction:'share',statePatch:{emperor:{contact:'假接触',intimacy:100},'bedchamber.log':[{kind:'me'}],
      'relationships.皇帝.value':82,pregnancy:{confirmed:true}},dossier:[{npc:'皇帝',age:18}]}));
  assert.equal(run('chamberOffer(n())'),null);
  assert.equal(run('n().phase'),'together');
  assert.deepEqual(read('[mlFavor(state),state.protagonist.age,state.pregnancy,marks,rolls,state.bedchamber.last]'),before);
  assert.doesNotMatch(run('JSON.stringify(state.emperor.memories)'),/假接触/);
});

test('当旬献艺只扣一次精力，失败不扣。献艺回包不能改夜账、宠爱或同意',async()=>{
  const {run,read,open,answers,calls}=fixture();
  await open();
  const cost=run("focusEnergyCost('献艺')");
  run("const pc={id:'test',skill:'琴',name:'雨声',perfCount:0}");
  run('state.repertoire=[pc]'); // 与才艺面板相同，所选曲目仍由当事人持有
  answers.push({narrative:'无效',scene:{state:'resolve'}});
  await run("Game.scenePerform(pc,'听雨。')");
  assert.deepEqual(read('[state.energy,pc.perfCount,!!sceneCtx.perfBusy]'),[65,0,false]);
  answers.push(speech('这一曲恰似窗外的雨。',{},{
    statePatch:{energy:90,bedchamber:{},'relationships.皇帝.value':99,'emperor.contact':'假记忆'}}));
  await run("Game.scenePerform(pc,'听雨。')");
  assert.match(calls.at(-1).messages.at(-1).content,/寝殿里/);
  assert.equal(run('pc.perfCount'),1);
  run('reload()');
  assert.deepEqual(read('[state.energy,mlFavor(state),n().events.length,state.bedchamber.seq]'),[65-cost,52,0,0]);
  assert.equal(run("n().lines.some(l=>l.who==='me'&&l.talk)"),false);
});

test('赠礼须另按原交割实录复核。跨轮、读档后重送旧凭据不扣第二件同名物品，不代为确认亲近',async()=>{
  const {run,read,open,answers,calls}=fixture();
  run("state.inventory=[{name:'暖玉佩',kind:'首饰',count:1,note:'第一枚'},{name:'暖玉佩',kind:'首饰',count:1,note:'第二枚'}]");
  await open();
  const transfer={recipient:'皇帝',item:'暖玉佩',id:'I1',count:1,gift:true,status:'handed'};
  const audit=opts=>{
    const data=JSON.parse(opts.messages.at(-1).content);
    if(!transfer.line)transfer.line=data.rows.find(r=>r.type==='player').line;
    if(transfer.status==='accepted'&&!transfer.answerLine)transfer.answerLine=data.rows.at(-1).line;
    return {...Object.fromEntries(data.fields.map(k=>[k,k==='residenceMove'?null:[]])),playerItemTransfers:[transfer]};
  };
  answers.push(speech('让朕先看看。',{}, {itemOutcome:'gift_retained'}),audit);
  await run("Game.giftItem(0,'（拿出「暖玉佩」）把这枚给陛下。')");
  assert.equal(calls.at(-1).expect,'dialogueReview');
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('sceneCtx.pendingGift?.item===state.inventory[0]'),true);
  run('reload()');
  assert.equal(run('sceneCtx.pendingGift?.item===state.inventory[0]'),true);
  transfer.status='accepted';
  answers.push(speech('朕收下这枚玉佩。',{}, {dialogueCheck:'action'}),audit);
  await run("Game.sceneRound('您可愿意收下？')");
  assert.deepEqual(read('state.inventory.map(it=>it.note)'),['第二枚']);
  const favor=run('mlFavor(state)');
  assert.ok(favor>52);
  run('reload()');
  assert.equal(run("Game.sceneItemCandidates(sceneCtx,Game.sceneItemReviewRows(sceneCtx))[0].id"),'I2');
  answers.push(speech('这枚佩可有来历？',{}, {dialogueCheck:'action'}),audit);
  await run("Game.sceneRound('好生收着。')");
  assert.deepEqual(read('state.inventory.map(it=>it.note)'),['第二枚']);
  assert.equal(run('state.dialogueReceipts.filter(r=>r.kind==="item").length'),1);
  assert.equal(run('mlFavor(state)'),favor);
  assert.equal(run('n().events.length'),0);
  assert.equal(run('rolls'),0);
});

test('承宠增益按原有步速与上限，皇帝本名关系键生效。拒绝夜召不收第二次打点和精力',async()=>{
  for(const [initial,pace,want] of [[52,true,56],[52,false,54],[99,true,100]]){
    const {run,read,open,answers}=fixture();
    run("const id=state.world.emperor.name;state.relationships[id]={type:'宠爱',value:"+initial+"};delete state.relationships.皇帝;state.time.fastMonth="+pace);
    await open(invite('share'));
    run("Math.random=()=>0.7;conceptionChance=()=>0");
    answers.push(morning('shared',{kind:'same'}));
    await run("choose('accept')");
    assert.deepEqual(read('[mlFavor(state),state.bedchamber.last.favor,marks]'),[want,want-initial,1]);
  }
  const {run,read}=fixture();
  run("UI.renderSheet=()=>{};Game.setNightIntent('strive');pickNightPartner=()=>({kind:'me'});const night=resolveNight(20);Game.resumeChamber(night)");
  assert.equal(run('n().source'),'strive');
  assert.deepEqual(read('[state.energy,state.protagonist.silver]'),[55,50]);
  run("saveActionProgress(false,'chamber');reload();Game.closeDawn()");
  assert.deepEqual(read('[state.energy,state.protagonist.silver,state.bedchamber.last.paid,mlFavor(state),rolls]'),[55,50,true,52,0]);
});

test('意愿尚待确认时只展示明确原话，合法询问入口不被空动作建议吞掉',async()=>{
  const {run,read,open,say}=fixture();
  await open({actions:[]});
  assert.ok(run("n().actions.includes('hand')"));
  assert.ok(run("n().actions.includes('share')"));
  const p=speech('（握紧她的手）朕愿意。',accepts('hand'));
  p.scene.parts.push({who:'皇帝',type:'act',text:'他握住你的手。'});
  await say('可愿牵手？',p);
  assert.equal(run("n().lines.findLast(l=>l.who==='npc').text"),'朕愿意。');
  assert.equal(run('n().events.length'),0);
  assert.equal(run('chamberOffer(n()).action'),'hand');
  run("choose('hesitate')");
  assert.equal(run('n().events.at(-1).result'),'hesitate');
});

test('导入恢复后自动档同步为当前进度，保留独立手动档与旬首节点',()=>{
  const {run,read}=fixture();
  run('saveToSlot(1);const original=loadCurrent();state.turn=37;saveActionProgress(true);restoreSave(original);copyCurrentToSlot(SV.auto)');
  assert.equal(run('JSON.parse(localStorage.getItem(SV.auto)).state.turn'),20);
  assert.equal(run('JSON.parse(localStorage.getItem(SV.manual(1))).state.turn'),20);
  assert.equal(run('loadCurrent().state.turn'),20);
});

test('新主角明确成年无具体年龄；旧档仅按可靠日历成长，模型不得改成年状态',()=>{
  const {run,read}=fixture();
  run("const original=JSON.stringify(state);delete state.protagonist.age;state.protagonist.adult=true");
  assert.ok(run("chamberAdults(state)"));
  assert.equal(run("Object.hasOwn(compactState(state,'拜访').protagonist,'age')"),false);
  run("delete state.protagonist.adult");
  assert.equal(run("chamberAdults(state)"),false);
  run("applyPatch({'protagonist.adult':true,protagonist:{adult:true}})");
  assert.equal(run("chamberAdults(state)"),false);
  run("state=JSON.parse(original);state.protagonist.age=17;state.time.year=state.world.year+2;state.time.month=11;state.turn=65");
  assert.ok(run("chamberAdults(state)"));
  run("state.turn=1");
  assert.equal(run("chamberAdults(state)"),false);
  run("state.turn=65;state.time.era='其他年号'");
  assert.equal(run("chamberAdults(state)"),false);
});
