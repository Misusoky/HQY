// node --test tools/test-emperor-romance.mjs。捕获游戏最终提交的消息，不访问外网。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),calls=[],replies=[],storage=new Map();
  const get=id=>{
    if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return els.get(id);
  };
  const ctx=vm.createContext({AbortController,TextDecoder,clearTimeout,setTimeout(){},console,
    window:{addEventListener(){}},navigator:{},location:{search:''},
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    localStorage:{getItem:k=>storage.get(k)??JSON.stringify({apiKey:'offline',model:'fake',baseUrl:'https://invalid.example/v1',stream:false}),
      setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    fetch:async(_,opts)=>{
      calls.push(JSON.parse(opts.body).messages);
      const reply=replies.shift();
      assert.ok(reply,'不应额外请求');
      return Response.json({choices:[{message:{content:JSON.stringify(await reply)},finish_reason:'stop'}]});
    }});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['content','rules','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
  ctx.setTimeout=setTimeout;
  run(`state=normalizeState(buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',
      attributes:{体质:60,忌惮:12},skills:{},silver:60,emperorPersona:EMP_PRESETS[1].text}).state);
    state.turn=90;state.relationships[emperorKey()].value=80;state.emperor.intimacy=92;
    state.emperor.memories=[{text:'昨夜失约，棋局未下。',type:'分歧',open:true,xun:'去年'}];
    state.emperor.privateMood='怕她以后不愿再等，想先赔罪';
    sceneCtx={who:'皇帝',lines:[],cast:['皇帝'],round:1,ledger:[]};phase='EVENT_CHOICE';
    const night=()=>{
      sceneCtx=null;state.nightForce=state.turn;
      const n=resolveNight(state.turn);n.where='养心殿';n.visit=false;
      Game.resumeChamber(n);
      return Game.openChamberScene();
    };
    Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};
    Game.bubble=Game.setChatBg=Game.scrollChatEnd=Game.chatBusy=Game.backHome=()=>{};
    Game.finishXun=()=>{state.turn++;phase='FOCUS_SELECT'};
    confirmNpcJournal=()=>{};palaceNoticesActive=()=>true;UI.markHtml=s=>s;
    Game.recordSceneActivity=Game.recordNpcRumor=()=>{};
    Game.handleCallErr=e=>{globalThis.err=e.stack};
    Game.homeLocation=()=>'桂宫';UI.syncGlobalBar=UI.updateStatusbar=UI.flashDeltas=()=>{};
    logXunAction=syncActionState=()=>{};settleAtXun=f=>f();
  `);
  return {run,calls,replies,ctx,get};
}
const scene=text=>({narrative:'',scene:{state:'ongoing',who:'皇帝',parts:[{type:'say',who:'皇帝',text}]}});
const nightScene=(text,fields={})=>{
  const p=scene(text);
  p.scene.chamber={phase:'together',mood:'略有歉意',action:'none',player:'none',emperor:'none',actions:['hand','hug'],...fields};
  return p;
};
const npc=prompt=>JSON.parse(prompt.split('【本场信息】\n')[1].split('\n')[0]).npc;
const next=()=>new Promise(resolve=>setImmediate(resolve));

test('皇帝各称谓均不带普通初识，六档知心独立于明面宠爱，其他人照旧',()=>{
  const {run}=fixture();
  run("Object.assign(state.npcs.皇帝.hidden,{对主控:'尚未留意',在意:'旧物与“不取”；最厌被人拿命做局',真实性情:'旧性情'});sceneWhoHint='皇帝'");
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'召见').npcs.皇帝)"),/尚未留意|旧性情|旧物与|depth/);
  assert.equal(run("state.npcs.皇帝.hidden.对主控"),'尚未留意');
  for(const who of ['帝','皇帝','陛下','皇上',run('state.world.emperor.name')]){
    const n=npc(run(`buildSceneSystem('${who}')`));
    assert.ok(!n.rel);
    assert.doesNotMatch(JSON.stringify(n.hidden),/尚未留意|旧性情|旧物与/);
    assert.equal(n.emp.stage,'牵挂');
    assert.equal(n.emp.favor,80);
  }
  run('state.relationships[emperorKey()].value=0');
  for(const [i,stage] of [[92,'牵挂'],[70,'亲近'],[50,'信任'],[30,'熟悉'],[10,'留意'],[9,'生疏']]){
    const e=run(`state.emperor.intimacy=${i};empTier()`);
    assert.equal(e.stage,stage);
    assert.doesNotMatch(e.attitude,/不知道|想不起来/);
  }
  assert.ok(npc(run("buildSceneSystem('王贵妃')")).rel);
});

test('十份旧版帝设可承接相处倾向，改过一个字也不覆盖，断网夜话各有口吻',()=>{
  const {run}=fixture();
  const lines=new Set(),current=new Set();
  for(let i=0;i<10;i++){
    run(`state.emperor.memories=[];state.world.emperor.persona=LEGACY_EMP_PRESETS[${i}].legacyText`);
    assert.equal(run("emperorPersonaText(state)"),run(`LEGACY_EMP_PRESETS[${i}].text`));
    assert.match(run("emperorPersonaText(state)"),/私下相处/);
    lines.add(run("Game.chamberOpening('养心殿').parts[0].text"));
    run("state.world.emperor.persona+='。'");
    assert.equal(run("emperorPersonaText(state)"),run("state.world.emperor.persona"));
    assert.doesNotMatch(run('emperorPersonaText(state)'),/私下相处/);
    run(`state.world.emperor.persona=EMP_PRESETS[${i}].text`);
    current.add(run("Game.chamberOpening('养心殿').parts[0].text"));
  }
  assert.equal(lines.size,10);
  assert.equal(current.size,10);
});

