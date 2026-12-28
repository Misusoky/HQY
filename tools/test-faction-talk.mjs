import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=id=>{
    if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',scrollTop:0,scrollHeight:0,focus(){},
      classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return els.get(id);
  };
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null,setItem(){}},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{emperor:{name:'周景明'}},emperor:{},
      protagonist:{name:'闻人令仪',rank:'妃',attributes:{忌惮:65},skills:{}},
      npcs:{闻采女:{name:'闻采女',realName:'闻人若宁',rank:'采女',known:true,favor:32,fear:16,profile:{traits:['风趣']}},
        沈美人:{name:'沈美人',rank:'美人',known:true,fear:18,faction:'披香殿一系'}, 王贵妃:{name:'王贵妃',rank:'贵妃',known:true,fear:65,faction:'披香殿一系'},皇帝:{name:'皇帝',rank:'天子'}},
      familyHouse:{sister:'闻采女'},relationships:{沈美人:{type:'好感',value:60}},
      inventory:[],npcLife:{turn:4,news:[]},factions:[{name:'含凉殿一系',player:true,leader:'闻人令仪',members:[]},{name:'披香殿一系',leader:'王贵妃',members:['沈美人']}]};
    sceneCtx={who:'沈美人',round:0,lines:[],lastOptions:[],cast:['沈美人'],standalone:true};
    phase='EVENT_CHOICE';
    const reqs=[],messages=[];
    Game.quoteBubble=()=>{};Game.chatBusy=()=>{};Game.sceneMeta=()=>{};Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;Game.renderSceneOpts=()=>{};Game.sceneContextBlock=()=>'';
    Game.bubble=(who,_,text)=>{if(who==='sys')messages.push(text)};
    UI.markHtml=t=>t; UI.updateStatusbar=()=>{};syncActionState=()=>{};logXunAction=()=>{};
    settleAtXun=f=>f();Game.handleCallErr=e=>{globalThis.modelError=e.stack};
    storyInk=()=>null;
    callModel=async(msg,opts)=>{
      reqs.push({msg,opts});
      if(opts.expect!=='dialogueReview')return JSON.stringify(globalThis.reply);
      const data=JSON.parse(opts.messages.at(-1).content);
      const {rows}=data;
      const v=globalThis.fact;
      const dialogueFacts=v?[{kind:'faction',npc:'沈美人',source:'say',line:rows.at(-1).line,
        basis:rows.findLast(x=>x.type==='player')?.line,from:'披香殿一系',to:'含凉殿一系',
        stage:'promised',action:'wait',wait:1,effective:true,id:state.pending?.find(x=>x.factionTalk)?.id,...v}]:[];
      return JSON.stringify({dialogueFacts,dialogueGifts:[],itemTransfers:[],taskUpdates:globalThis.verifiedTasks||[]});
    };
    const next=()=>{state.turn++;state.time.xun='下旬';npcLifePrepare()};
  `);
  async function waitForReply(){
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ctx.modelError,undefined);
  }
  return {run,async turn(text,reply,fact=null){
    ctx.fact=fact;ctx.player=text;ctx.reply={narrative:'',dialogueCheck:'action',...reply};
    run('Game.sceneRound(player)');
    await waitForReply();
  },async end(reply,verifiedTasks=[]){
    ctx.fact=null;ctx.verifiedTasks=verifiedTasks;ctx.reply={narrative:'',scene:{state:'resolve'},...reply};
    run('Game.sceneEnd()');
    await waitForReply();
  }};
}
const invite='你可愿退出披香殿一系，改投我这边？';
const payload=(text,who='沈美人',type='say')=>({scene:{who:'沈美人',state:'ongoing',parts:[{type,who,text}]}});
test('从实际接话记下一条等对方，下一次见面答应则只改一次名册和实力',async()=>{
  const {run,turn}=fixture();
  await turn(invite,payload('容我想一想，下旬给娘娘答复。'),{});
  assert.match(run('reqs[0].msg'),/退系／投靠.*当前|退系／投靠.*披香殿一系/s);
  assert.equal(run('state.pending.length'),1);
  assert.match(run('messages.at(-1)'),/待办已记下.*商议改投.*三月下旬/);
  assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
  run('state.pending=normalizePending(state.pending,state.turn);applyPendingPatch({remove:[{id:state.pending[0].id}]});next();');
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
  assert.equal(run('npcLifeReadyNews().some(x=>x.kind==="派系/回音")'),false);
  run('sceneCtx={who:"沈美人",cast:["沈美人"],round:0,lines:[],standalone:true};');
  await turn('前日说的事，你想得怎样了？',payload('我今日便退出披香殿一系，改投娘娘这一系。'),{stage:'done',action:'join'});
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.npcs.沈美人.faction'),'含凉殿一系');
  assert.equal(run('state.factions[0].members.join()'),'沈美人');
  assert.equal(run('state.factions[1].members.length'),0);
  assert.equal(run('state.factions[1].power'),65);
  assert.match(run('messages.at(-1)'),/待办办结.*已退出披香殿一系，加入含凉殿一系/);
});
test('明确未来执行到期自动退系但不自动入系，拒绝和条件不改名册',async()=>{
  const a=fixture();
  await a.turn(invite,payload('我下旬就退出披香殿一系。'),{action:'leave',to:''});
  assert.equal(a.run('state.pending[0].factionTalk.commit'),'leave');
  a.run('state=JSON.parse(JSON.stringify(state));next();talkFactionTick();');
  assert.equal(a.run('state.npcs.沈美人.faction'),'');
  assert.equal(a.run('state.factions[0].members.length+state.factions[1].members.length'),0);
  assert.equal(a.run('state.pending.length'),0);
  const b=fixture();
  await b.turn(invite,payload('若娘娘先替我说情，我便退出披香殿一系，改投娘娘这一系。'));
  await b.turn(invite,payload('容我想一想，下旬给你答复。','沈美人','quote'),{});
  assert.equal(b.run('state.pending?.length||0'),0);
  await b.turn(invite,payload('容我想想。'),{});
  assert.equal(b.run('state.pending.length'),1);
  await b.turn(invite,payload('恕我不能退出披香殿一系。'),{stage:'refused'});
  assert.equal(b.run('state.pending.length'),0);
  assert.equal(b.run('state.npcs.沈美人.faction'),'披香殿一系');
});
test('首领不进入普通挖角流程，第三者不能代替本人答应',async()=>{
  const a=fixture();
  await a.turn(invite,payload('我今日便退出披香殿一系。','王贵妃'),{stage:'done',action:'leave',to:''});
  assert.equal(a.run('state.pending?.length||0'),0);
  assert.equal(a.run('state.npcs.沈美人.faction'),'披香殿一系');
  assert.equal(a.run('talkFactionSource(state,"王贵妃")'),null);
});
test('只等回音的卡片可以从另一场本人台词办结，且不凭传闻兑现',async()=>{
  const a=fixture();
  await a.turn(invite,payload('容我想一想，下旬给娘娘答复。'),{});
  a.run(`Game.dialogueTaskResult({scene:{who:'沈美人',parts:[{type:'narr',text:'听说沈美人已经退系'}]}},[],'',null,{storyOnly:true});`);
  assert.equal(a.run('state.pending.length'),1);
  a.run('sceneCtx={who:"沈美人",cast:["沈美人"],round:0,lines:[],standalone:true};');
  await a.turn('前番商议可有定论？',payload('我已经退出披香殿一系。'),{stage:'done',action:'leave',to:''});
  assert.equal(a.run('state.pending.length'),0);
  assert.equal(a.run('state.npcs.沈美人.faction'),'');
});
test('实机两句省略／倒装回话都能入账，只留一条',async()=>{
  const {run,turn}=fixture();
  await turn(invite,payload('娘娘这话，嫔妾记下了。下旬给娘娘一句实话。'),{});
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),5);
  await turn('那便说定了。只求你下旬告诉我，你自己究竟想不想退出披香殿一系。',payload('娘娘放心。下旬这一句，嫔妾给娘娘。'),{});
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
});
test('只问回话日期时接受省略句，把相对日期沿用到同一条待办',async()=>{
  const {run,turn}=fixture();
  await turn(invite+'若要考虑，下旬回我话。',payload('娘娘倒是替谁打算？'));
  await turn('替你自己打算。给我个回话的日子便好。',payload('下旬初五。娘娘别嫌迟。'),{});
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),5);
  await turn('下旬初五，本宫记下了；到时回来回话就好。',payload('初五我自己去披香殿回话，不劳娘娘再走这趟。'),{});
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),5);
  assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
});
test('到期私信真实送达后自动结算；不需要再见一次或点办理',async()=>{
  const {run,turn}=fixture();
  await turn(invite,payload('娘娘这话，嫔妾记下了。下旬给娘娘一句实话。'),{});
  assert.equal(run('dueTalkFactionLetter()'),null);
  run('state.pending=normalizePending(state.pending,state.turn);next();');
  assert.match(run('talkFactionLetterPrompt(state,dueTalkFactionLetter())'),/沈美人.*回信.*factionLetter/);
  run('npcLifeIssue("沈美人","派系/回音","沈美人到了约定回话的日子。她还没有表态。");');

  assert.equal(run(`(() => {const row=dueTalkFactionLetter();return applyTalkFactionLetter(state,row,{id:row.id,npc:'沈美人',decision:'join',text:'我已经退出披香殿一系，也已加入含凉殿一系。'}).result})()`),'success');
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.npcs.沈美人.faction'),'含凉殿一系');
  assert.equal(run('state.factions[1].power'),65);
  assert.match(run('npcLifeReadyNews().find(x=>x.kind==="派系/回音").text'),/沈美人来信.*加入含凉殿一系/);
  assert.match(run("UI.showPalaceNews(npcLifeReadyNews());$('#palaceNewsBody').innerHTML"),/约定回音.*沈美人来信.*加入含凉殿一系/);

});
test('派系约定到期：再考虑或串了卡的回信按未成结案，不换派系、不顺延',async()=>{
  for(const answer of [
    {id:'别人的卡',decision:'leave',text:'我已经退出披香殿一系。'},
    {text:'容我再想一想，下旬给你答复。'},
    {decision:'refuse',text:'我不愿退出披香殿一系。'}
  ]){
    const {run,turn}=fixture();
    await turn(invite,payload('容我想一想，下旬给你答复。'),{});
    run('next();');
    const row=run('dueTalkFactionLetter()');
    assert.equal(run(`applyTalkFactionLetter(state,dueTalkFactionLetter(),${JSON.stringify({id:row.id,npc:'沈美人',...answer})}).result`),'failed');
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
    run('state.turn++;');
    assert.equal(run('dueTalkFactionLetter()'),null);
    assert.match(run('npcLifeReadyNews().find(x=>x.kind==="派系/回音").text'),/派系归属不变|不愿退出/);
  }
});

function invitationFixture(){
  const f=fixture();
  f.run(`state.turn=0;state.factions.shift();state.protagonist.rank='美人';
    state.relationships.闻人令仪={value:0};
    sceneCtx.lines=[{who:'npc',name:'沈美人',text:'小主若愿意，便来我们披香殿一系。'}];
    Game._sceneResolve=p=>applyPatch(settlementPatch(p));`);
  return f;
}
const replyTask=quote=>({op:'add',topic:'答复沈美人的投靠邀请',npc:'沈美人',actor:'player',
  next:'亲自回话',wait:1,source:'player',quote});
test('开局早早答应回话，聊了多轮再收场，只留一条主控亲办的入系答复',async()=>{
  for(const quote of ['等两日回话','此事容我思量，过几天我会给姐姐一个准信。','我会回话']){
    const {run,turn,end}=invitationFixture();
    const task={...replyTask(quote),actor:quote==='我会回话'?'npc':'player'};
    await turn(quote,{...payload('好，我候着。'),taskUpdates:[task]});
    for(let i=0;i<6;i++)await turn('这盏茶倒好。',payload('是春茶。'));
    assert.equal(run('state.pending?.length||0'),0);
    await end({taskUpdates:[task,{...task,kind:'faction-invitation-reply',topic:'回覆加入披香殿的邀请'}],
      statePatch:{pending:{add:['等沈美人回话：加入披香殿一系的邀请']},
        factions:{披香殿一系:{members:['沈美人','闻人令仪']}}}},
      [{...task,actor:'player',op:'add',line:'L2',kind:'faction-invitation-reply',stage:'promised',effective:true}]);
    assert.match(run('reqs.findLast(r=>r.opts.expect!=="dialogueReview").opts.messages.at(-1).content'),new RegExp('整场实况.*'+quote+'.*春茶'));
    assert.equal(run('state.pending.length'),1);
    assert.equal(run('state.pending[0].t'),'答复沈美人入系邀请');
    assert.equal(run('state.pending[0].work.note'),quote);
    assert.equal(run('state.pending[0].work.due'),null);
    assert.match(run('UI.sheetPendingDetail(pendingKey(state.pending[0]))'),/我来办.*前往办理/s);
    assert.equal(run('protagonistFactionOf(state)'),null);
    run('state.pending=normalizePending(state.pending,state.turn);state.turn++;');
    assert.equal(run('state.pending[0].dialogueTask.actor'),'player');
    assert.equal(run('autoFactionSync()'),null);
    assert.equal(run('protagonistFactionOf(state)'),null);
  }
});
test('只有邀请和考虑，没有承诺回话时不立待办',async()=>{
  const {run,turn,end}=invitationFixture();
  const quote='我得再想想。';
  await turn(quote,payload('茶要凉了。'));
  await turn('春茶的确好。',payload('小主慢用。'));
  await end({taskUpdates:[{...replyTask(quote),kind:'faction-invitation-reply'}],
    statePatch:{pending:{add:['答复沈美人入系邀请']}}});
  assert.equal(run('state.pending?.length||0'),0);
  assert.equal(run('protagonistFactionOf(state)'),null);
});

async function letterRun(wait=1){
  const f=fixture();
  await f.turn(invite,payload('请容我回去想一想，定会亲自回信。'),{wait});
  f.run(`next();sceneCtx=null;phase='FOCUS_SELECT';
    const job=dueTalkFactionLetter(),letters=[],closed=[];
    callModel=()=>new Promise((resolve,reject)=>letters.push({resolve,reject}));
    const answer=(over={})=>letters[0].resolve(JSON.stringify({narrative:'',factionLetter:{
      id:job.id,npc:'沈美人',decision:'join',text:'我已想清楚了，愿投娘娘这一系。',...over}}));
    UI.showBusy=()=>{};UI.hideBusy=()=>closed.push(state.turn);
    Game._endXunOpening=()=>true;`);
  return f;
}
test('私信实际入口只结本旬本人原单，不给漏号的来信补号，换档和晚到失败均不关闭新旬等待',async()=>{
  for(const [change,reply,expected] of [
    ['','answer()','入系'],['','answer({id:undefined})','未成'],['','answer({npc:"王贵妃"})','未成'],
    ['state.turn++','answer()','迟到'],['state.turn++','letters[0].reject(Error("旧信"))','迟到'],
    ['state=JSON.parse(JSON.stringify(state))','answer()','迟到'],
    ['job.work.note="已另约"','answer()','改口'],['job.work.due=9','letters[0].reject(Error("旧信"))','改口'],
    ['state.pending=[JSON.parse(JSON.stringify(job))]','answer()','改口']
  ]){
    const {run}=await letterRun();
    const pending=run('Game._requestFactionLetter(job)');
    run('Game._requestFactionLetter(job)');
    assert.equal(run('letters.length'),1);
    run(change+';'+reply);
    await pending;
    assert.equal(run('closed.length'),expected==='迟到'?0:1);
    assert.equal(run('state.pending.length'),['入系','未成'].includes(expected)?0:1);
    assert.equal(run('state.npcs.沈美人.faction'),expected==='入系'?'含凉殿一系':'披香殿一系');
  }
});
test('已承诺另行回信但没给具体日期，沿用下旬。原单重读、接口失败和旬后续办不再重复发信',async()=>{
  const {run}=await letterRun(null);
  assert.equal(run('job.work.due'),5);
  run('delete job.work.due;state.pending=normalizePending(state.pending,state.turn)');
  assert.equal(run('dueTalkFactionLetter().work.due'),5);
  const pending=run('Game._requestFactionLetter(dueTalkFactionLetter())');
  run('letters[0].reject(Error("未取得回信"))');
  await pending;
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.npcs.沈美人.faction'),'披香殿一系');
  assert.match(run('npcLifeReadyNews().find(x=>x.kind==="派系/回音").text'),/未能取得回信/);
  run('next();Game._requestFactionLetter(job)');
  assert.equal(run('letters.length'),1);
});