test('实际聊天能问感情，不会被口味、旁人闲话或发出前的办事规则打断',async()=>{
  const {run,calls,replies,ctx}=fixture();
  replies.push(scene('朕也想知道，你为何偏在今日问。'));
  run("Game.sceneRound('陛下喜欢我吗？')");
  await next();
  assert.equal(ctx.err,undefined);
  const msg=calls[0].map(x=>x.content).join('\n');
  assert.match(msg,/扮演皇帝/);
  assert.match(msg,/昨夜失约/);
  assert.match(msg,/怕她以后不愿再等/);
  assert.doesNotMatch(msg,/每轮只做一件有用的事|一场只办一件事|缺一个会决定下一步|只有缺一项关键信息|本人喜好|旁人口中的近况|只谈场面话/);
  assert.match(run("npcTasteSceneCue(state,'皇帝','陛下喜欢吃什么？')"),/口味/);
  assert.ok(run("npcRumorTopics('宫里近来可有什么新鲜事？').length")>0);
});

test('应邀、主动来访均记得上次心情，宴席和办案仍先办事，旁人不知帝的心绪',async()=>{
  const {run,calls,replies}=fixture();
  run("sceneCtx=null;sceneWhoHint='皇帝'");
  replies.push(scene('朕来了。'));
  await run("callModel('应邀来到桂宫',{kind:'event'})");
  assert.match(calls[0][0].content,/怕她以后不愿再等/);
  assert.doesNotMatch(calls[0].at(-1).content,/缺一个会决定下一步/);
  run('sceneWhoHint=null');
  assert.doesNotMatch(run("buildSystem('帝主动与主控相见','event')"),/怕她以后不愿再等/);
  assert.match(run("JSON.stringify(buildMessages('甲',{kind:'event',openingWho:'皇帝'}))"),/怕她以后不愿再等/);
  for(const extra of ['banquet:{}','intrigue:{}','pendingWork:{}','plotId:"p1"','scheme:{}']){
    const prompt=run(`sceneCtx={who:'皇帝',lines:[],${extra}};buildSceneSystem('皇帝')`);
    assert.match(prompt,/每轮只做一件有用的事|有 brief 就办眼下那件事/);
    assert.doesNotMatch(prompt,/【与她相处】/);
  }
  run("sceneCtx={who:'冯嫔',lines:[]}");
  for(const prompt of ["buildSceneSystem('冯嫔')","buildSystem('闲谈','event')","buildSystem('歇息','routine')","buildSettleMessages('结束')[0].content"]){
    assert.doesNotMatch(run(prompt),/怕她以后不愿再等/);
  }
});

test('入帐只取当夜开场，争执可跨旬和解，收尾更新私心且不重复结算数值',async()=>{
  const {run,replies,calls}=fixture();
  replies.push({...nightScene('昨夜失约，是朕的过错。'),statePatch:{'emperor.intimacy':0}});
  await run('night()');
  assert.match(JSON.stringify(calls[0]),/昨夜失约/);
  assert.match(JSON.stringify(calls[0]),/想先赔罪/);
  assert.equal(run("sceneCtx.chamberWhere"),'养心殿');
  assert.match(run("sceneCtx.lines.at(-1).text"),/昨夜失约/);
  assert.match(run("buildSceneSystem('皇帝')"),/【夜话】/);
  assert.match(run("buildSettleMessages('收场')[0].content"),/emperor.privateMood/);
  replies.push(nightScene('朕记下了。'));
  await run("Game.sceneRound('下回别让我等。')");
  const morning=scene('往后朕会先遣人知会你。');
  morning.scene.state='resolve';
  morning.scene.chamber={phase:'morning',outcome:'separate',
    bond:{kind:'repair',issue:'昨夜失约，棋局未下。',player:'下回别让我等。',emperor:'朕记下了。'}};
  morning.statePatch={emperor:{intimacy:2,privateMood:'想早些赴约',
    memories:[{text:'伪造的一次赏赐。',type:'共历',open:false}]},'relationships.皇帝.value':2};
  replies.push(morning);
  await run(`Game.restChamber('separate',sceneCtx.night.step)`);
  assert.equal(run('state.emperor.memories.length'),3);
  assert.doesNotMatch(run('JSON.stringify(state.emperor.memories)'),/伪造/);
  assert.equal(run("state.emperor.memories.find(m=>m.type==='分歧').open"),false);
  assert.equal(run("state.bedchamber.log.length"),1);
  assert.equal(run("state.bedchamber.last.kind"),'company');
  assert.equal(calls.length,3);
  assert.equal(run('mlFavor(state)'),80);
  assert.equal(run('mlIntimacy(state)'),94);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)));Game.resumeChamber(chamberCurrent())');
  assert.match(run("buildSceneSystem('皇帝')"),/想早些赴约/);
  run("applyPatch({'emperor.privateMood':''})");
  assert.equal(run('state.emperor.privateMood'),undefined);
});

test('夜话连点只发一次，略过后迟到的回复不打开对话，错误角色降级到本地',async()=>{
  const {run,replies,calls,get}=fixture();
  let release;
  replies.push(new Promise(r=>{release=r}));
  const pending=run('night()');
  await run('Game.openChamberScene()');
  assert.equal(calls.length,1);
  assert.ok(get('#dawnOps .btn-primary').disabled);
  run('xunMainQuestCheck=()=>{};Game.closeDawn()');
  release(nightScene('迟来的台词。'));
  await pending;
  assert.equal(run('sceneCtx'),null);
  const bad=nightScene('奴婢请安。');
  bad.scene.parts[0].who='王贵妃';
  replies.push(bad);
  await run('night()');
  assert.match(run('sceneCtx.lines.at(-1).text'),/那件事/);
  assert.equal(calls.length,2);
});
