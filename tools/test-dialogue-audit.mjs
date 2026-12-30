// 只在 Node VM 中输入已显示的实录与确定的结构化回包。无网络、浏览器、游戏启动或真实档案。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const scripts=['content','rules','social-visits','wardrobe','storage','model','ui','game','life-endings']
  .map(name=>new vm.Script(readFileSync('js/'+name+'.js','utf8'),{filename:name+'.js'}));
const player=(text='甲',listener='方嫔')=>({who:'me',text,listener});
const say=(text='乙',name='方嫔')=>({who:'npc',text,name});
const act=(text='丙',name='方嫔')=>say('（'+text+'）',name);
const pair=(id='方嫔')=>[player('甲',id),say('乙',id)];
const list=rows=>JSON.parse(JSON.stringify(rows));
function fixture(who='方嫔'){
  const data=new Map();
  const ctx=vm.createContext({console,window:{addEventListener(){}},setTimeout(){},clearTimeout(){},navigator:{},location:{search:''},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){return {classList:{add(){},remove(){},contains(){return false}}}}},
    localStorage:{getItem:key=>data.get(key)||null,setItem:(key,val)=>data.set(key,val)}});
  scripts.forEach(f=>f.runInContext(ctx));
  const run=src=>vm.runInContext(src,ctx);
  ctx.focusId=who;
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{emperor:{name:'周景明'}},emperor:{},energy:20,
      protagonist:{name:'闻人令仪',rank:'妃',silver:20,attributes:{忌惮:65},skills:{},maids:['抱琴']},
      npcs:{方嫔:{name:'方嫔',rank:'嫔',known:true,silver:9,skills:{棋:60}},
        沈美人:{name:'沈美人',rank:'美人',known:true,silver:2,realName:'沈瑶',favor:10,fear:15},
        唐才人:{name:'唐才人',rank:'才人',known:false},抱琴:{name:'抱琴',rank:'宫女',known:true},
        王贵妃:{name:'王贵妃',rank:'贵妃',known:true},皇帝:{name:'皇帝',rank:'天子',known:true}},
      servantIds:['抱琴'],relationships:{皇帝:{type:'宠爱',value:52},方嫔:{type:'好感',value:55},沈美人:{type:'好感',value:40}},
      inventory:[],pending:[],chronicle:[],plots:[],npcLife:{turn:4,news:[]},factions:[]};
    const reset=()=>{sceneCtx={who:focusId,cast:[focusId],lines:[],standalone:true};phase='EVENT_CHOICE'};
    reset();
    const reload=()=>{state=JSON.parse(JSON.stringify(state));state.pending=normalizePending(state.pending,state.turn);
      state.dialogueReceipts=recentDialogueReceipts(state.dialogueReceipts,state.turn);SocialVisits.normalize(state);reset()};
    UI.updateStatusbar=UI.flashDeltas=UI.actResult=UI.sheetBack=schedulePalaceNotices=toast=logXunAction=()=>{};
    Game.quoteBubble=()=>{};const notices=[];Game.bubble=(who,name,text)=>notices.push(text);
    const requests=[];storyInk=()=>null;
    callModel=async(msg,opts)=>{
      if(opts.expect!=='dialogueReview')throw Error('意外请求');
      requests.push(JSON.parse(opts.messages.at(-1).content));
      if(!responses.length)throw Error('无模拟回包');
      return responses.shift();
    };
    async function audit(){
      const ctx=sceneCtx,rows=Game.sceneItemReviewRows(ctx),items=Game.sceneItemCandidates(ctx,rows),entries=dialogueTaskEntries(state,ctx);
      const p=primary;
      await Game.reviewDialogue(p,ctx,rows,entries,items,closing);
      Game.settleSceneItemReview(p,ctx,items,rows);
      Game.dialogueTaskResult(p,entries,'',ctx,{review:rows});
      return p;
    }
  `);
  const audit=async(lines,answer,options={})=>{
    ctx.linesIn=lines;
    run('sceneCtx.lines.push(...linesIn)');
    ctx.primary={dialogueCheck:'action',statePatch:{},...options.primary};
    ctx.closing=!!options.end;
    ctx.responses=answer===null?[]:[JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[],...answer}),...(options.more||[]).map(x=>JSON.stringify(x))];
    return run('audit()');
  };
  return {run,audit,get s(){return run('state')},get scene(){return run('sceneCtx')}};
}
const give={sender:'player',recipient:'方嫔',item:'折扇',id:'I1',count:2,gift:true,status:'accepted',line:'L1',answerLine:'L2'};
const incoming={sender:'方嫔',recipient:'player',item:'桂花糕',count:1,gift:true,status:'accepted',line:'L1',answerLine:'L2'};
const pay={status:'paid',target:'recipient',basis:'L1',line:'L2',amount:2.75,gift:true};
const duty={op:'accept',decision:'accepted',effective:true,nonSilver:true,scope:'ordinary',basis:'L1',line:'L2',part:1,topic:'带信',wait:2};
const money=s=>[s.protagonist.silver,s.npcs.方嫔.silver,s.npcs.沈美人.silver];

test('同件分送、同名异物、跨轮稳定编号、收场复核和原物退还',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:3,note:'朱笔',crafted:true},{name:'折扇',count:1,note:'墨笔',crafted:true}];
  await f.audit(pair(),{itemTransfers:[give,give]});
  assert.deepEqual(f.s.inventory.map(x=>x.count),[1,1]);
  assert.equal(f.s.relationships.方嫔.value,56);
  const id=f.s.dialogueReceipts[0].transferId;
  await f.audit(pair(),{itemTransfers:[give,{...give,count:1,line:'L3',answerLine:'L4'}]});
  assert.equal(f.s.inventory[0].note,'墨笔');
  await f.audit([],{itemTransfers:[{...give,count:1}]},{end:true});
  assert.equal(f.s.inventory[0].note,'墨笔');
  assert.equal(f.run('requests.at(-1).items[0].id'),'I2');
  assert.equal(f.run('JSON.parse(localStorage.getItem(SV.auto)).state.inventory.length'),1);
  f.run('reload()');
  const back={kind:'item',npc:'方嫔',returnId:id,target:'player',stage:'returned',handed:true,item:'折扇',count:2,line:'L1',answerLine:'L2'};
  await f.audit([act(),player()],{dialogueFacts:[back,back],itemTransfers:[{...incoming,item:'折扇'}]});
  assert.equal(f.s.inventory.length,2);
  assert.equal(f.s.inventory[1].note,'朱笔');
  assert.equal(f.s.inventory[1].count,2);
  f.run('reload()');
  await f.audit([act(),player()],{dialogueFacts:[back]});
  assert.equal(f.s.inventory.length,2);
  assert.equal(f.s.relationships.方嫔.value,57);
});
test('原物不明、在陈设、受保护、数量非法或非本人接手均不出库',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:3},{name:'折扇',displayed:true,count:1},{name:'函',count:1,plotId:'p'},{name:'珠',count:1,src:'御赐'}];
  const bad=[...[-1,0,1.5,4,'1',null].map(count=>({...give,count})),{...give,id:'I2'},{...give,recipient:'沈美人'},
    {...give,answerLine:'L1'},{...give,status:'refused'},{...give,handed:false},{...give,status:'withdrawn'},{...give,effective:false}];
  await f.audit(pair(),{itemTransfers:bad});
  assert.equal(f.run('requests[0].items.length'),1);
  assert.equal(f.s.inventory[0].count,3);
  assert.equal(f.s.relationships.方嫔.value,55);
});
test('求取后递来、本人跨轮收下、来礼库存及拒礼',async()=>{
  const f=fixture();
  f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:3}];
  const item={...incoming,count:2,line:'L2',answerLine:undefined,status:'handed'};
  await f.audit([player(),act()],{itemTransfers:[item]});
  assert.equal(f.s.inventory.length,0);
  await f.audit([player('丁')],{itemTransfers:[{...item,offerId:'G1',answerLine:'L3',status:'accepted'}]});
  assert.equal(f.s.inventory[0].count,2);
  assert.equal(f.s.npcs.方嫔.inventory[0].count,1);
  f.run('reload();state.turn++');
  await f.audit([say(),player()],{itemTransfers:[{...incoming,status:'refused'}]});
  assert.equal(f.s.inventory[0].count,2);
  assert.equal(f.s.npcs.方嫔.inventory[0].count,1);
});
test('未承诺、假设、仅展示、无库存多件和传闻不交割',async()=>{
  const f=fixture();
  await f.audit([say(),player()],{itemTransfers:[{...incoming,count:2},{...incoming,status:'offered'}]});
  assert.equal(f.s.inventory.length,0);
  f.run('reset()');
  await f.audit([{...say(),rumor:true},player()],{itemTransfers:[incoming]});
  assert.equal(f.s.inventory.length,0);
});
test('在途实物以原单、数量和本人新证据销单；未收件者不可提前知情',async()=>{
  const f=fixture('抱琴');
  f.s.inventory=[{name:'折扇',count:3,note:'原件'}];
  await f.audit(pair('抱琴'),{itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}]});
  assert.equal(f.s.inventory[0].count,1);
  const id=f.s.pending[0].id;
  const report={id,carrier:'抱琴',target:'方嫔',item:'折扇',count:2,line:'L2',status:'received'};
  await f.audit([],{proxyReports:[report]},{end:true});
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.npcs.方嫔.memories,undefined);
  f.run("reload();state.turn++;sceneCtx.who='方嫔'");
  assert.equal(f.run("compactState(state,'').pending.length"),0);
  assert.equal(f.run('playerKnownChronicle(state).length'),0);
  assert.equal(f.s.pending[0].proxyGift.item.count,2);
  await f.audit(pair(),{proxyReports:[{...report,count:1}]});
  assert.equal(f.s.pending.length,1);
  await f.audit([],{proxyReports:[report]},{end:true});
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.relationships.方嫔.value,56);
  assert.ok(f.s.npcs.方嫔.memories.length);
});
test('代递交接与拒收退回不加信使或收件人好感，原物带回一次',async()=>{
  const f=fixture('抱琴');
  f.s.inventory=[{name:'折扇',count:2,quality:'绝品'}];
  await f.audit(pair('抱琴'),{itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}]});
  const id=f.s.pending[0].id;
  f.run('reload()');
  const report={id,carrier:'抱琴',target:'方嫔',item:'折扇',count:2,line:'L2',status:'returned'};
  await f.audit(pair('抱琴'),{proxyReports:[report]});
  await f.audit([],{proxyReports:[report]},{end:true});
  assert.equal(f.s.pending.length,0);
  assert.deepEqual(list(f.s.inventory.map(x=>[x.quality,x.count])),[['绝品',2]]);
  assert.equal(f.s.relationships.方嫔.value,55);
});

test('直接赏银按分入账，同一授权不因金额修订重扣，跨场只凭原款退还一次',async()=>{
  const f=fixture();
  await f.audit(pair(),{payments:[pay,{...pay,amount:5,fresh:true}]});
  assert.deepEqual(money(f.s),[20,9,2]); // 一份授权有两种金额，等复核明确。
  await f.audit(pair(),{payments:[pay,pay]});
  await f.audit([],{payments:[{...pay,amount:5,fresh:true}]},{end:true});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);
  const id=f.s.dialogueReceipts[0].transferId;
  f.run('reload();state.turn++');
  const back={kind:'silver',stage:'returned',payer:'player',target:'方嫔',amount:2.75,handed:true,line:'L2',returnId:id};
  await f.audit([player(),act()],{dialogueFacts:[{...back,amount:3},{...back,returnId:'other'}]});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);
  await f.audit([],{dialogueFacts:[back,back]},{end:true});
  assert.deepEqual(money(f.s),[20,9,2]);
  f.run('reload()');
  await f.audit([player(),act()],{dialogueFacts:[back]});
  assert.deepEqual(money(f.s),[20,9,2]);
});
test('同额追加须新授权新接手，条件未成、余额不足、无效小数、错人不付',async()=>{
  const f=fixture();
  const bad=[...[0,-1,1e-10,1.005,'1',21].map(amount=>({...pay,amount})),{...pay,status:'pending'},{...pay,handed:false},
    {...pay,target:'沈美人'},{...pay,line:'L1'},{...pay,authorized:false}];
  await f.audit(pair(),{payments:bad});
  assert.deepEqual(money(f.s),[20,9,2]);
  await f.audit(pair(),{payments:[pay,{...pay,fresh:true,basis:'L3',line:'L4'}]});
  assert.deepEqual(money(f.s),[14.5,14.5,2]);
  await f.audit([],{payments:[pay,{...pay,fresh:true,basis:'L3',line:'L4'}]},{end:true});
  assert.deepEqual(money(f.s),[14.5,14.5,2]);
});
for(const status of ['received','returned']){
  test('银款代递、信使非受益人、读档后原单复命 '+status,async()=>{
    const f=fixture('抱琴');
    const held={...pay,status:'held',target:'方嫔',carrier:'抱琴',wait:2};
    await f.audit(pair('抱琴'),{payments:[pay,held]});
    assert.deepEqual(money(f.s),[17.25,9,2]);
    assert.equal(f.s.pending.length,1);
    assert.equal(f.s.npcs.方嫔.memories,undefined);
    assert.equal(f.s.npcs.抱琴.silver,undefined);
    const deliveryId=f.s.pending[0].id;
    const end={deliveryId,status,line:'L2'};
    await f.audit([],{deliveryResults:[end]},{end:true});
    assert.equal(f.s.pending.length,1);
    f.run('reload();state.turn++');
    await f.audit(pair('抱琴'),{deliveryResults:[{...end,amount:2.5}]});
    assert.equal(f.s.pending.length,1);
    await f.audit([],{deliveryResults:[end]},{end:true});
    assert.equal(f.s.pending.length,0);
    assert.deepEqual(money(f.s),status==='received'?[17.25,11.75,2]:[20,9,2]);
    assert.equal(f.s.relationships.方嫔.value,status==='received'?56:55);
    f.run('reload()');
    await f.audit(pair('抱琴'),{deliveryResults:[end]});
    assert.deepEqual(money(f.s),status==='received'?[17.25,11.75,2]:[20,9,2]);
  });
}
test('来银只动实际出资人的私银，承诺到期无钱时失败，改口不复放',async()=>{
  const f=fixture();
  const silver={kind:'silver',target:'player',payer:'方嫔',amount:4,stage:'done',line:'L2',handed:true};
  await f.audit(pair(),{dialogueFacts:[{...silver,payer:'沈美人'},{...silver,handed:false}]});
  assert.deepEqual(money(f.s),[20,9,2]);
  await f.audit([],{dialogueFacts:[silver,silver]},{end:true});
  assert.deepEqual(money(f.s),[24,5,2]);
  const promise={...silver,amount:5,stage:'promised',effective:true,wait:1,handed:false,line:'L4'};
  await f.audit(pair(),{dialogueFacts:[promise]});
  assert.equal(f.s.pending.length,1);
  f.run('reload();state.npcs.方嫔.silver=2;state.turn++;dialogueEffectTick(state);dialogueEffectTick(state)');
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.dialogueReceipts.at(-1).stage,'failed');
  assert.deepEqual(money(f.s),[24,2,2]);
});

test('多件委托在同一答复逐项立单，原编号改期、拒绝、重放与换档',async()=>{
  const f=fixture();
  const tasks=[duty,{...duty,topic:'请示',scope:'petition',target:'皇帝',part:2,wait:1},
    {...duty,topic:'核实',scope:'inquiry',target:'沈美人',part:3,wait:3}];
  await f.audit(pair(),{taskUpdates:tasks});
  assert.equal(f.s.pending.length,3);
  assert.deepEqual(list(f.s.pending.map(x=>x.work.due)),[6,5,7]);
  assert.equal(f.s.npcs.皇帝.memories,undefined);
  assert.equal(f.s.pending[1].dialogueTask.npc,'方嫔');
  assert.equal(f.s.pending[1].dialogueTask.target,'皇帝');
  const reschedule={op:'reschedule',id:'T2',basis:'L3',confirmLine:'L4',wait:4};
  const withdraw={op:'done',id:'T1',line:'L3',stage:'withdrawn'};
  await f.audit(pair(),{taskUpdates:[reschedule,withdraw,{...duty,fresh:true,topic:'换说法'}]},
    {more:[{taskClosures:[{id:'T2',stage:'rescheduled',line:'L4'},{id:'T1',stage:'withdrawn',line:'L3'}]}]});
  assert.equal(f.s.pending.length,2);
  assert.deepEqual(list(f.s.pending.map(x=>x.work.due)),[8,7]);
  assert.equal(f.s.dialogueTaskClosed[0].stage,'withdrawn');
  await f.audit([say('丁')],{taskUpdates:[{id:'T3',op:'done',stage:'refused',line:'L5'}]},
    {more:[{taskClosures:[{id:'T3',stage:'refused',line:'L5'}]}]});
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].dialogueTask.origin.part,2);
  assert.equal(f.s.dialogueTaskClosed[1].stage,'refused');
  await f.audit([],{taskUpdates:[...tasks,withdraw,reschedule]},{end:true});
  assert.equal(f.s.pending.length,1);
  f.run('reload();state.turn++');
  await f.audit(pair(),{taskUpdates:[{id:'T1',op:'done',stage:'done',line:'L2'}]});
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.protagonist.rank,'妃');
  assert.equal(f.s.dialogueTaskClosed.at(-1).success,true);
});
test('承领请示与实际批准分开，不能消除或更换未知对象，不能代决',async()=>{
  const f=fixture();
  const ask={...duty,scope:'petition',target:'皇帝'};
  await f.audit(pair(),{taskUpdates:[{...ask,target:'唐才人'},{...ask,target:'不存在'},
    {...duty,scope:'residence'},{...duty,scope:'power'},{...duty,scope:'rank'},{...duty,scope:'special'},
    {...duty,decision:'refused'},{...duty,confirmed:false},{...duty,effective:false}]});
  assert.equal(f.s.pending.length,0);
  await f.audit(pair(),{taskUpdates:[{...ask,basis:'L3',line:'L4'}]});
  assert.equal(f.s.pending.length,1);
  await f.audit(pair(),{taskUpdates:[{op:'done',id:'T1',stage:'done',target:'沈美人',line:'L6'}]});
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].dialogueTask.target,'皇帝');
  assert.equal(f.s.protagonist.rank,'妃');
});
test('普通进展不改期限，旁人不能代复命、改派或冒充本人承诺',async()=>{
  const f=fixture();
  await f.audit(pair(),{taskUpdates:[duty]});
  await f.audit(pair(),{taskUpdates:[{op:'update',id:'T1',stage:'working',line:'L4',wait:6}]});
  assert.equal(f.s.pending[0].work.due,6);
  f.scene.who='沈美人';
  f.scene.cast=['方嫔','沈美人'];
  assert.equal(f.run('dialogueTaskEntries(state,sceneCtx).length'),0);
  await f.audit(pair('沈美人'),{taskUpdates:[{op:'done',stage:'done',id:'T1',line:'L6'},
    {op:'reschedule',id:'T1',basis:'L5',confirmLine:'L6',wait:4},
    {op:'done',id:'T1',stage:'withdrawn',line:'L5'}]});
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].work.due,6);
  f.run('reload();state.turn=6');
  await f.audit(pair(),{taskUpdates:[{op:'reschedule',id:'T1',basis:'L1',confirmLine:'L2',wait:3}]});
  assert.equal(f.s.pending[0].work.due,6);
});
test('缺少复核、截断和空结果不能回退执行原叙事的银物、销单及命令',async()=>{
  const f=fixture();
  await f.audit(pair(),{taskUpdates:[duty]});
  const primary={taskUpdates:[{id:'T1',op:'done',stage:'done',result:'success',line:'L4'}],
    dialogueFacts:[{kind:'silver',stage:'done',target:'player',payer:'方嫔',amount:1,line:'L4',handed:true}],
    residenceMove:{kind:'assign',stage:'ordered',line:'L3',target:'沈美人',wait:0}};
  await f.audit(pair(),null,{primary:{...primary}});
  await f.audit([],{}, {primary:{...primary},end:true});
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.protagonist.silver,20);
  assert.equal(f.s.world.residence,undefined);
});

const invite={kind:'visit',from:'player',stage:'proposed',activity:'tea',effective:true,basis:'L1',line:'L2',wait:0};
test('正式相邀与按钮共享本旬名额、精力、拒绝和赴约结算',async()=>{
  for(const roll of [0,0.999]){
    const f=fixture();
    f.run('Math.random=()=>'+roll);
    await f.audit(pair(),{dialogueFacts:[invite,invite]});
    assert.equal(f.s.energy,15);
    assert.equal(f.s.inviteTurn,4);
    assert.equal(f.s.socialVisits.length,1);
    assert.equal(f.s.socialVisits[0].status,roll?'declined':'booked');
    f.run('reload()');
    await f.audit(pair(),{dialogueFacts:[invite]});
    assert.equal(f.s.energy,15);
    if(!roll){
      assert.ok(f.run('SocialVisits.commit({id:state.socialVisits[0].id,food:[]})'));
      assert.equal(f.run('SocialVisits.commit({id:state.socialVisits[0].id,food:[]})'),false);
    }
  }
});
test('不能跨旬开帖、欠费、禁足、向宫人或不在宫中者发帖',async()=>{
  for(const [who,setup] of [['方嫔','state.energy=4'],['方嫔','state.npcLife.downfall={cold:true}'],
    ['抱琴',''],['皇帝','state.emperor.absence={reason:"出巡"}'],['方嫔','state.inviteTurn=4']]){
    const f=fixture(who);f.run(setup);
    const before=f.s.energy;
    await f.audit(pair(who),{dialogueFacts:[invite]});
    assert.equal(f.s.energy,before);
    assert.equal(f.s.socialVisits?.length||0,0);
  }
  const f=fixture();
  await f.audit(pair(),{dialogueFacts:[{...invite,wait:1},{...invite,activity:'other'}]});
  assert.equal(f.s.energy,20);
});
test('来帖须玩家答复。撤回未应帖子和谢绝不算失约，已订不能靠撤回规避失约',async()=>{
  for(const stage of ['done','withdrawn','refused']){
    const f=fixture();
    const offer={...invite,from:'npc',basis:undefined};
    await f.audit(pair(),{dialogueFacts:[offer]});
    assert.equal(f.s.socialVisits[0].status,'offered');
    const id=f.s.socialVisits[0].id;
    await f.audit([player()],{dialogueFacts:[{...offer,id,stage,answerLine:'L3'}]});
    assert.equal(f.s.socialVisits[0].status,({done:'booked',withdrawn:'cancelled',refused:'declined'})[stage]);
    assert.equal(f.s.energy,20);
    await f.audit([say()],{dialogueFacts:[{...offer,id,stage:'withdrawn',line:'L4'}]});
    assert.equal(f.run('SocialVisits.expire(state).length'),stage==='done'?1:0);
    assert.equal(f.run('SocialVisits.expire(state).length'),0);
  }
});
test('御前引荐须本人双行，合格族妹即时结一次，读档沿用冷却，未动夜账',async()=>{
  const f=fixture('皇帝');
  f.s.familyHouse={sister:'沈美人'};
  const introduction={kind:'introduction',stage:'done',target:'沈美人',line:'L2',basis:'L1',effective:true};
  await f.audit([player('甲','方嫔'),say('乙','皇帝')],{dialogueFacts:[introduction]});
  assert.equal(f.s.npcs.沈美人.favor,10);
  await f.audit(pair('皇帝'),{dialogueFacts:[{...introduction,line:'L4',basis:'L3'}]});
  assert.equal(f.s.npcs.沈美人.favor,12);
  assert.equal(f.s.npcs.沈美人.fear,16);
  assert.equal(f.s.npcs.沈美人.memories,undefined);
  assert.equal(f.s.bedchamber,undefined);
  f.run('reload()');
  await f.audit(pair('皇帝'),{dialogueFacts:[introduction]});
  assert.equal(f.s.npcs.沈美人.favor,12);
});
const faction={kind:'faction',stage:'promised',action:'wait',from:'甲系',to:'乙系',wait:1,line:'L2',basis:'L1',effective:true};
function ally(){
  const f=fixture('沈美人');
  f.s.factions=[{name:'甲系',leader:'王贵妃',members:['沈美人']},{name:'乙系',player:true,leader:'闻人令仪',members:[]}];
  f.s.npcs.沈美人.faction='甲系';
  return f;
}
test('同样台词可表示不同决定，派系去留仅按结构化阶段和当前名册办理',async()=>{
  for(const action of ['wait','join','leave']){
    const f=ally();
    await f.audit(pair('沈美人'),{dialogueFacts:[{...faction,action,to:action==='leave'?'':'乙系',stage:action==='wait'?'promised':'done'}]});
    assert.equal(f.s.npcs.沈美人.faction,({wait:'甲系',join:'乙系',leave:''})[action]);
    assert.equal(f.s.pending.length,action==='wait'?1:0);
  }
});
test('商议撤回、来信拒绝和无法改投均保留原系，过期或串单不会改名册',async()=>{
  for(const decision of ['join','refuse','withdrawn','full','invalid']){
    const f=ally();
    await f.audit(pair('沈美人'),{dialogueFacts:[faction]});
    const row=f.s.pending[0];
    if(decision==='withdrawn'){
      await f.audit([player('丁','沈美人')],{dialogueFacts:[{...faction,id:row.id,line:'L3',basis:undefined,stage:'withdrawn'}]});
    }else{
      f.run('reload();state.turn++');
      if(decision==='full')f.s.factions[1].members=Array(12).fill('方嫔');
      f.run('applyTalkFactionLetter(state,dueTalkFactionLetter(),'+JSON.stringify({
        id:decision==='invalid'?'wrong':row.id,npc:'沈美人',decision:decision==='refuse'?'refuse':'join',text:'已作决定。'})+')');
    }
    assert.equal(f.s.pending.length,0);
    assert.equal(f.s.npcs.沈美人.faction,decision==='join'?'乙系':'甲系');
  }
});
test('已掌本席才可派差，角色和席号绑定，拒任和本人辞差不能强派',async()=>{
  const f=fixture();
  f.run("state.feastOffice={job:{serial:xunSerial(state.time),host:FEAST_ME,name:'宴',lead:'',second:'',refused:[]}}");
  const job=f.s.feastOffice.job;
  const office={kind:'office',stage:'done',effective:true,target:'player',serial:job.serial,basis:'L1',line:'L2',action:'lead'};
  await f.audit(pair(),{dialogueFacts:[{...office,serial:0},{...office,action:'second'}]});
  assert.equal(job.lead,'');
  assert.equal(job.second,'');
  await f.audit(pair(),{dialogueFacts:[{...office,basis:'L3',line:'L4'}]});
  assert.equal(job.lead,'方嫔');
  assert.equal(f.s.pending.length,1);
  await f.audit([say()],{dialogueFacts:[{...office,line:'L5',basis:undefined,stage:'withdrawn'}]});
  assert.equal(job.lead,'');
  assert.equal(f.s.pending.length,0);
  assert.ok(job.refused.includes('方嫔'));
});
const decree={kind:'rank',npc:'皇帝',target:'player',stage:'done',effective:true,decreed:true,line:'L2'};
test('口头晋位不自动下旨，明确帝令走晋位闸门，不能当旬再降',async()=>{
  const f=fixture('皇帝');
  f.run("state.turn=5;state.time.month=2;state.time.xun='下旬';state.protagonist.rank='从九品官女子';state.protagonist.attributes.忌惮=99;state.rankProg={break:1,breakTurn:5,merit:1};state.relationships.皇帝.value=0");
  const rank=f.run('promotionResult(rankLadder(state))');
  await f.audit(pair('皇帝'),{dialogueFacts:[{...decree,rank,stage:'promised',decreed:false,wait:1}]});
  assert.equal(f.s.pending.length,1);
  f.run('reload();state.turn++;dialogueEffectTick(state)');
  assert.equal(f.s.protagonist.rank,'从九品官女子');
  f.run('state.rankProg.break=1;state.rankProg.breakTurn=state.turn');
  await f.audit(pair('皇帝'),{dialogueFacts:[{...decree,rank}]});
  assert.equal(f.run('rankTitleOf(state.protagonist.rank)'),rank);
  await f.audit(pair('皇帝'),{dialogueFacts:[{...decree,rank:'官女子',line:'L4'}]});
  assert.equal(f.run('rankTitleOf(state.protagonist.rank)'),rank);
});
test('位份只得由帝正式裁定，降位走原有下一级，不可越级或依传闻',async()=>{
  const f=fixture('皇帝');
  const rank=f.run("courtLower(state,'妃')");
  await f.audit(pair('皇帝'),{dialogueFacts:[{...decree,rank:'官女子'},{...decree,rank,decreed:false}]});
  assert.equal(f.s.protagonist.rank,'妃');
  await f.audit(pair('皇帝'),{dialogueFacts:[{...decree,rank,line:'L4'}]});
  assert.equal(f.run('rankTitleOf(state.protagonist.rank)'),rank);
});
const residence={kind:'assign',stage:'ordered',target:'player',wait:1,line:'L2'};
function room(who='皇帝'){
  const f=fixture(who);
  f.run("state.world.residence='玉堂殿正殿';state.world.mainPalace='玉堂殿';residenceNormalize(state)");
  return f;
}
test('迁令有权、预约占位、撤回和到期实际搬迁，旁人不可取消',async()=>{
  for(const cancel of [true,false]){
    const f=room(),old=f.s.world.residence;
    const palace=f.run("residenceOptions(state,'player').find(p=>p!==state.world.mainPalace)");
    assert.ok(palace);
    await f.audit(pair('皇帝'),{residenceMove:{...residence,palace}});
    assert.equal(f.s.world.residence,old);
    assert.equal(f.s.world.residenceOrders.length,1);
    await f.audit(pair(cancel?'皇帝':'方嫔'),{residenceMove:{...residence,kind:'cancel',line:'L4',wait:0,palace}});
    assert.equal(f.s.world.residenceOrders.length,cancel?0:1);
    f.run('reload();state.turn++;residenceTick(state);residenceTick(state)');
    assert.equal(f.s.world.residence,cancel?old:palace+'正殿');
    assert.equal(f.s.world.residenceOrders.length,0);
  }
});

// 经过与自由接话相同的请求出口。仅注入本地 JSON，保留上屏、复核、结算、保存的先后顺序。
function scriptedInteraction(f){
  f.run(`
    Game.chatBusy=Game.renderSceneOpts=Game.sceneMeta=Game.scrollChatEnd=Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;
    Game.sayParts=parts=>{for(const p of parts)sceneCtx.lines.push({who:'npc',name:p.who,text:p.type==='act'?'（'+p.text+'）':p.text})};
    Game.handleCallErr=e=>{globalThis.issue=e};
    Game.escapeStuck=()=>{throw Error('结算失败')};
    const reviewFixture=callModel;
    callModel=(msg,opts)=>opts.expect==='dialogueReview'?reviewFixture(msg,opts):Promise.resolve(JSON.stringify(story));
    buildSceneSystem=()=>'';
    const step=()=>{
      const text='甲'+sceneCtx.lines.length;
      Game.recordLine('me',text);
      Game.requestScene('本轮',text,100,true,true,false,gift,perf);
    };
  `);
  return async({answer,story={},gift=null,perf=null})=>{
    const next={scene:{who:'方嫔',state:'ongoing',parts:[{type:'say',who:'方嫔',text:'乙'+f.scene.lines.length}]},...story};
    const answers=answer?[JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[],...answer})]:[];
    f.run('globalThis.responses='+JSON.stringify(answers)+';globalThis.story='+JSON.stringify(next)+';globalThis.perf='+JSON.stringify(perf));
    f.run("globalThis.gift="+(gift!=null?"{item:state.inventory["+gift+"],who:'方嫔',intentText:'甲',canTransfer:true}":"null")+";step()");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.run('globalThis.issue?.stack'),undefined);
    assert.equal(f.run('phase'),'EVENT_CHOICE');
  };
}
test('物品按钮、后续接手和收场只交割选中原件一次，附言逐件另核',async()=>{
  const f=fixture(),next=scriptedInteraction(f);
  f.s.inventory=[{name:'折扇',count:2,note:'旧藏'},{name:'折扇',count:2,note:'新作'}];
  const gift={...give,count:1,id:'I2'};
  await next({gift:1,story:{itemOutcome:'gift_retained',giftOfferOpen:true},answer:{itemTransfers:[{...gift,status:'offered'}]}});
  assert.equal(f.scene.pendingGift?.item,f.s.inventory[1]);
  await next({story:{dialogueCheck:'action'},answer:{itemTransfers:[{...gift,answerLine:'L4'}],taskUpdates:[{...duty,part:2,basis:'L3',line:'L4'}]}});
  assert.equal(f.scene.pendingGift,null);
  assert.equal(f.s.pending.length,1);
  assert.deepEqual(f.s.inventory.map(it=>it.count),[2,1]);
  assert.equal(f.s.dialogueReceipts.filter(x=>x.kind==='item').length,1);
  await f.audit([],{itemTransfers:[{...gift,answerLine:'L4'}]},{end:true});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[2,1]);
});
test('选中原件不能顶替；同一提议撤回后不可用旧授权扣件',async()=>{
  const f=fixture(),next=scriptedInteraction(f);
  f.s.inventory=[{name:'折扇',count:2},{name:'折扇',count:3}];
  await next({gift:1,story:{itemOutcome:'gifted'},answer:{itemTransfers:[give]}});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[2,3]);
  const selected={...give,id:'I2'};
  await f.audit(pair(),{itemTransfers:[selected,{...selected,status:'withdrawn',answerLine:'L3'}]});
  assert.equal(f.scene.itemSelections[0].closed,true);
  await f.audit([],{itemTransfers:[{...selected,answerLine:'L4'}]},{end:true});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[2,3]);
  assert.equal(f.s.relationships.方嫔.value,55);
});
test('物品与献艺轮复核失败不凭主回包扣件、送钱、办差或写假记忆；实际献艺耗费仍保留',async()=>{
  const f=fixture(),next=scriptedInteraction(f);
  f.s.inventory=[{name:'折扇',count:2}];
  const story={itemOutcome:'gifted',dialogueCheck:'action',taskUpdates:[duty],payments:[pay],itemTransfers:[give],
    statePatch:{pending:{add:[{title:'甲'}]},'protagonist.silver':15,'inventory.add':[{name:'桂花糕'}],npcMemory:{方嫔:'甲'}}};
  await next({gift:0,story});
  await next({perf:{kind:'perform',who:'方嫔',cost:4,beforeEnergy:20},story});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[2]);
  assert.deepEqual(money(f.s),[20,9,2]);
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.energy,16);
});
test('真实原物与同名旧藏的后续授权独立；已谢绝同名物可另提、重放不重收',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'桂花糕',note:'旧藏',count:2}];
  await f.audit([say(),player()],{itemTransfers:[{...incoming,status:'refused'}]});
  await f.audit([act(),player()],{itemTransfers:[{...incoming,line:'L3',answerLine:'L4',fresh:true}]});
  assert.equal(f.s.inventory.length,2);
  await f.audit(pair(),{itemTransfers:[{...give,item:'桂花糕',count:1,line:'L5',answerLine:'L6'}]});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[1,1]);
  assert.equal(f.run('requests.at(-1).items[1].fromOffer'),'G2');
  await f.audit([],{itemTransfers:[{...incoming,line:'L3',answerLine:'L4',fresh:true}]},{end:true});
  assert.deepEqual(f.s.inventory.map(it=>it.count),[1,1]);
});
test('复核进行中切档、换旬、换场、换请求、改动实录或中止均不复用主回包',async()=>{
  for(const change of ['reload()','reset()','lastRequest={}','runEpoch++','state.turn++',
    'sceneCtx.lines.push({who:"me",text:"新授权",listener:"方嫔"})','sceneCtx.who="沈美人"']){
    const f=fixture();
    f.run('const oldCall=callModel;callModel=async(...args)=>{const response=await oldCall(...args);'+change+';return response}');
    await f.audit(pair(),{payments:[pay],taskUpdates:[duty]},{primary:{payments:[pay]}});
    assert.deepEqual(money(f.s),[20,9,2]);
    assert.equal(f.s.pending.length,0);
  }
});

for(const asset of ['实物','银钱']){
  test(asset+'更换经手人必须有授权、原单和双方动作，不能改投、回转或提前签收',async()=>{
    const f=fixture('抱琴'),cash=asset==='银钱';
    f.s.inventory=[{name:'折扇',count:3,note:'原件'}];
    f.s.npcs.青枝={name:'青枝',rank:'宫女',known:true};
    f.s.servantIds.push('青枝');
    await f.audit(pair('抱琴'),cash?{payments:[{...pay,status:'held',carrier:'抱琴',target:'方嫔',wait:2}]}:
      {itemTransfers:[{...give,recipient:'抱琴',target:'方嫔',wait:2}]});
    const {id,work}=f.s.pending[0];
    const move={kind:'handoff',deliveryId:id,payer:'player',carrier:'抱琴',npc:'抱琴',nextCarrier:'青枝',target:'方嫔',
      stage:'working',effective:true,handed:true,basis:'L3',line:'L4',answerLine:'L5',...(cash?{amount:2.75}:{item:'折扇',count:2})};
    const lines=[player('丁','抱琴'),act('戊','抱琴'),act('己','青枝')];
    await f.audit(lines,{dialogueFacts:[{...move,target:'沈美人'}]});
    assert.equal(f.s.pending[0].proxyGift.carrier,'抱琴');
    await f.audit([],{dialogueFacts:[{...move,basis:'L1'}]},{end:true});
    assert.equal(f.s.pending[0].proxyGift.carrier,'抱琴');
    await f.audit([player('庚','青枝')],{dialogueFacts:[move]});
    assert.equal(f.s.pending[0].proxyGift.carrier,'青枝');
    assert.equal(f.s.pending[0].id,id);
    assert.equal(f.s.pending[0].work.due,work.due);
    assert.equal(f.s.npcs.方嫔.memories,undefined);
    assert.equal(f.s.inventory[0].count,cash?3:1);
    assert.deepEqual(money(f.s),cash?[17.25,9,2]:[20,9,2]);
    const result=(carrier,line)=>cash?{deliveryResults:[{deliveryId:id,status:'received',line}]}:
      {proxyReports:[{id,carrier,target:'方嫔',item:'折扇',count:2,status:'received',line}]};
    await f.audit([],result('青枝','L5'),{end:true});
    assert.equal(f.s.pending.length,1);
    f.run("reload();state.turn++;sceneCtx.who='青枝'");
    assert.deepEqual(list(f.s.pending[0].proxyGift.handlers),['抱琴']);
    await f.audit([player('甲','青枝'),act('乙','青枝'),act('丙','抱琴')],{dialogueFacts:[{...move,carrier:'青枝',npc:'青枝',
      nextCarrier:'抱琴',basis:'L1',line:'L2',answerLine:'L3'}]});
    assert.equal(f.s.pending[0].proxyGift.carrier,'青枝');
    await f.audit([],result('抱琴','L3'),{end:true});
    assert.equal(f.s.pending.length,1);
    const prior=JSON.stringify(f.s.npcs.抱琴.memories);
    await f.audit(pair('青枝'),result('青枝','L5'));
    assert.equal(f.s.pending.length,0);
    assert.deepEqual(money(f.s),cash?[17.25,11.75,2]:[20,9,2]);
    assert.equal(f.s.relationships.方嫔.value,56);
    assert.equal(JSON.stringify(f.s.npcs.抱琴.memories),prior);
  });
}

function courtFixture(who='方嫔'){
  const f=fixture(who);
  f.s.npcLife.currents=[{id:'案甲',kind:'seal',step:0,actor:'王贵妃',victim:'方嫔',witness:'沈美人',moves:{},
    trail:[{notice:'已公开',title:'公报',about:['方嫔','沈美人'],turn:4,heard:4}]}];
  return f;
}
const warning={kind:'court',stage:'done',executed:true,effective:true,caseId:'案甲',revision:1,action:'warn',target:'方嫔',line:'L2',basis:'L1'};
test('未读、公报未指名、案卷已变、转述和未动手不得触发暗流行动',async()=>{
  for(const condition of ['unread','hidden','stale','reported','declined','wrong','none']){
    const f=courtFixture(),c=f.s.npcLife.currents[0];
    const fact={...warning};
    if(condition==='unread')delete c.trail[0].heard;
    if(condition==='hidden')c.trail[0].about=[];
    if(condition==='stale')c.trail.push({turn:4,title:'新进展'});
    if(condition==='reported')fact.executed=false;
    if(condition==='declined')fact.stage='refused';
    if(condition==='wrong')fact.target='沈美人';
    await f.audit(pair(),{dialogueFacts:condition==='none'?[]:[fact]});
    assert.equal(c.moves.warn,undefined,condition);
    if(condition==='unread'||condition==='hidden')assert.equal(f.run('requests[0].roles[0].court'),undefined);
  }
});
test('已知案件动作依原案办理，收场不重复，动过已封原件由原规则处分一次',async()=>{
  const f=courtFixture(),c=f.s.npcLife.currents[0];
  await f.audit(pair(),{dialogueFacts:[warning,warning]});
  assert.equal(c.moves.warn,true);
  assert.equal(c.trail.length,2);
  await f.audit([],{dialogueFacts:[warning]},{end:true});
  assert.equal(c.trail.length,2);
  c.step=1;f.scene.who='沈美人';
  const actCase={...warning,target:'沈美人',action:'protect',revision:2,basis:'L3',line:'L4'};
  await f.audit(pair('沈美人'),{dialogueFacts:[actCase]});
  assert.equal(c.moves.protect,true);
  const damage={...actCase,action:'destroy',revision:3,basis:'L5',line:'L6'};
  await f.audit(pair('沈美人'),{dialogueFacts:[damage]});
  assert.equal(c.moves.exposed,true);
  assert.equal(c.moves.destroy,undefined);
  assert.equal(f.s.relationships.皇帝.value,44);
  await f.audit([],{dialogueFacts:[damage]},{end:true});
  assert.equal(f.s.relationships.皇帝.value,44);
});
test('劝说沿用原开放条件和分量，改口撤下前次尚未生效的影响',async()=>{
  const f=fixture();
  const appeal={kind:'counsel',stage:'done',effective:true,action:'劝和',rival:'沈美人',line:'L2',basis:'L1'};
  await f.audit(pair(),{dialogueFacts:[appeal]});
  assert.equal(f.s.npcLife.counsels,undefined);
  f.run("location.hostname='dev.hongqiangyin-preview.pages.dev'");
  await f.audit(pair(),{dialogueFacts:[{...appeal,basis:'L3',line:'L4'}]},
    {more:[{counselActions:[{ref:'C1',kind:'counsel',action:'劝和',stage:'done',basis:'L3',line:'L4',valid:true}]}]});
  assert.equal(f.s.npcLife.counsels.length,1);
  assert.equal(f.s.npcs.方嫔.lifeArc.ties.沈美人,8);
  await f.audit(pair(),{dialogueFacts:[{...appeal,action:'激将',basis:'L5',line:'L6'}]},
    {more:[{counselActions:[{ref:'C1',kind:'counsel',action:'激将',stage:'done',basis:'L5',line:'L6',valid:true}]}]});
  assert.equal(f.s.npcLife.counsels[0].superseded,true);
  assert.equal(f.s.npcs.方嫔.lifeArc.ties.沈美人,-8);
  assert.equal(f.s.npcs.沈美人.memories,undefined);
});
test('多人当面回应可按独立分项受托，排除旁人转述和未到场者',async()=>{
  const f=fixture();
  f.run(`sceneCtx.cast.push('沈美人'); Game.recordLine('me','甲');
    Game.dialogueAudience(sceneCtx,{listeners:['方嫔','沈美人','王贵妃']},[
      {type:'act',who:'方嫔'},{type:'say',who:'沈美人'},{type:'quote',who:'王贵妃'}]);`);
  assert.deepEqual(list(f.scene.lines[0].listeners),['方嫔','沈美人']);
  await f.audit([act(),say('乙','沈美人'),say('丙','王贵妃')],{taskUpdates:[
    duty,{...duty,part:2,line:'L3',topic:'问候'},{...duty,part:3,line:'L4',topic:'报信'}]});
  assert.deepEqual(list(f.s.pending.map(x=>x.dialogueTask.npc)),['方嫔','沈美人']);
});

async function dueFixture(){
  const f=fixture();
  await f.audit(pair(),{taskUpdates:[{...duty,scope:'petition',target:'皇帝'},{...duty,part:2,topic:'询问',scope:'inquiry',target:'沈美人'}]});
  f.run(`reload();state.turn=6;sceneCtx=null;phase='FOCUS_SELECT';
    UI.showBusy=UI.hideBusy=()=>{};Game.backHome=()=>{phase='FOCUS_SELECT'};
    Game.handleCallErr=e=>{throw e};Game.escapeStuck=()=>{throw Error('结算异常')};
    const resultRows=[];
    UI.actResult=(focus,text)=>resultRows.push(text);
    const respond=async(change={},mutate=()=>{})=>{
      const item=state.pending[0],order=dialogueWorkOrder(item);
      const act={key:pendingKey(item),text:item.t,cost:0,finalReply:true,order};
      callModel=async(msg,opts)=>{
        if(!opts.messages.some(m=>m.content.includes(item.id)))throw Error('未指定原单');
        mutate();
        return JSON.stringify({narrative:'本次实际回话。',pendingOutcome:{...order,status:'done',success:true,completionEvidence:'本次实际回话。',...change},
          statePatch:{'protagonist.silver':80,'protagonist.rank':'皇后','inventory.add':[{name:'折扇'}]},residenceMove:{kind:'assign',target:'player'}});
      };
      await Game.requestFinalPendingReply('核对','回话',{_pendingWork:act});
    };`);
  return f;
}
test('到期复命必须对应原单、承办人、请示对象、范围与实际回话，不能改判或发赏',async()=>{
  const f=await dueFixture(),ids=list(f.s.pending.map(x=>x.id));
  for(const bad of [{id:ids[1]},{npc:'沈美人'},{actor:'player'},{scope:'inquiry'},{target:'沈美人'},
    {completionEvidence:'别处回信。'},{success:'true'},{goalReached:false}]){
    await f.run('respond('+JSON.stringify(bad)+')');
    assert.deepEqual(list(f.s.pending.map(x=>x.id)),ids);
  }
  await f.run('respond()');
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].id,ids[1]);
  assert.equal(f.s.dialogueTaskClosed[0].success,true);
  assert.equal(f.s.protagonist.rank,'妃');
  assert.equal(f.s.protagonist.silver,20);
  assert.equal(f.s.inventory.length,0);
  assert.equal(f.s.npcs.皇帝.memories,undefined);
  await f.run('respond({success:false})');
  assert.equal(f.s.pending.length,0);
  assert.deepEqual(list(f.s.dialogueTaskClosed.map(x=>x.success)),[true,false]);
  assert.equal(f.s.energy,20);
});
test('到期两次无结果按原规则未成，不自动延期；改期后的迟回作废',async()=>{
  const f=await dueFixture();
  await f.run("respond({status:'progress',success:false})");
  assert.equal(f.s.pending[0].work.replyMisses,1);
  assert.equal(f.s.pending[0].work.due,6);
  f.run('reload();sceneCtx=null;phase="FOCUS_SELECT"');
  await f.run("respond({status:'waiting',success:false,wait:1})");
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.dialogueTaskClosed[0].success,false);
  await f.run("respond({},()=>{state.pending[0].work.due=9})");
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].work.due,9);
});
test('主控礼约办理逐件交割，错单、旁人、精力不足、重复领取和越权补丁均受阻',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'桂花糕',count:3}];
  await f.audit(pair(),{dialogueGifts:[{asset:'item',direction:'give',stage:'promised',npc:'方嫔',item:'桂花糕',count:2,line:'L1',effective:true}]});
  assert.equal(f.s.pending.length,1);
  f.run(`reload();const giftOrder=state.pending[0],binding=dialogueWorkOrder(giftOrder),
    work={key:pendingKey(giftOrder),text:giftOrder.t,cost:5,order:binding,
      delivery:{need:pendingDeliveryOf(giftOrder),it:state.inventory[0],count:2}};
    sceneCtx.pendingWork=work;
    const finish=()=>Game.applyPendingOutcome(work,primary);
  `);
  const out={...f.run('binding'),status:'done',accepted:true,success:true,line:'L2'};
  const primary={pendingOutcome:out,statePatch:{'inventory.add':[{name:'桂花糕',count:5}]}};
  await f.audit([player(),say('乙','沈美人')],{pendingOutcome:out},{end:true,primary});
  f.run('finish()');
  assert.equal(f.s.inventory[0].count,3);
  await f.audit(pair(),{pendingOutcome:{...out,count:1,line:'L4'}},{end:true,primary});
  f.run('finish()');
  assert.equal(f.s.pending.length,1);
  await f.audit(pair(),{pendingOutcome:{...out,line:'L6'}},{end:true,primary});
  f.run('state.energy=3;finish()');
  assert.equal(f.s.inventory[0].count,3);
  await f.audit(pair(),{pendingOutcome:{...out,line:'L8'}},{end:true,primary});
  f.run('state.energy=10;finish();finish()');
  assert.equal(f.s.inventory[0].count,1);
  assert.equal(f.s.energy,5);
  assert.equal(f.s.pending.length,0);
  assert.ok(f.s.dialogueReceipts[0].transferId);
});

test('完整读档核对旧单、旧数组、同名分项、在途原物与未执行提案，连续读取保持一致',async()=>{
  const f=fixture('抱琴');
  f.s.inventory=[{name:'折扇',count:3,note:'原件'}];
  await f.audit(pair('抱琴'),{itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}],
    taskUpdates:[{...duty,part:2,scope:'inquiry',target:'方嫔'},{...duty,part:3,scope:'inquiry',target:'沈美人'}]});
  const ids=list(f.s.pending.map(x=>x.id));
  assert.equal(ids.length,3);
  f.s.pending.push('旧事一桩',{t:'旧版代递',proxyGift:{carrier:'抱琴',target:'方嫔',item:{name:'桂花糕'}},work:{due:5}});
  f.s.payments=[pay];f.s.taskUpdates=[duty];f.s.dialogueFacts=[decree];
  f.s.residenceMove=residence;f.s.dialogueGifts=[incoming];
  f.run('const fullReload=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)));reset()};fullReload();const legacyId=state.pending.at(-1).id;fullReload()');
  assert.match(f.run('legacyId'),/^proxy-gift-legacy-/);
  assert.deepEqual(list(f.s.pending.filter(x=>x.id).map(x=>x.id)),[...ids,f.run('legacyId')]);
  assert.equal(f.s.pending[0].proxyGift.item.count,2);
  assert.equal(f.s.pending.at(-1).proxyGift.item.count,1);
  assert.equal(f.s.pending[1].dialogueTask.target,'方嫔');
  assert.equal(f.s.pending[2].dialogueTask.target,'沈美人');
  assert.ok(f.s.pending.some(x=>x.t==='旧事一桩'));
  assert.equal(f.s.inventory.find(x=>x.name==='折扇').count,1);
  for(const field of ['payments','taskUpdates','dialogueFacts','residenceMove','dialogueGifts'])assert.equal(f.s[field],undefined);
});
test('专门场景、子女与退场人物不可签普通委办，越权补丁不生效',async()=>{
  const f=fixture();
  f.s.heirs=[{name:'阿宁',age:5,mother:'闻人令仪',依赖:6}];
  f.s.npcs.阿宁={name:'阿宁',rank:'皇女',age:5,known:true};
  const patch={energy:500,'system.points':55,'protagonist.energy':500,'protagonist.heirs':[],
    'heirs.0.依赖':100,heirs:[],pregnancy:true,'world.heirs':[],protagonist:{silver:90,rank:'皇后',maids:[],energy:100},
    log:'未核准的回忆',npcMemory:{方嫔:'未核准的回忆'},pending:{add:['凭空派差']},palaceOffice:{holder:'player'}};
  const p=await f.audit(pair('阿宁'),{payments:[pay],taskUpdates:[duty]},{primary:{statePatch:patch,dossier:[{}],changes:['已改位']}});
  f.run('applyPatch(primary.statePatch,new Set(["方嫔"]))');
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.heirs[0].依赖,6);
  assert.equal(f.s.energy,20);
  assert.equal(f.s.protagonist.silver,20);
  assert.equal(f.s.protagonist.rank,'妃');
  assert.equal(f.s.palaceOffice,undefined);
  assert.equal(f.s.npcs.方嫔.memories,undefined);
  assert.equal(p.statePatch.log,undefined);
  assert.equal(p.changes.length+p.dossier.length,0);
  f.s.npcs.方嫔.dead=true;
  await f.audit(pair(),{taskUpdates:[{...duty,line:'L4',basis:'L3'}]});
  assert.equal(f.s.pending.length,0);
  for(const special of ['heirFamily','scheme','supplyHearing','investigation','intrigue','promotion']){
    f.run('reset();state.npcs.方嫔.dead=false;sceneCtx.'+special+'={}');
    await f.audit(pair(),{},{primary:{taskUpdates:[duty],payments:[pay],dialogueFacts:[decree]}});
    assert.equal(f.s.pending.length,0);
    assert.deepEqual(money(f.s),[20,9,2]);
  }
});
test('多方受话的原话只留给实际听者，旧单和个人账簿不向新到场者披露',async()=>{
  const f=fixture();
  f.scene.lines.push({...player('旧单内容'),listeners:['方嫔','沈美人']},say('私人回话'));
  assert.deepEqual(list(f.run('scenePlayerWords(sceneCtx).map(x=>x.who)')),['方嫔','沈美人']);
  await f.audit([],{payments:[pay]});
  f.scene.who='王贵妃';
  f.scene.lines.push(say('刚进来','王贵妃'));
  assert.doesNotMatch(f.run('Game.sceneContextBlock()'),/私人回话|旧单内容/);
  assert.equal(f.run('playerKnownChronicle(state).length'),0);
  assert.equal(f.run('compactState(state,"方嫔").npcs.方嫔.silver'),undefined);
  assert.equal(f.run('compactState(state,"方嫔").npcs.方嫔.memories'),undefined);
});
test('同一复核的互斥决定不按数组顺序生效，不牵连另一笔独立实付',async()=>{
  for(const swap of [false,true]){
    const f=fixture();
    f.s.inventory=[{name:'折扇',count:3}];
    const order=a=>swap?a.reverse():a;
    await f.audit([...pair(),...pair()],{itemTransfers:order([give,{...give,status:'refused'}]),
      payments:[{...pay,basis:'L3',line:'L4'}],taskUpdates:order([duty,{...duty,decision:'refused'}])});
    assert.equal(f.s.inventory[0].count,3);
    assert.equal(f.s.pending.length,0);
    assert.deepEqual(money(f.s),[17.25,11.75,2]);
  }
});

test('中宫同时安置两人逐项核席，命令须送达实际经办人，宫人不得代批新建',async()=>{
  for(const speaker of ['抱琴','王贵妃']){
    const f=room(speaker);
    f.s.protagonist.rank='皇后';
    f.run("state.world.mainPalace='椒房殿';state.world.residence='椒房殿正殿';residenceNormalize(state)");
    const moves=['方嫔','沈美人'].map(target=>({...residence,target,line:'L1',source:'player',speaker:'player',
      palace:f.run("residenceOptions(state,'"+target+"').find(p=>!residenceOf(state,'"+target+"').startsWith(p))")}));
    await f.audit(pair(speaker),{residenceMove:[...moves,{...moves[1],target:'唐才人'},{...moves[1],kind:'build',target:'王贵妃',palace:'梧月殿'}]});
    assert.equal(f.s.world.residenceOrders.length,speaker==='抱琴'?2:0);
    if(speaker==='抱琴'){
      assert.deepEqual(list(f.s.world.residenceOrders.map(o=>o.target)),['方嫔','沈美人']);
      assert.equal(f.run("playerKnownChronicle(state,'王贵妃').some(x=>x.text.includes('获准迁往'))"),false);
      assert.equal(f.run("residenceDialoguePrompt(state,'王贵妃').includes('期限')"),false);
      f.run("reload();state.turn++;state.protagonist.rank='妃';residenceTick(state)");
      assert.equal(f.s.world.residenceOrders.length,0);
      assert.equal(f.s.chronicle.filter(x=>x.text.includes('未能办理')).length,2);
    }
  }
});
test('同一住户冲突命令不抢先，许可仅本人知晓，撤回后不能借旧行换地方再订',async()=>{
  const f=room();
  const [one,two]=f.run("residenceOptions(state,'player').filter(p=>p!==state.world.mainPalace)");
  assert.ok(one&&two);
  await f.audit(pair('皇帝'),{residenceMove:[{...residence,palace:one},{...residence,palace:two}]});
  assert.equal(f.s.world.residenceOrders.length,0);
  await f.audit(pair('皇帝'),{residenceMove:{...residence,palace:one,line:'L4'}});
  assert.equal(f.s.world.residenceOrders.length,1);
  assert.ok(f.run("playerKnownChronicle(state,'皇帝').some(x=>x.text.includes('获准迁往'))"));
  assert.equal(f.run("playerKnownChronicle(state,'方嫔').some(x=>x.text.includes('获准迁往'))"),false);
  assert.equal(f.run("(state.recentConfirmedFacts||[]).some(x=>x.includes('获准迁往'))"),false);
  await f.audit(pair('皇帝'),{residenceMove:{...residence,line:'L6',kind:'cancel',palace:one,wait:0}});
  assert.equal(f.s.world.residenceOrders.length,0);
  await f.audit([],{residenceMove:{...residence,line:'L4',palace:two}},{end:true});
  assert.equal(f.s.world.residenceOrders.length,0);
});
test('新建宫室仅由帝准，工期不得抢跑，失去资格或容量被占不强行迁入',async()=>{
  for(const scenario of ['完成','失权','越权','满员']){
    const who=scenario==='越权'?'方嫔':'皇帝',f=room(who);
    const palace=scenario==='满员'?f.run("residenceOptions(state,'player').find(p=>p!==state.world.mainPalace)"):'梧月殿';
    const old=f.s.world.residence;
    await f.audit(pair(who),{residenceMove:{...residence,kind:scenario==='满员'?'assign':'build',palace,wait:scenario==='满员'?1:0}});
    assert.equal(f.s.world.residence,old);
    assert.equal(f.s.world.residenceOrders.length,scenario==='越权'?0:1);
    if(scenario==='失权')delete f.s.npcs.皇帝;
    if(scenario==='满员')f.s.npcs.王贵妃.residence=palace+'正殿';
    f.run('reload();state.turn++;residenceTick(state);residenceTick(state)');
    assert.equal(f.s.world.residence,scenario==='完成'?palace+'正殿':old);
    assert.equal(f.s.world.residenceOrders.length,0);
    assert.equal(f.s.world.extraPalaces.filter(p=>p==='梧月殿').length,scenario==='完成'?1:0);
  }
});
test('完全未接触本场的新听者不继承先前的私语与概括，核账仍能取全场实录',()=>{
  const f=fixture();
  f.scene.lines=[player('甲的私事'),say('独有回答')];
  f.scene.ledger=['尚未公开的旧账'];
  f.scene.wantWho='王贵妃';
  assert.doesNotMatch(f.run("Game.sceneContextBlock({currentChoice:'丙'})"),/甲的私事|独有回答|尚未公开的旧账/);
  assert.equal(f.run('Game.sceneItemReviewRows(sceneCtx).length'),2);
});
test('来礼准确记录实际合并的那一堆，不能拿同名手作替代，不能先扣赠主后入库失败',async()=>{
  const f=fixture();
  f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:4}];
  f.s.inventory=[{name:'桂花糕',count:1,crafted:true,note:'方嫔赠 · 当面收下'},
    {name:'桂花糕',count:3,note:'方嫔赠 · 当面收下'}];
  await f.audit([say(),player()],{itemTransfers:[incoming]});
  assert.equal(f.s.npcs.方嫔.inventory[0].count,3);
  assert.equal(f.s.inventory[0].count,1);
  assert.equal(f.s.inventory[1].count,4);
  assert.ok(f.run('sceneCtx.incoming[0].received===state.inventory[1]'));
  f.run('state.turn++;reset();addToInventory=()=>{}');
  await f.audit([say(),player()],{itemTransfers:[incoming]});
  assert.equal(f.s.npcs.方嫔.inventory[0].count,3);
  assert.equal(f.s.inventory[1].count,4);
  assert.equal(f.s.dialogueReceipts.length,1);
});
test('上屏的引语、冒名或含混分段不能给委托、收款、签物作证',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:2}];
  f.run("Game.scrollChatEnd=()=>{};Game.recordLine('me','甲');Game.sayNarrative('「甲乙。」',false)");
  f.run(`Game.sayParts(Game.sceneParts({speakers:['方嫔','沈美人'],parts:[
    {type:'quote',who:'方嫔',text:'口信'},
    {type:'say',who:'方嫔',speaker:'沈美人',text:'名实不合'},
    {type:'act',text:'把东西收好'},
    {type:'say',text:'乙。'}
  ]}))`);
  assert.equal(f.run("Game.sceneItemReviewRows(sceneCtx).filter(x=>['act','say'].includes(x.type)).length"),0);
  await f.audit([],{taskUpdates:[duty],payments:[pay],itemTransfers:[give]});
  assert.equal(f.s.protagonist.silver,20);
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.inventory[0].count,2);
  f.run("Game.sayParts(Game.sceneParts({parts:[{type:'act',who:'方嫔',text:'乙'},{type:'say',who:'方嫔',text:'丙。'}]}))");
  const rows=f.run('Game.sceneItemReviewRows(sceneCtx)');
  assert.deepEqual(list(rows.slice(-2).map(r=>[r.type,r.who])),[['act','方嫔'],['say','方嫔']]);
  await f.audit([],{payments:[{...pay,line:'L'+rows.length}]});
  assert.equal(f.s.protagonist.silver,17.25);
});
test('使者转述不能代批，换人须有本人及可见入场依据，名册不能替代本人发言',()=>{
  const f=fixture('抱琴');
  f.run(`sceneCtx.envoy={who:'抱琴',from:'方嫔'};
    const p={narrative:'甲',scene:{who:'方嫔',entered:'方嫔',entryQuote:'甲',parts:[{type:'say',who:'方嫔',text:'乙'}]}}`);
  assert.equal(f.run("guardScenePresence(p,sceneCtx)"),'');
  for(const change of ["entryQuote:'丙'","entered:'王贵妃'","parts:[{type:'quote',who:'方嫔',text:'乙'}]"])
    assert.match(f.run("guardScenePresence({...p,scene:{...p.scene,"+change+"}},sceneCtx)"),/本人不在场/);
  assert.ok(!f.run("castSetOf({scene:{who:'抱琴',speakers:['沈美人']}}).has('沈美人')"));
});

test('同一段可见台词只有确认披露才记喜好，未知值、事后改写、借名、叙述、动作均无效',async()=>{
  const f=fixture();
  const taste={kind:'taste',topic:'color',value:'月白',target:'方嫔',stage:'done',effective:true,disclosed:true,line:'L2'};
  await f.audit(pair(),{dialogueFacts:[{...taste,disclosed:false}]});
  assert.equal(f.run("knownNpcTastes(state,'方嫔').length"),0);
  await f.audit([act()],{dialogueFacts:[{...taste,line:'L3'}]});
  assert.equal(f.run("knownNpcTastes(state,'方嫔').length"),0);
  await f.audit([say()],{dialogueFacts:[{...taste,line:'L4',value:'无此值'}]});
  assert.equal(f.run("knownNpcTastes(state,'方嫔').length"),0);
  await f.audit([say()],{dialogueFacts:[{...taste,line:'L5'}]});
  await f.audit([say()],{dialogueFacts:[{...taste,line:'L6',value:'竹青'}]});
  assert.deepEqual(list(f.run("knownNpcTastes(state,'方嫔').map(t=>t.value)")),['月白']);
  assert.equal(f.run("notices.filter(t=>t.includes('已得知')).length"),1);
});
test('第三人透露喜好须有直接提问和第一手依据，不能改写本人档案或借旧问题',async()=>{
  const f=fixture('抱琴');
  const food=f.run("npcTasteOf(state,'方嫔').values.food");
  const heard={kind:'taste',topic:'food',value:food,target:'方嫔',stage:'done',effective:true,disclosed:true,line:'L2',basis:'L1',firsthand:true};
  await f.audit(pair('抱琴'),{dialogueFacts:[{...heard,firsthand:false}]});
  await f.audit(pair('抱琴'),{dialogueFacts:[{...heard,line:'L4'}]});
  await f.audit(pair('抱琴'),{dialogueFacts:[{...heard,basis:'L5',line:'L6',value:food==='酸甜'?'清淡':'酸甜'}]});
  assert.equal(f.run("knownNpcTastes(state,'方嫔').length"),0);
  await f.audit(pair('抱琴'),{dialogueFacts:[{...heard,line:'L8',basis:'L7'}]});
  assert.equal(f.run("knownNpcTastes(state,'方嫔')[0].value"),food);
  assert.equal(f.run("knownNpcTastes(state,'抱琴').length"),0);
});
test('旧和亲章程收讫和准行分开，旁人、候旨、收场补写与非本路线不销原单',async()=>{
  const charter={kind:'charter',stage:'done',effective:true,id:'heqin-letter-rules',action:'submit',received:true,line:'L2',basis:'L1'};
  for(const route of ['heqin','normal']){
    const f=fixture('皇帝');
    f.s.openingRoute={id:route};
    f.s.pending=[{id:'heqin-letter-rules',t:'雁国家书递送章程'},{id:'mail',t:'回信'}];
    await f.audit(pair(),{dialogueFacts:[charter]});
    assert.equal(f.s.openingRoute.letterRulesSubmitted,undefined);
    await f.audit(pair('皇帝'),{dialogueFacts:[{...charter,received:false,line:'L4',basis:'L3'}]});
    assert.equal(f.s.pending.length,2);
    await f.audit(pair('皇帝'),{dialogueFacts:[{...charter,line:'L6',basis:'L5'}]});
    assert.equal(f.s.pending.length,route==='heqin'?1:2);
    assert.equal(f.s.openingRoute.letterRulesApproved,undefined);
    const approval={...charter,action:'approve',received:false,decreed:true,basis:'L7',line:'L8'};
    await f.audit(pair('皇帝'),{dialogueFacts:[approval]});
    await f.audit([],{dialogueFacts:[approval]},{end:true});
    assert.equal(!!f.s.openingRoute.letterRulesApproved,route==='heqin');
    assert.equal(f.s.chronicle.length,route==='heqin'?2:0);
    assert.ok(f.s.pending.some(x=>x.id==='mail'));
  }
});
test('原有人物经历只认当前版本和当事人已答的选择，不用预设台词触发，不覆盖新决定',async()=>{
  const f=fixture();
  f.run("state.npcs.方嫔.lifeArc={rev:3,fixed:'crabapple',steps:2,topic:'心愿',next:'拿定主意',goal:'海棠',facts:[]};sceneCtx.lifeMeeting={npc:'方嫔',fixed:'crabapple',rev:3}");
  const choice={kind:'life',stage:'done',effective:true,revision:3,action:'graft',basis:'L1',line:'L2'};
  await f.audit([player(f.run("'（'+npcLifeFixed('crabapple').choices.move+'）'")),say()],{dialogueFacts:[]});
  f.run('recordNpcLifeChoice()');
  assert.equal(f.s.npcs.方嫔.lifeArc.rev,3);
  await f.audit(pair(),{dialogueFacts:[{...choice,basis:'L3',line:'L4',revision:2}]});
  f.run('recordNpcLifeChoice()');
  assert.equal(f.s.npcs.方嫔.lifeArc.rev,3);
  await f.audit(pair(),{dialogueFacts:[{...choice,basis:'L5',line:'L6'}]});
  f.run('recordNpcLifeChoice();recordNpcLifeChoice()');
  assert.equal(f.s.npcLife.fixedResults.length,1);
  assert.equal(f.s.npcLife.fixedResults[0].ending,'graft');
  assert.equal(f.s.npcs.方嫔.lifeArc.rev,4);
});
test('只能回应本次已展示的陈设，未展示或串物不变，收场额外好感一次',async()=>{
  const f=fixture();
  const display={kind:'display',stage:'done',effective:true,item:'折扇',line:'L2',basis:'L1'};
  await f.audit(pair(),{dialogueFacts:[display]});
  assert.equal(f.scene.lookPaid,undefined);
  f.scene.displayTalk={who:'方嫔',name:'折扇',bonus:1};
  await f.audit(pair(),{dialogueFacts:[{...display,basis:'L3',line:'L4',item:'扇坠'}]});
  assert.equal(f.scene.displayTalk.answered,undefined);
  await f.audit(pair(),{dialogueFacts:[{...display,basis:'L5',line:'L6'}]});
  assert.ok(f.scene.displayTalk.answered);
  f.run("Game.settleLookTalk({});Game.settleLookTalk({})");
  assert.equal(f.s.relationships.方嫔.value,56);
});

test('目录外小物要有留念分类，账册原名和实物属性受保护，旧礼约货名只迁一次',async()=>{
  const f=fixture();
  for(const x of [{item:'竹编小鹿'},{item:'出宫腰牌',keepsake:true},{item:'易容膏',keepsake:true},
    {item:'好布'},{item:'桂花糕',gift:undefined}]){
    f.run('reset()');
    await f.audit([act(),player()],{itemTransfers:[{...incoming,...x}]});
    assert.equal(f.s.inventory.length,0);
  }
  f.run('reset()');
  await f.audit([act(),player()],{itemTransfers:[{...incoming,item:'竹编小鹿',keepsake:true,usable:true,pawnable:true,craftFx:'recovery'}]});
  const it=f.s.inventory[0];
  assert.deepEqual([it.name,it.keepsake,it.usable,it.pawnable,it.craftFx],['竹编小鹿',true,false,false,undefined]);
  const legacy={id:'dialogue-gift-old',t:'旧礼约',dialogueGift:{npc:'方嫔',item:'好布',direction:'receive',sender:'方嫔',target:'player'},work:{due:5}};
  f.s.pending=[legacy];f.run('reload();reload();state.turn++;dialogueGiftArrivalTick()');
  assert.equal(f.s.pending[0].dialogueGift.item,'上等素绢');
  f.run('dialogueGiftAnswer(state,state.pending[0],true)');
  assert.equal(f.s.inventory.at(-1).name,'上等素绢');
});
test('人物持有的独制作品只移交真实的一份，同名多件来源不唯一时保留原状',async()=>{
  const f=fixture();
  const original={name:'风过竹林',crafted:true,count:2,description:'原题',craftFx:'recovery'};
  f.s.npcs.方嫔.inventory=[original,{...original,count:1,description:'别本'}];
  const entry={...incoming,item:original.name,description:'假题',craftFx:'偽',count:2};
  await f.audit([act(),player()],{itemTransfers:[entry]});
  assert.equal(f.s.inventory.length,0);
  f.s.npcs.方嫔.inventory.pop();
  await f.audit([],{itemTransfers:[entry]},{end:true});
  assert.equal(f.s.npcs.方嫔.inventory.length,0);
  const it=f.s.inventory[0];
  assert.deepEqual([it.name,it.description,it.craftFx,it.count],[original.name,'原题','recovery',2]);
});
test('原物或原款退回后同一交割不能在相邻说话、旁白与收场补核中重记来礼',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'桂花糕',count:1,note:'原件'}];
  await f.audit(pair(),{itemTransfers:[{...give,item:'桂花糕',count:1}],payments:[pay]});
  const id=k=>f.s.dialogueReceipts.find(r=>r.kind===k).transferId;
  const back={kind:'item',returnId:id('item'),item:'桂花糕',target:'player',handed:true,stage:'returned',line:'L1',answerLine:'L3'};
  const refund={kind:'silver',returnId:id('silver'),target:'方嫔',payer:'player',amount:pay.amount,handed:true,stage:'returned',line:'L1'};
  const claim={kind:'silver',target:'player',payer:'方嫔',amount:pay.amount,handed:true,stage:'done',line:'L2'};
  const extra={...incoming,line:'L2',answerLine:'L3'};
  f.run('reload()');
  await f.audit([act(),say(),player()],{dialogueFacts:[back,refund,claim],itemTransfers:[extra]});
  await f.audit([],{dialogueFacts:[claim],itemTransfers:[{...extra,fresh:true}]},{end:true});
  assert.deepEqual(money(f.s),[20,9,2]);
  assert.equal(f.s.inventory.length,1);
  assert.equal(f.s.inventory[0].note,'原件');
  assert.equal(f.s.inventory[0].count,1);
  assert.equal(f.s.dialogueReceipts.length,4);
});
test('没有受话人或真实出资人不能把交付款挂到在场者的名下',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:2}];
  await f.audit([{who:'me',text:'甲'},act()],{payments:[pay],itemTransfers:[give],
    dialogueFacts:[{kind:'silver',amount:1,handed:true,stage:'done',target:'player',line:'L2'}]});
  assert.deepEqual(money(f.s),[20,9,2]);
  assert.equal(f.s.inventory[0].count,2);
});
test('主复核后请求过期不再启动交割补核',async()=>{
  for(const change of ['lastRequest={}','runEpoch++']){
    const f=fixture();
    f.run('const oldCall=callModel;callModel=async(...args)=>{const response=await oldCall(...args);'+change+';return response}');
    await f.audit(pair(),{itemTransfers:[give]},{more:[{itemTransfers:[]}]});
    assert.equal(f.run('requests.length'),1);
  }
});

test('迁令缺地点、错殿位、假新建均拒绝，明确授权自行择宫才可选取空位',async()=>{
  const f=room(),home=f.s.world.residence;
  const palace=f.run("residenceOptions(state,'player').find(p=>p!==state.world.mainPalace)");
  for(const partial of [{},{palace:''},{palace:palace+'侧殿'},{kind:'build',palace},{kind:'build',palace:'x?'}]){
    f.run('reset()');
    await f.audit(pair('皇帝'),{residenceMove:{...residence,...partial}});
    assert.equal(f.s.world.residence,home);
    assert.equal(f.s.world.residenceOrders.length,0);
  }
  f.run('reset()');
  await f.audit(pair('皇帝'),{residenceMove:{...residence,palace:'',choose:true}});
  assert.equal(f.s.world.residenceOrders.length,1);
  assert.ok(f.s.world.residenceOrders[0].palace);
});
test('同一住户重单只执行一次，冲突或无发令人不搬，撤销后正式新令可以重新安排',async()=>{
  for(const mode of ['重复','冲突','无发令人','撤后重授']){
    const f=room(),old=f.s.world.residence;
    const [one,two]=f.run("residenceOptions(state,'player').filter(p=>p!==state.world.mainPalace)");
    const grant={...residence,palace:one};
    await f.audit(pair('皇帝'),{residenceMove:grant});
    const order=f.s.world.residenceOrders[0];
    if(mode==='重复')f.s.world.residenceOrders.push({...order});
    if(mode==='冲突')f.s.world.residenceOrders.push({...order,palace:two});
    if(mode==='无发令人')delete order.speaker;
    if(mode==='撤后重授'){
      await f.audit(pair('皇帝'),{residenceMove:{...grant,kind:'cancel',line:'L4',wait:0}});
      assert.equal(f.s.world.residenceOrders.length,0);
      await f.audit(pair('皇帝'),{residenceMove:{...grant,line:'L6',fresh:true}});
      assert.equal(f.s.world.residenceOrders.length,1);
    }
    f.run("reload();state.turn++;residenceTick(state);residenceTick(state)");
    assert.equal(f.s.world.residence,['重复','撤后重授'].includes(mode)?one+'正殿':old);
    assert.equal(f.s.world.residenceOrders.length,0);
  }
});

test('原差事只记进展不扣费、不改日期，非终局的成功或验收标记无效',async()=>{
  const f=fixture();
  await f.audit(pair(),{taskUpdates:[duty]});
  f.run("const item=state.pending[0],order=dialogueWorkOrder(item),work={order,cost:5,text:item.t,key:pendingKey(item)}");
  for(const bad of ['{status:"progress",success:true}','{status:"waiting",accepted:true}','{status:"done",success:false,accepted:true}']){
    assert.equal(f.run('verifiedDialogueOutcome(item,{...order,completionEvidence:"甲",...'+bad+'},"甲")'),null);
  }
  for(const status of ['waiting','progress']){
    f.run('Game.applyPendingOutcome(work,{narrative:"仅有进展。",pendingOutcome:{...order,completionEvidence:"仅有进展。",status:"'+status+'",wait:1}})');
    assert.equal(f.s.energy,20);
    assert.equal(f.s.pending[0].work.due,6);
    assert.equal(f.s.pending[0].dialogueTask.actor,'npc');
  }
});
test('只截取说话片段、遗漏问号或同句无法定位时不能充作本人证据',async()=>{
  const f=fixture();
  f.run("const rows=[{type:'say',who:'方嫔',text:'已经交了？'},{type:'say',who:'方嫔',text:'已经交了？'}]");
  assert.equal(f.run("dialogueLineFor(rows,'L1','已经交了',()=>true)"),null);
  assert.equal(f.run("dialogueLineFor(rows,null,'已经交了？',()=>true)"),null);
  assert.equal(f.run("dialogueLineFor(rows,'L1','已经交了？',()=>true)"),'L1');
});

test('旧单回话缺原始凭据、错号、承办人不符、待交物或复核时换档均不补归档',async()=>{
  for(const mode of ['短引文','错号','旁人','待交物','换档','期限变更','换旬']){
    const f=fixture();
    f.s.pending=[{id:'old-4',t:'查验旧单',work:{note:'核验完毕。',due:4},dialogueTask:{actor:'npc',npc:'方嫔'}}];
    const outcome={id:'old-4',npc:'方嫔',status:'done',success:true,completionEvidence:'核验完毕。'};
    if(mode==='短引文')outcome.completionEvidence='完毕。';
    if(mode==='错号')outcome.id='old-3';
    if(mode==='旁人')outcome.npc='沈美人';
    if(mode==='待交物')f.s.pending[0].work.delivery={name:'原件'};
    const change=mode==='换旬'?'state.turn++':mode==='换档'?'reload()':mode==='期限变更'?'state.pending[0].work.due=9':'';
    await f.run("phase='FOCUS_SELECT';UI.closeSheet=UI.showBusy=UI.hideBusy=()=>{};"+
      "Game.round1=()=>{throw Error('不应重跑旧差事')};callModel=async()=>{"+change+
      ";return JSON.stringify({scope:'ordinary',effective:true,previousOutcome:"+JSON.stringify(outcome)+"})};Game.pendingAction('old-4')");
    assert.equal(f.s.pending.length,1,mode);
    if(mode==='换旬')assert.equal(f.run('phase'),'FOCUS_SELECT');
    assert.equal(f.s.energy,20);
    assert.equal(f.s.dialogueTaskClosed,undefined);
  }
});

for(const asset of ['实物','银两']){
  test(asset+'代送签收履行原约，事后只有终收人凭原交割才能返还，旧信使不得冒领',async()=>{
    const f=fixture();
    const cash=asset==='银两';
    f.s.inventory=[{name:'折扇',count:2,note:'旧藏墨迹',crafted:true}];
    if(!cash){
      await f.audit(pair(),{dialogueGifts:[{asset:'item',direction:'give',stage:'promised',npc:'方嫔',item:'折扇',count:2,line:'L1',effective:true}]});
      assert.equal(f.s.pending.length,1);
    }
    f.run("reset();sceneCtx.who='抱琴'");
    await f.audit(pair('抱琴'),cash?{payments:[{...pay,status:'held',target:'方嫔',carrier:'抱琴'}]}:
      {itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}]});
    const row=f.s.pending.find(x=>x.proxyGift);
    assert.ok(row);
    assert.equal(f.s.pending.length,cash?1:2);
    f.run("reload();state.turn++;sceneCtx.who='抱琴'");
    const end={id:row.id,carrier:'抱琴',target:'方嫔',item:'折扇',count:2,line:'L2',status:'received'};
    await f.audit(pair('抱琴'),cash?{deliveryResults:[{deliveryId:row.id,status:'received',line:'L2'}]}:{proxyReports:[end]});
    assert.equal(f.s.pending.length,0);
    if(!cash)assert.equal(f.s.dialogueTaskClosed[0].stage,'done');
    const id=f.s.dialogueReceipts.at(-1).transferId;
    assert.ok(id);
    assert.equal(f.run("requests.at(-1).receipts.some(r=>r.original)"),false);
    f.s.pending.push(row);
    assert.equal(f.run('dialogueProxyClosed(state,state.pending[0])'),true);
    assert.equal(f.run("Game.finishProxyGift(state.pending[0],{...state.pending[0].proxyGift,id:state.pending[0].id,quote:'丙',narrative:'丙',status:'returned'})"),false);
    f.s.pending=[];
    const proof={returnId:id,stage:'returned',handed:true,line:'L1',...(cash?
      {kind:'silver',payer:'player',target:'方嫔',amount:pay.amount}:
      {kind:'item',target:'player',item:'折扇',count:2,answerLine:'L2'})};
    f.run("reload();state.turn++;sceneCtx.who='抱琴'");
    await f.audit([act('丙','抱琴'),player('丁','抱琴')],{dialogueFacts:[proof]});
    if(cash)assert.deepEqual(money(f.s),[17.25,11.75,2]);else assert.equal(f.s.inventory.length,0);
    const carrierMemories=f.s.npcs.抱琴.memories.length;
    f.run("reload()");
    await f.audit([act(),player()],{dialogueFacts:[proof]});
    await f.audit([],{dialogueFacts:[proof]},{end:true});
    if(cash)assert.deepEqual(money(f.s),[20,9,2]);
    else{
      assert.equal(f.s.inventory.length,1);
      assert.equal(f.s.inventory[0].count,2);
      assert.equal(f.s.inventory[0].note,'旧藏墨迹');
    }
    assert.equal(f.s.npcs.抱琴.memories.length,carrierMemories);
  });
}
test('到期复命过程中换旬、重派、改期、更换请求或换档，旧回包不能结算',async()=>{
  for(const change of ['state.turn++','task.proxyGift.carrier="沈美人"','task.work.due++','lastRequest={}','reload()']){
    const f=fixture('抱琴');
    f.s.inventory=[{name:'折扇',count:2}];
    await f.audit(pair('抱琴'),{itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}]});
    await f.run("const task=state.pending[0];state.turn++;phase='FOCUS_SELECT';UI.closeSheet=UI.showBusy=UI.hideBusy=()=>{};"+
      "callModel=async()=>{const r={narrative:'甲',proxyReport:{id:task.id,carrier:'抱琴',target:'方嫔',item:'折扇',count:2,"+
      "status:'returned',quote:'甲'}};"+change+";return JSON.stringify(r)};Game.readProxyGift(task.id)");
    assert.equal(f.s.pending.length,1);
    assert.equal(f.s.inventory.length,0);
  }
});

test('实物与银两到期复命统一核原单，叙事冒报、短缺、复核失败和迟回均不结',async()=>{
  for(const cash of [false,true])for(const mode of ['退回','收妥','短缺','未确认','改期','失败']){
    const f=fixture('抱琴');
    f.s.inventory=[{name:'折扇',count:2}];
    await f.audit(pair('抱琴'),cash?{payments:[{...pay,status:'held',target:'方嫔',carrier:'抱琴'}]}:
      {itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}]});
    await f.run("state.turn++;phase='FOCUS_SELECT';const row=state.pending[0],mode="+JSON.stringify(mode)+";"+
      "UI.closeSheet=UI.showBusy=UI.hideBusy=()=>{};let count=0;callModel=async(msg,opts)=>{count++;"+
      "if(!msg){const {order}=JSON.parse(opts.messages.at(-1).content);"+
      "if(mode==='改期')row.work.due++;if(mode==='失败')throw Error('断开');"+
      "if(mode==='短缺'){if(order.amount)order.amount--;else order.count--}"+
      "return JSON.stringify({...order,status:mode==='未确认'?'unresolved':mode==='退回'?'returned':'received',quote:'甲'})}"+
      "return JSON.stringify({narrative:'甲',proxyReport:{...row.proxyGift,id:row.id,item:'折扇',count:2,status:'received',quote:'甲'}})};"+
      "Game.readProxyGift(row.id)");
    assert.equal(f.run('count'),2);
    assert.equal(f.s.pending.length,['退回','收妥'].includes(mode)?0:1,mode);
    if(cash)assert.deepEqual(money(f.s),mode==='退回'?[20,9,2]:mode==='收妥'?[17.25,11.75,2]:[17.25,9,2]);
    else assert.equal(f.s.inventory.length,mode==='退回'?1:0);
    assert.equal(f.s.relationships.方嫔.value,mode==='收妥'?56:55);
  }
});

const disclose={kind:'secret',action:'disclose',stage:'done',effective:true,target:'方嫔',firsthand:true,disclosed:true,
  value:'乙丙丁',category:'隐私',line:'L2'};
const used={kind:'secret',action:'use',stage:'done',effective:true,target:'方嫔',basis:'L1',line:'L2',used:true,id:'sec2'};
test('自由对白开场、轮中和收场不能从补丁抽取首条秘闻、耗凭据、改帝行踪或擅结暗流',async()=>{
  const f=fixture();
  f.s.secrets=[{id:'sec1',who:'方嫔',text:'私事甲',learned:false},{id:'sec2',who:'方嫔',text:'私事乙',learned:true}];
  const probe={secrets:{learn:[{who:'方嫔'}],use:['sec2']},secretSeq:1,'secrets.1.used':true,schemeDefuse:[{id:'sc'}],schemeExpose:[{id:'sc'}]};
  f.run("const opening={statePatch:"+JSON.stringify(probe)+"};guardDialoguePatch(opening)");
  assert.deepEqual(list(f.run('opening.statePatch')),{});
  const result=await f.audit(pair(),null,{primary:{statePatch:{...probe,'emperor.contact':'未证',
    emperor:{absence:{reason:'未证'},intimacy:99},'emperor.absence':null}},end:true});
  assert.deepEqual(list(result.statePatch),{});
  f.run('applyPatch(primary.statePatch,new Set(["方嫔"]))');
  assert.equal(f.s.secrets[0].learned,false);assert.equal(f.s.secrets[1].used,undefined);
  assert.deepEqual(list(f.s.emperor),{});
});
test('本人交底仅揭明说的那件事，未揭记录、别人的凭据和异主账不送入复核或第三人的收场',async()=>{
  const f=fixture();
  f.s.secrets=[{id:'sec1',who:'方嫔',text:'私事甲',kind:'把柄',learned:false},
    {id:'sec2',who:'方嫔',text:'乙丙丁',kind:'隐私',learned:false},
    {id:'sec3',who:'沈美人',text:'私事丙',kind:'隐私',learned:true},
    {id:'sec4',who:'方嫔',text:'私事丁',kind:'隐私',holder:'沈美人',learned:true}];
  await f.audit([player(),say('甲乙丙丁。')],{dialogueFacts:[disclose]});
  assert.deepEqual(f.s.secrets.map(x=>x.learned),[false,true,true,true]);
  assert.doesNotMatch(f.run('JSON.stringify(requests)'),/私事甲|私事丙|私事丁|sec2/);
  const brief=f.run('secretsBrief()');assert.match(brief,/sec2/);assert.doesNotMatch(brief,/私事甲|私事丙|私事丁/);
  assert.deepEqual(list(f.s.chronicle.at(-1).knownTo),['方嫔']);
  assert.doesNotMatch(f.run("secretsBrief('沈美人')"),/乙丙丁/);
  assert.equal(f.s.dialogueReceipts.length,1);
});
test('不以代述、传闻、拒绝和无出处的概括立秘密，旧档编号落后也不覆盖旧条',async()=>{
  const f=fixture();f.s.secrets=[{id:'sec1',who:'沈美人',text:'私事丙',kind:'旧事'}];
  const facts=[{target:'沈美人'},{firsthand:false},{stage:'refused'},{value:'添加虚构事项'},{category:'未知'},{id:'sec1'}]
    .map((x,i)=>({...disclose,fresh:true,part:i+1,...x}));
  await f.audit([player(),say('甲乙丙丁。')],{dialogueFacts:facts});
  assert.equal(f.s.secrets.length,1);
  await f.audit([],{dialogueFacts:[{...disclose,fresh:true}]},{end:true});
  assert.equal(f.s.secrets[1].id,'sec2');assert.equal(f.s.secrets[1].learned,true);
  f.run('reload()');
  await f.audit([player(),say('甲乙丙丁。')],{dialogueFacts:[{...disclose,fresh:true}]});
  assert.equal(f.s.secrets.length,2);assert.equal(f.s.dialogueReceipts.length,1);
});
test('用掉把柄须原主、已掌握、本人随后回应及主控当面使用行，读档重报不二次消耗',async()=>{
  for(const change of [{learned:false},{holder:'沈美人'},{who:'沈美人'},{}]){
    const f=fixture();f.s.secrets=[{id:'sec2',who:'方嫔',text:'乙丙丁',kind:'隐私',learned:true,...change}];
    await f.audit([player('甲','沈美人'),say()],{dialogueFacts:[used]});
    assert.ok(!f.s.secrets[0].used);
    f.run('reload()');await f.audit(pair(),{dialogueFacts:[used]});
    const expected=!Object.keys(change).length;
    assert.equal(!!f.s.secrets[0].used,expected);
    f.run('reload()');await f.audit(pair(),{dialogueFacts:[used]});
    assert.equal(f.s.dialogueReceipts.length,Number(expected));
  }
});

test('旁白交物须显式给出同一轮本人行，错人、跨玩家轮和不完整引文不作凭',async()=>{
  const narr={who:'narr',text:'甲乙丙丁。'};
  const stock={...incoming,line:'L3',answerLine:'L4'};
  for(const evidence of [{},{actorLine:'L1'},{actorLine:'L2',quote:'乙丙'},{actorLine:'L2',quote:narr.text}]){
    const f=fixture();
    await f.audit([say('戊','沈美人'),act(),narr,player()],{itemTransfers:[{...stock,...evidence}]});
    assert.equal(f.s.inventory.length,Number(evidence.quote===narr.text));
  }
  const f=fixture();
  await f.audit([act(),player(),narr,player()],{itemTransfers:[{...stock,actorLine:'L1'}]});
  assert.equal(f.s.inventory.length,0);
});
test('保留未退交割超过 60 条普通近况，旧档计数落后、跨旬退款和退原物后再滚动可清理',async()=>{
  const f=fixture();f.s.inventory=[{name:'折扇',count:2,description:'原题'}];
  await f.audit(pair(),{itemTransfers:[give],payments:[pay]});
  const transfer=k=>f.s.dialogueReceipts.find(v=>v.kind===k).transferId;
  const itemId=transfer('item'),moneyId=transfer('silver');
  const push=()=>f.run("for(let i=0;i<90;i++)state.dialogueReceipts.push({npc:'沈美人',kind:'visit',turn:state.turn,text:'近况'});state.turn++;reload()");
  f.s.dialogueTaskSeq=0;
  assert.ok(![itemId,moneyId].includes(f.run('dialogueReceiptId(state)')));
  push();
  assert.equal(f.s.dialogueReceipts.length,62);
  const back={kind:'item',returnId:itemId,item:'折扇',count:2,target:'player',handed:true,stage:'returned',line:'L1',answerLine:'L2'};
  const refund={kind:'silver',returnId:moneyId,target:'方嫔',payer:'player',amount:pay.amount,handed:true,stage:'returned',line:'L1'};
  await f.audit([act(),player()],{dialogueFacts:[back,refund]});
  assert.deepEqual(money(f.s),[20,9,2]);
  assert.equal(f.s.inventory[0].description,'原题');
  push();
  assert.equal(f.s.dialogueReceipts.length,60);
  await f.audit([act(),player()],{dialogueFacts:[back,refund]});
  assert.deepEqual(money(f.s),[20,9,2]);
  assert.equal(f.s.inventory.length,1);
});
test('代送药物复命只结原有效果一次，实际服用数量不能再原物退还',async()=>{
  for(const usedCount of [1,2,3,null]){
    const f=fixture('王贵妃');f.s.npcs.王贵妃.formulaVitality=45;
    f.s.npcs.王贵妃.formulaVitalityMax=65;
    const item={name:'疏月丸',count:2,category:'药',crafted:true,craftFx:'recovery'};
    f.s.pending=[{id:'parcel',t:'托药',proxyGift:{carrier:'抱琴',target:'王贵妃',item,gift:true}}];
    const report={id:'parcel',item:item.name,carrier:'抱琴',target:'王贵妃',count:2,status:'received',
      usedBy:'王贵妃',useQuote:'乙',usedCount,line:'L2'};
    await f.audit(pair('王贵妃'),{proxyReports:[report]});
    await f.audit([],{proxyReports:[report]},{end:true});
    const valid=[1,2].includes(usedCount);
    assert.equal(f.s.npcs.王贵妃.formulaVitality,valid?55:45);
    assert.equal(f.s.pending.length,valid?0:1);
    if(!valid)continue;
    const returnId=f.s.dialogueReceipts[0].transferId;
    f.run('reload()');
    const back={kind:'item',returnId,target:'player',item:item.name,handed:true,stage:'returned',line:'L1',answerLine:'L2'};
    await f.audit([act('丙','王贵妃'),player('甲','王贵妃')],{dialogueFacts:[{...back,count:2}]});
    assert.equal(f.s.inventory.length,0);
    await f.audit([],{dialogueFacts:[{...back,count:1}]},{end:true});
    assert.equal(f.s.inventory.length,2-usedCount);
    assert.equal(f.s.npcs.王贵妃.formulaVitality,55);
  }
});

test('本人近况须有结构化归属与已说的原文，寒暄、相似片段或回包扩写不补后台进展',async()=>{
  const f=fixture();
  const hidden='戊己庚辛未说明';
  f.s.npcs.方嫔.lifeArc={rev:2,observed:'乙丙丁'+hidden};
  f.scene.lifeCandidate={npc:'方嫔',rev:2,observed:{text:'乙丙丁'+hidden,serial:3}};
  const base={kind:'activity',scope:'ordinary',stage:'done',effective:true,firsthand:true,disclosed:true,
    target:'方嫔',line:'L2',value:'乙丙丁'};
  await f.audit([player(),say('甲乙丙丁。')],{dialogueFacts:[{...base,value:'乙丙丁'+hidden}]},
    {primary:{scene:{npcActivity:{who:'方嫔',text:hidden,quote:'乙丙丁'}}}});
  assert.equal(f.s.npcs.方嫔.lastActivityTell,undefined);
  await f.audit([],{dialogueFacts:[base]},{end:true});
  const n=f.s.npcs.方嫔;
  assert.equal(n.lastActivityTell.text,base.value);
  assert.equal(n.lastLifeDisclosure,undefined);
  assert.doesNotMatch(JSON.stringify(n.activityByXun),/戊己庚辛/);
});
test('传闻逐句核讲述人、当事人及消息出处，未经复核的套话和转述气泡不能打开人物档',async()=>{
  const f=fixture();
  const base={kind:'rumor',scope:'ordinary',stage:'done',effective:true,line:'L2',value:'甲乙丙丁',sourceText:'戊己',
    target:'唐才人',disclosed:true};
  const bits=[player(),say('听说唐才人昨天见到贵人了，戊己，甲乙丙丁。'),{who:'quote',text:'戊己，甲乙丙丁。',name:'方嫔'}];
  const rejected=[{sourceText:'未见'},{speaker:'沈美人'},{line:'L3'},{scope:'court'},{stage:'proposed'}];
  await f.audit(bits,{dialogueFacts:rejected.map((x,i)=>({...base,...x,part:i+1}))});
  f.run('Game.recordNpcRumor({},null,{},0)');
  const n=f.s.npcs.唐才人;
  assert.equal(n.known,false);assert.equal(n.rumors,undefined);
  await f.audit([],{dialogueFacts:[base,base]},{end:true});
  assert.equal(n.known,true);
  assert.deepEqual([n.rumors.length,n.rumors[0].speaker,n.rumors[0].text,n.rumors[0].source],[1,'方嫔','甲乙丙丁','戊己']);
  assert.equal(Object.values(n.activityByXun)[0][0].source,'传闻');
  f.s.npcs.沈美人.arc='仅自己知道的事';
  f.s.npcs.沈美人.lifeArc={rev:1,observedTurn:f.s.turn,observed:'幕后动向'};
  const options=f.run("npcRumorPrompt(npcRumorTopics('沈美人近来如何'))");
  assert.doesNotMatch(options,/幕后动向|仅自己知道的事/);
  assert.equal(options,f.run("npcRumorPrompt(npcRumorTopics('一二三'))"));
});
test('开场主动交底能用本人明示完整引文入册，错人、无出处、未在场的消息不录',()=>{
  const f=fixture();
  f.scene.lines=[say('戊己庚辛。')];
  const raw={who:'沈美人',speaker:'方嫔',scope:'ordinary',stage:'done',firsthand:true,quote:'戊己庚辛。',text:'戊己庚辛'};
  const add=x=>f.run('Game.recordNpcRumor({npcRumor:'+JSON.stringify({...raw,...x})+'},null,{},0)');
  for(const x of [{quote:'戊己'},{speaker:'抱琴'},{firsthand:false},{scope:'secret'},{who:'无此人'}])assert.equal(add(x),false);
  assert.equal(add({}),true);
  assert.equal(add({}),false);
  assert.equal(f.s.npcs.沈美人.rumors.length,1);
});

const cordial={kind:'rapport',action:'garden',stage:'done',independent:true,result:'cordial',effective:true,basis:'L1',line:'L2'};
test('偶遇好感须实录中独立的双方交谈，未经复核、空谈、谢绝或只有交割都没有加成',async()=>{
  for(const change of [{effective:false},{independent:false},{action:'staff'},{result:'neutral'},{result:'strained'},{line:'L1'},{}]){
    const f=fixture();f.scene.brief={kind:'encounter',opponent:'方嫔'};
    f.run("const empty={gardenRapport:'cordial',statePatch:{}};settleGardenRapport(empty,sceneCtx)");
    assert.deepEqual(list(f.run('empty.statePatch')),{});
    await f.audit(pair(),{dialogueFacts:[{...cordial,...change}]},{end:true});
    f.run('settleGardenRapport(primary,sceneCtx);applyPatch(primary.statePatch,new Set(["方嫔"]))');
    assert.equal(f.s.relationships.方嫔.value,Object.keys(change).length?55:56);
  }
  const f=fixture();f.scene.brief={kind:'encounter',opponent:'方嫔'};
  f.s.inventory=[{name:'折扇',count:2}];
  await f.audit(pair(),{dialogueFacts:[cordial],itemTransfers:[give]});
  f.run('settleGardenRapport(primary,sceneCtx);applyPatch(primary.statePatch,new Set(["方嫔"]))');
  assert.equal(f.s.relationships.方嫔.value,56);
  await f.audit(pair(),{dialogueFacts:[{...cordial,basis:'L3',line:'L4'}]},{end:true});
  f.run('settleGardenRapport(primary,sceneCtx);applyPatch(primary.statePatch,new Set(["方嫔"]))');
  assert.equal(f.s.relationships.方嫔.value,57);
  assert.equal(f.scene.gardenRapportDone,true);
});
test('收场补丁不能给仅列名单、未发言和拒收礼物的人加分，也不能记入失败的复核',async()=>{
  for(const rejected of [true,false]){
    const f=fixture();f.scene.cast=['方嫔','沈美人','皇帝'];
    f.s.inventory=[{name:'折扇',count:2}];
    const p=await f.audit(pair(),rejected?{itemTransfers:[{...give,status:'refused'}]}:null,
      {end:true,primary:{statePatch:{'relationships.方嫔.value':80,relationships:{沈美人:{value:86},皇帝:{value:88}},
        'relationships.皇帝.value':95,servantMood:{沈美人:1}}}});
    assert.deepEqual(list(p.statePatch.relationships),{});
    assert.deepEqual(list(p.statePatch.servantMood),{});
    f.run('applyPatch(primary.statePatch,new Set(sceneCtx.cast))');
    assert.equal(f.s.relationships.方嫔.value,55);
    assert.equal(f.s.relationships.沈美人.value,40);
    assert.equal(f.s.relationships.皇帝.value,52);
  }
});

test('确认当轮立即保存扣款及在途原单，复核未决和切档不写，收场可按原编号接续',async()=>{
  const f=fixture('抱琴');
  const held={...pay,status:'held',target:'方嫔',carrier:'抱琴',wait:2};
  f.run("safePoint={state:JSON.parse(JSON.stringify(state)),history:[]};localStorage.setItem(SV.manual(1),'旧手动档')");
  await f.audit(pair('抱琴'),null);
  assert.equal(f.run("localStorage.getItem(SV.auto)"),null);
  await f.audit([],{payments:[held]},{end:true});
  const id=f.s.pending[0].id;
  const saved=f.run("JSON.parse(localStorage.getItem(SV.auto))");
  assert.equal(saved.state.pending[0].id,id);
  assert.deepEqual(money(saved.state),[17.25,9,2]);
  assert.deepEqual(money(saved.xunStart.state),[20,9,2]);
  assert.equal(f.run("localStorage.getItem(SV.auto)===localStorage.getItem(SV.cur)"),true);
  assert.equal(f.run("localStorage.getItem(SV.manual(1))"),'旧手动档');
  f.run("phase='RESOLVING';state.turn++;syncActionState()");
  await Promise.resolve();
  assert.equal(f.run("JSON.parse(localStorage.getItem(SV.auto)).state.turn"),4);
  f.run("state=JSON.parse(localStorage.getItem(SV.auto)).state;reload()");
  await f.audit(pair('抱琴'),{deliveryResults:[{deliveryId:id,status:'received',line:'L2'}]});
  assert.equal(f.run('JSON.parse(localStorage.getItem(SV.cur)).state.pending.length'),0);
  assert.deepEqual(money(f.run("JSON.parse(localStorage.getItem(SV.auto)).state")),[17.25,11.75,2]);
});

for(const stage of ['refused','withdrawn']){
  test('纯文字原授权关闭后，旧行不得在收场重立物款或委办，新授权独立处理 '+stage,async()=>{
    const f=fixture();
    f.s.inventory=[{name:'折扇',count:6}];
    const line=stage==='refused'?'L2':'L3';
    const stop={kind:'matter',npc:'方嫔',scope:'petition',effective:true,stage,basis:'L1',line,part:3};
    await f.audit([...pair(),player()],{dialogueFacts:[stop],payments:[{...pay,status:stage,npc:'方嫔',line,part:2}],
      itemTransfers:[{...give,status:stage,answerLine:line,part:1}]});
    assert.equal(f.scene.stopped.length,3);
    const proposal=(basis,reply)=>({payments:[{...pay,basis,line:reply,part:2,fresh:true}],
      itemTransfers:[{...give,line:basis,answerLine:reply,part:1,fresh:true}],
      taskUpdates:[{...duty,scope:'petition',target:'皇帝',basis,line:reply,part:3,fresh:true}]});
    await f.audit(pair(),proposal('L1','L5'),{end:true});
    assert.equal(f.s.pending.length,0);
    assert.equal(f.s.inventory[0].count,6);
    assert.deepEqual(money(f.s),[20,9,2]);
    await f.audit(pair(),proposal('L6','L7'),{end:true});
    assert.equal(f.s.inventory[0].count,4);
    assert.deepEqual(money(f.s),[17.25,11.75,2]);
    assert.equal(f.s.pending.length,1);
    assert.equal(f.s.pending[0].dialogueTask.target,'皇帝');
  });
}
test('提前撤销不能冲掉实交的银、物或另一个目标的分项，旁人不能代撤',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:4}];
  await f.audit(pair(),{payments:[pay],itemTransfers:[give]});
  await f.audit([say('戊','沈美人'),player()],{payments:[{...pay,npc:'方嫔',status:'refused',line:'L3'}],
    itemTransfers:[{...give,status:'withdrawn',answerLine:'L4'}]});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);
  assert.equal(f.s.inventory[0].count,2);
  assert.ok(!f.scene.stopped.some(x=>x.kind==='silver'));
  await f.audit(pair(),{taskUpdates:[{...duty,part:2,line:'L6',basis:'L5'}],
    dialogueFacts:[{kind:'matter',npc:'方嫔',stage:'refused',effective:true,scope:'ordinary',part:1,line:'L6',basis:'L5'}]});
  assert.equal(f.s.pending.length,1);
});

test('只准拟稿的原授权不能用来发帖、花钱或送物，改口后的独立实交仍可结算',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'折扇',count:3}];
  const draft={...duty,topic:'备拟名册',draftOnly:true};
  const visit={kind:'visit',npc:'方嫔',from:'player',activity:'garden',stage:'proposed',effective:true,wait:0,basis:'L1',line:'L2'};
  const conflict={payments:[pay],itemTransfers:[give],dialogueFacts:[visit]};
  await f.audit(pair(),{...conflict,taskUpdates:[draft]});
  assert.equal(f.s.pending.length,1);assert.equal(f.s.pending[0].dialogueTask.draftOnly,true);
  await f.audit([],{...conflict},{end:true});
  assert.deepEqual(money(f.s),[20,9,2]);assert.equal(f.s.energy,20);assert.equal(f.s.inventory[0].count,3);
  assert.equal(f.run('SocialVisits.pending(state).length'),0);
  await f.audit(pair(),{payments:[{...pay,basis:'L3',line:'L4'}],
    itemTransfers:[{...give,line:'L3',answerLine:'L4'}]});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);assert.equal(f.s.inventory[0].count,1);
  f.run('reload()');
  assert.equal(f.s.pending[0].dialogueTask.draftOnly,true);
  const order=f.run('dialogueWorkOrder(state.pending[0])');
  assert.equal(order.draftOnly,true);
  assert.equal(f.run("verifiedDialogueOutcome(state.pending[0],{...dialogueWorkOrder(state.pending[0]),draftOnly:false,status:'done',success:true,completionEvidence:'甲'},'甲')"),null);
  assert.equal(f.run("verifiedDialogueOutcome(state.pending[0],{...dialogueWorkOrder(state.pending[0]),status:'done',success:true,completionEvidence:'甲'},'甲').success"),true);
});

test('整场复核期间有人改期、替换或撤掉原单，旧编号回包不能销单或另行扣款',async()=>{
  for(const change of ['state.pending[0].work.due++','state.pending[0]={...state.pending[0]}','state.pending.shift()']){
    const f=fixture();
    await f.audit(pair(),{taskUpdates:[duty]});
    assert.equal(f.s.pending.length,1);
    f.run('const callBefore=callModel;callModel=async(...args)=>{const result=await callBefore(...args);'+change+';return result}');
    await f.audit(pair(),{payments:[{...pay,basis:'L3',line:'L4'}],taskUpdates:[
      {id:'T1',op:'done',stage:'done',result:'success',scope:'ordinary',line:'L4',effective:true}]},{end:true});
    assert.deepEqual(money(f.s),[20,9,2]);
    assert.equal(f.s.pending.length,change.includes('shift')?0:1);
    assert.equal(f.s.dialogueTaskClosed?.length||0,0);
  }
});

test('主叙事和复核各自迟回，仍归原页面才解除等待，不越过新请求修改界面',async()=>{
  for(const change of ['主回包换旬','复核换旬','替换请求']){
    const f=fixture();f.scene.lines=pair();
    f.run("let redraws=0;Game.chatBusy=()=>{};Game.renderSceneOpts=()=>{redraws++};"+
      "Game._sceneResolve=()=>{throw Error('过期回包不得结算')};Game.handleCallErr=e=>{globalThis.unexpected=e};"+
      "callModel=async(m,opts)=>{if(opts.expect==='dialogueReview'){"+
       (change==='复核换旬'?'state.turn++;':'')+"return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],payments:["+JSON.stringify(pay)+"]})}"+
        (change==='主回包换旬'?'state.turn++;':change==='替换请求'?"lastRequest={type:'new'};":"")+
        "return JSON.stringify({narrative:'乙',scene:{who:'方嫔',state:'resolve'},statePatch:{}})};"+
        "Game.requestScene('核账','告退',500,true,false,true)");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.run('globalThis.unexpected?.message'),undefined);
    assert.equal(f.run('redraws'),change==='替换请求'?0:1,change);
    assert.equal(f.run('phase'),change==='替换请求'?'RESOLVING':'EVENT_CHOICE',change);
    assert.deepEqual(money(f.s),[20,9,2]);
  }
});

test('听者切回后看不到中途私语、旁白、转述、整场摘要，公开的话各自可闻',()=>{
  const f=fixture();
  f.scene.lines=[...pair(),player('另一份私托','沈美人'),say('另一份回音','沈美人'),
    {who:'narr',text:'内情'}, {who:'quote',text:'转述'}, {who:'sys',text:'私人记录'},
    {who:'me',listeners:['方嫔','沈美人'],text:'同说'},say('共同答复','沈美人'),player('又来问'),say('答复本人')];
  f.scene.ledger=['整场摘要'];
  for(const who of ['沈美人','方嫔']){
    f.scene.wantWho=who;
    const lines=f.run('Game.sceneContextBlock()');
    assert.doesNotMatch(lines,/整场摘要/);
    assert.match(lines,/同说[\s\S]*共同答复/);
    const recall=f.run('scenePlayerWordRecall(state,sceneCtx.wantWho,[{turn:4,playerWords:scenePlayerWords(sceneCtx)}])');
    assert.ok(recall.some(x=>x.text==='同说'));
    if(who==='沈美人'){
      assert.match(lines,/另一份私托[\s\S]*另一份回音/);
      assert.doesNotMatch(lines,/又来问|答复本人/);
    }else{
      assert.match(lines,/又来问[\s\S]*答复本人/);
      assert.doesNotMatch(lines,/另一份私托|另一份回音|内情|转述|私人记录/);
    }
  }
  assert.equal(f.run('Game.sceneItemReviewRows(sceneCtx).length'),9);
  assert.match(f.run('Game.sceneContextBlock({review:true})'),/整场摘要/);
});

test('实际接话的上下文与短窗口同步按听者隔离，主控宫人拟稿只看已认识及已赴约标记',async()=>{
  const f=fixture('抱琴');
  f.s.socialVisits=[{who:'方嫔',status:'booked'},{who:'沈美人',status:'attended'},{who:'唐才人',status:'attended'}];
  f.scene.lines=[...pair('抱琴'),player('绝不外传的事情'),say('具体的私下回话'),player('眼前事','抱琴')];
  const draft=f.run("buildSceneSystem('抱琴')");
  assert.match(draft,/"draftContacts":\[[^\]]*"attended":true[^\]]*"attended":false/);
  assert.doesNotMatch(f.run("buildSceneSystem('方嫔')"),/"draftContacts"/);
  f.run("let preview;Game.renderSceneOpts=()=>{};Game.chatBusy=()=>{};Game.handleCallErr=()=>{};"+
    "callModel=async(msg,req)=>{preview=JSON.stringify(req.messages);throw Error('停在首包前')};"+
    "Game.requestScene(Game.sceneContextBlock(),'眼前事',500,true,true,false)");
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(f.run('preview'),/眼前事/);
  assert.doesNotMatch(f.run('preview'),/绝不外传的事情|具体的私下回话/);
});

test('同样原话能是新决定。纠正只认有凭据的模型判定，行动、换人、引文缺损均保留原回复',()=>{
  const f=fixture();f.scene.lines=[player(),say('旧丙')];
  const parts=[{who:'方嫔',type:'say',text:'新丁'}];
  const same={kind:'repeat',who:'方嫔',priorQuote:'旧丙',quote:'新丁'};
  const check=(pace,extra={})=>f.run('scenePaceIssue(sceneCtx,'+JSON.stringify({scene:{pace},dialogueCheck:'none',...extra})+','+JSON.stringify(parts)+',"甲")');
  assert.ok(check(same));
  assert.ok(check({...same,kind:'stall',basisQuote:'甲'}));
  for(const v of [null,{...same,priorQuote:'旧'},{...same,quote:'丁'},{...same,who:'沈美人'},{...same,kind:'stall',basisQuote:'乙'}])assert.equal(check(v),'');
  for(const extra of [{dialogueCheck:'action'},{dialogueCheck:'uncertain'},{itemTransfers:[give]},{taskUpdates:[duty]},
    {payments:[pay]},{dialogueFacts:[{}]},{proxyReports:[{}]},{statePatch:{log:'新进展'}}])assert.equal(check(same,extra),'');
  f.scene.lines[1].evidence=[];
  assert.equal(check(same),'');
});

test('未露面的皇帝、普通人的关系标签和世界名册补丁都不能凭空产生帝命资格',async()=>{
  for(const opening of [false,true]){
    const f=fixture();
    f.scene.cast.push('皇帝');
    const primary={statePatch:{'emperor.contact':'未证','emperor.intimacy':98,emperor:{absence:null,memories:['未证']},
      relationships:{方嫔:{type:'宠爱',value:57}},'relationships.方嫔.type':'宠爱','relationships.方嫔.note':'问安',
      'world.emperor.name':'方嫔',world:{emperor:{name:'方嫔'}},'servantNote.皇帝':'未证'},
      scene:{who:'方嫔',speakers:['方嫔','皇帝'],parts:[{type:'say',who:'方嫔',text:'乙'}]}};
    if(opening)f.run("const primary="+JSON.stringify(primary)+";guardDialoguePatch(primary)");
    else await f.audit(pair(),{}, {primary,end:true});
    f.run('applyPatch(primary.statePatch,new Set(sceneCtx.cast))');
    assert.equal(f.s.world.emperor.name,'周景明');
    assert.equal(f.s.relationships.方嫔.type,'好感');
    assert.equal(f.s.relationships.方嫔.value,57);
    assert.equal(f.run("isEmperorInSave(state,'方嫔')"),false);
    assert.deepEqual(list(f.s.emperor),{});
    assert.equal(f.s.servantNote,undefined);
  }
});
test('开场不得先改派系或改销单，收场仅用合法字段。真实御前接触按原规则留痕',async()=>{
  const f=fixture('皇帝');
  f.s.factions=[{name:'一系',members:[]}];
  f.s.pending=[{id:'old',t:'去问'}];
  f.run("const opened={scene:{who:'皇帝',parts:[]},statePatch:{factions:{一系:{members:['方嫔']}},'pending.remove':['去问'],pending:{add:['未证']},'protagonist.silver':88}};guardDialoguePatch(opened);applyPatch(opened.statePatch)");
  assert.equal(f.s.pending.length,1);
  assert.equal(f.s.pending[0].id,'old');
  assert.equal(f.s.factions[0].members.length,0);
  f.scene.standalone=false;
  await f.audit(pair('皇帝'),{},{primary:{statePatch:{'emperor.contact':'未核准的册命',emperor:{intimacy:21,hisState:'越权新旨'},
    'relationships.皇帝.type':'好感',protagonist:{skills:{棋:90}},'protagonist.skills.琴':80,'protagonist.attributes.忌惮':99,
    'world.mainConsort':'方嫔','plots.0.stage':'已兑现','servantIds.0':'皇帝','imperialSeal.give':'方嫔'}},end:true});
  f.run("applyPatch(primary.statePatch,new Set(['皇帝']))");
  assert.equal(f.s.emperor.intimacy,21);assert.equal(f.s.emperor.memories.length,1);
  assert.equal(f.s.emperor.memories[0].text,'当面相叙');
  assert.equal(f.s.relationships.皇帝.type,'宠爱');
  assert.equal(f.s.emperor.hisState,undefined);
  assert.equal(f.s.protagonist.attributes.忌惮,65);
  assert.deepEqual(list(f.s.protagonist.skills),{});
  assert.equal(f.s.imperialSeal,undefined);
  assert.equal(f.s.plots.length,0);
  assert.equal(f.s.servantIds[0],'抱琴');
});

test('求师资格在登门与续办共用，考较后入门仅原师傅和原技艺有效，不二次收费',async()=>{
  const f=fixture();
  f.run("phase='FOCUS_SELECT';Game.round1=(msg,who,cost,opts)=>{globalThis.book={who,cost,opts}};UI.closeSheet=()=>{};Game.askTeach('方嫔','棋')");
  assert.equal(f.run('book.cost'),20);
  f.run('sceneCtx.lesson=book.opts.lesson;sceneCtx.standalone=false;state.energy-=book.cost;phase="EVENT_CHOICE"');
  assert.equal(f.run("dialogueRoleOptions(state,sceneCtx,'方嫔').lesson"),'棋');
  assert.equal(f.run("dialogueRoleOptions(state,sceneCtx,'沈美人').lesson"),undefined);
  const teach={kind:'teach',npc:'方嫔',target:'player',skill:'棋',action:'admit',stage:'done',value:7,basis:'L1',line:'L2',effective:true};
  await f.audit(pair(),{dialogueFacts:[{...teach,stage:'promised'}]});
  assert.deepEqual(list(f.s.protagonist.skills),{});
  const done={...teach,basis:'L3',line:'L4'};
  await f.audit(pair(),{dialogueFacts:[done]});
  await f.audit([],{dialogueFacts:[done]},{end:true,primary:{statePatch:{'protagonist.skills.棋艺':25}}});
  assert.deepEqual(list(f.s.protagonist.skills),{棋艺:7});
  assert.equal(f.s.energy,0);
  assert.equal(f.s.dialogueReceipts.filter(r=>r.kind==='teach').length,1);
  assert.match(f.s.protagonist.skillNotes,/棋艺.*方嫔/);
  assert.equal(f.run("dialogueRoleOptions(state,sceneCtx,'方嫔').lesson"),undefined);
});
test('欠条件、改师傅、换技艺、换旬、未付求师精力和伪造入门点数时仍未习',async()=>{
  const base={kind:'teach',npc:'方嫔',target:'player',skill:'棋',action:'admit',stage:'done',value:7,basis:'L1',line:'L2',effective:true};
  for(const [change,extra] of [
    ['delete sceneCtx.lesson'],['sceneCtx.standalone=true'],['state.npcs.方嫔.skills.棋=50'],
    ['state.npcs.方嫔.known=false'],['state.relationships.方嫔.value=19'],['state.turn++'],
    ['sceneCtx.lesson.npc="沈美人"'],['sceneCtx.lesson.skill="琴"'],['',{skill:'骑射'}],
    ['',{source:'narr',npc:'沈美人'}],['',{stage:'refused'}],['',{value:4}],['',{value:11}],['',{value:5.3}],['',{basis:'L3'}]
  ]){
    const f=fixture();
    f.run("sceneCtx.lesson={npc:'方嫔',skill:'棋',turn:4};sceneCtx.standalone=false;"+change);
    await f.audit(pair(),{dialogueFacts:[{...base,...extra}]},{end:true,primary:{lesson:{npc:'方嫔',skill:'棋',turn:4},statePatch:{'protagonist.skills.棋艺':7}}});
    assert.deepEqual(list(f.s.protagonist.skills),{},change||JSON.stringify(extra));
    assert.equal(f.s.dialogueReceipts?.length||0,0);
  }
});

test('求师按钮开场即允和先考较共用一次入门记录，普通开场不可借补丁增设新艺',async()=>{
  const lesson={npc:'方嫔',skill:'棋',turn:4};
  const admit={kind:'teach',npc:'方嫔',target:'player',skill:'棋',action:'admit',stage:'done',value:8,quote:'本人准许',effective:true};
  for(const mode of ['本人','未开场','节录','旁人','矛盾','候教','同名字段']){
    const f=fixture();
    const p={hasEvent:mode!=='未开场',narrative:'本人准许',scene:{who:'方嫔',parts:[{type:'say',who:mode==='旁人'?'沈美人':'方嫔',text:'本人准许'}]},
      statePatch:{protagonist:{skills:{棋艺:99}},'protagonist.skills.画艺':33,'protagonist.skillNotes':'未核'},
      lesson,dialogueFacts:mode==='矛盾'?[admit,{...admit,stage:'refused'}]:
        [{...admit,...(mode==='节录'?{quote:'准许'}:mode==='候教'?{stage:'promised'}:{})}]};
    const pick=mode==='同名字段'?null:lesson;
    f.run('const opening='+JSON.stringify(p)+',selectedLesson='+JSON.stringify(pick)+';settleLessonOpening(opening,selectedLesson);guardDialoguePatch(opening);applyPatch(opening.statePatch)');
    if(!['本人','未开场'].includes(mode)){
      assert.deepEqual(list(f.s.protagonist.skills),{},mode);
      assert.equal(f.s.protagonist.skillNotes,undefined);
      continue;
    }
    f.scene.lesson=lesson;f.scene.standalone=false;
    await f.audit(pair(),{dialogueFacts:[{...admit,quote:'乙',basis:'L1',line:'L2'}]},{end:true});
    assert.deepEqual(list(f.s.protagonist.skills),{棋艺:8},mode);
    assert.equal(f.s.dialogueReceipts.filter(r=>r.kind==='teach').length,1);
    assert.equal(f.s.npcs.方嫔.memories.length,1);
  }
});

test('多件礼约的详情、候选格、数量和最终交付规则一致，来礼显示实际件数',async()=>{
  const f=fixture();
  f.s.inventory=[{name:'桂花糕',count:1,cooked:true},{name:'桂花糕',count:3,cooked:true}];
  await f.audit(pair(),{dialogueGifts:[{asset:'item',direction:'give',stage:'promised',npc:'方嫔',item:'桂花糕',count:2,line:'L1',effective:true}]});
  f.run("reload();phase='FOCUS_SELECT';const giftKey=pendingKey(state.pending[0]);bagPane='food'");
  const detail=f.run('UI.sheetPendingDetail(giftKey)');
  assert.match(detail,/data-dialogue-quantity[^>]*>须从行囊提交 桂花糕 ×2/);
  const select=f.run("UI.sheetPendingDelivery(giftKey)");
  assert.match(select,/桂花糕 ×2/);
  assert.match(select,/提交这 2 件/);
  assert.doesNotMatch(select,/有 1 件/);
  assert.match(select,/有 3 件/);
  f.s.pending[0].dialogueGift.direction='receive';
  f.s.pending[0].dialogueGift.stage='arrived';
  assert.match(f.run('UI.sheetPendingDetail(giftKey)'),/来礼 · 桂花糕 ×2/);
});
test('在途单只显示当前经手人与真实数量，拟稿单单列授权范围。读档后仍可核对',async()=>{
  const f=fixture('抱琴');
  f.s.inventory=[{name:'折扇',count:2}];
  await f.audit(pair('抱琴'),{itemTransfers:[{...give,recipient:'抱琴',target:'方嫔'}],
    taskUpdates:[{...duty,part:2,draftOnly:true}]});
  f.run("reload();phase='FOCUS_SELECT';const detail=r=>UI.sheetPendingDetail(pendingKey(r))");
  assert.match(f.run('detail(state.pending.find(x=>x.proxyGift))'),/data-dialogue-account="在途".*折扇 ×2.*抱琴.*方嫔/);
  assert.match(f.run('detail(state.pending.find(x=>x.dialogueTask))'),/data-dialogue-account="拟稿".*另行交代/);
});

test('份例对证按路线和全场原行逐证核实，超过十五轮仍能补足，不接缺项、错案或串线',()=>{
  const f=fixture();
  f.scene.lines=[player('甲'),say('案中人'),{who:'me',text:'只求助',layoutHelp:true},
    {who:'me',text:'（结束对证）',closing:true},{who:'quote',name:'方嫔',text:'传闻'},...Array.from({length:16},(_,i)=>player('乙'+i))];
  const heard=f.run('supplyHearingPlayerLines(sceneCtx.lines)');
  assert.equal(heard.length,17);
  assert.equal(heard[0],'甲');
  const proof=[{kind:'ledger',line:'L1',applied:true},{kind:'witness',line:'L17',applied:true},{kind:'order',line:'L17',applied:true}];
  const check=(value={},action='expose')=>f.run("supplyHearingVerdict("+JSON.stringify({
    caseId:'A',action,stage:'done',effective:true,success:true,reason:'甲',evidence:proof,...value})+
    ",supplyHearingPlayerLines(sceneCtx.lines),{id:'A',action:'"+action+"'})");
  assert.ok(check().success);
  assert.ok(check({evidence:proof.slice(0,1)},'clear').success);
  assert.ok(check({evidence:proof.slice(0,2)},'peace').success);
  for(const v of [{caseId:'B'},{action:'clear'},{stage:'promised'},{evidence:proof.slice(0,2)},{evidence:[]},
    {evidence:[...proof,{...proof[0],line:'L18'}]},{evidence:[...proof,{...proof[0],quote:'乙'}]},
    {evidence:[...proof,{...proof[0],applied:false}]},{effective:false},{verified:false},
    {evidence:[{...proof[0],rumor:true},...proof.slice(1)]},{evidence:[...proof.slice(0,2),{...proof[2],verified:false}]}])
    assert.equal(check(v),null);
  assert.equal(check({stage:'failed',success:false,evidence:[]}).success,false);
  f.scene.lines=[player('（结束对证）')];
  assert.equal(f.run('supplyHearingPlayerLines(sceneCtx.lines).length'),1);
});

test('对证裁断在首包前更换案卷或原行即丢弃整份回复，原场可重试',async()=>{
  for(const change of ['state.schemes[0].supply.order=false','sceneCtx.lines[0].text="异"',
    'state.schemes[0]={...state.schemes[0]}','state.schemes.push({...state.schemes[0]})','state.schemes[0].insider=sceneCtx.who']){
    const f=fixture();
    f.scene.lines=pair();
    f.s.schemes=[{id:'S',who:'王贵妃',clueAt:0,fireAt:0,supply:{ledger:true,witness:true,order:true}}];
    f.scene.supplyHearing={id:'S',host:f.scene.who,action:'expose'};
    f.run("Game.chatBusy=Game.renderSceneOpts=()=>{};Game._sceneResolve=()=>{globalThis.overwritten=true};"+
      "Game.handleCallErr=e=>{globalThis.unexpected=e};callModel=async(msg,opts)=>{globalThis.input=JSON.parse(msg);"+
      change+";return JSON.stringify({narrative:'乙',supplyVerdict:{}})};Game.sceneEnd()");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.run("globalThis.unexpected?.message"),undefined);
    assert.equal(f.run("input.案号"),'S');
    assert.deepEqual(list(f.run("input.整场对证.map(r=>[r.line||'',r.text])")),[['L1','甲'],['','乙']]);
    assert.equal(f.run("phase"),"EVENT_CHOICE");
    assert.equal(f.run("globalThis.overwritten"),undefined);
    assert.equal(f.run("lastRequest"),null);
    assert.match(f.run('notices.at(-1)'),/未结算/);
  }
});

test('宫人实际接话既不重传私问，也不因他人待办文字提到自己而获知私单',()=>{
  const f=fixture('抱琴');
  f.scene.round=3;f.scene.maid=true;
  f.scene.lines=[...pair('抱琴'),player('绝不外传的事情？'),say('具体的私下回话？'),player('眼前事','抱琴')];
  f.s.pending=[{text:'抱琴的秘密',due:8,dialogueTask:{id:'A',npc:'方嫔',topic:'抱琴的秘密',scope:'ordinary'}}];
  f.run("Game.requestScene=msg=>globalThis.whole=msg;Game.sceneRound('另问')");
  assert.match(f.run('whole'),/另问/);
  assert.doesNotMatch(f.run('whole'),/绝不外传的事情|具体的私下回话|抱琴的秘密/);
});

test('玩家当面谢绝来礼只销原单，原话、错听者、代签收、旧行重放均无效，跨旬到达后也可谢绝',async()=>{
  const gift={asset:'item',direction:'receive',stage:'promised',npc:'方嫔',item:'桂花糕',count:2,line:'L2',effective:true};
  const reject={id:'T1',op:'done',stage:'refused',effective:true,result:'failed'};
  for(const next of [false,true]){
    const f=fixture();
    f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:3}];
    await f.audit(pair(),{dialogueGifts:[gift],taskUpdates:[{...duty,part:2}]});
    assert.equal(f.s.pending.length,2);
    assert.equal(f.run("dialogueTaskRef(sceneCtx,state.pending.find(x=>x.dialogueGift))"),'T1');
    await f.audit([player('丙','沈美人'),say('丁','沈美人')],{taskUpdates:[{...reject,line:'L3'}]});
    for(const wrong of [{line:'L1'},{line:'L5',stage:'done',result:'success'},{line:'L5',effective:false},{line:'L5',id:'T2'}]){
      await f.audit([player('戊'),say('己')],{taskUpdates:[{...reject,...wrong}]});
      assert.equal(f.s.pending.length,2);
    }
    if(next){
      f.run('state.turn++;reload();dialogueGiftArrivalTick()');
      assert.equal(f.s.pending.find(x=>x.dialogueGift).dialogueGift.stage,'arrived');
    }
    const line='L'+(f.scene.lines.length+1);
    await f.audit(pair(),{taskUpdates:[{...reject,line}]});
    assert.equal(f.s.pending.length,1);
    assert.equal(f.s.pending[0].dialogueTask.npc,'方嫔');
    assert.equal(f.s.dialogueTaskClosed.at(-1).stage,'refused');
    assert.equal(f.s.dialogueReceipts.at(-1).stage,'refused');
    await f.audit([],{taskUpdates:[{...reject,line}],dialogueGifts:[gift]},{end:true});
    assert.equal(f.s.pending.length,1);
    assert.equal(f.s.inventory.length,0);
    assert.equal(f.s.npcs.方嫔.inventory[0].count,3);
  }
});

test('许礼后原存物用尽，只可谢绝或记未送达，不能以原单名称补造物品',async()=>{
  for(const arrived of [false,true]){
    const f=fixture(),person=f.s.npcs.方嫔;
    const item='青玉折枝笺';
    person.inventory=[{name:item,count:1,crafted:true}];
    await f.audit(pair(),{dialogueGifts:[{asset:'item',direction:'receive',stage:'promised',npc:'方嫔',item,line:'L2',effective:true}]});
    assert.equal(f.s.pending.length,1);
    if(arrived)f.run('state.turn++;dialogueGiftArrivalTick()');
    person.inventory=[];
    if(arrived){
      assert.equal(f.run("dialogueGiftAnswer(state,state.pending[0],true)"),'');
      assert.match(f.run("dialogueGiftAnswer(state,state.pending[0],false)"),/谢绝/);
    }else f.run('state.turn++;dialogueGiftArrivalTick()');
    assert.equal(f.s.pending.length,0);
    assert.equal(f.s.dialogueTaskClosed.at(-1).stage,arrived?'refused':'failed');
    assert.equal(f.s.dialogueReceipts.at(-1).item,item);
    assert.equal(f.s.inventory.length,0);
  }
});

test('退系商议的私下拒答与回信只给当事人，读完消息后亦不进入旁人的纪事',async()=>{
  for(const letter of [false,true]){
    const f=ally();
    await f.audit(pair('沈美人'),{dialogueFacts:[faction]});
    const id=f.s.pending[0].id;
    if(letter){
      f.run('state.turn++;reload();applyTalkFactionLetter(state,state.pending[0],{id:state.pending[0].id,npc:"沈美人",decision:"refuse",text:"隐情甲"});'+
        'npcLifeReadNews(npcLifeReadyNews());state.npcLife.news=[]');
    }else await f.audit([player('丙','沈美人'),say('隐情甲','沈美人')],{
      dialogueFacts:[{...faction,id,stage:'refused',line:'L4',basis:'L3'}]});
    assert.equal(f.s.pending.length,0);
    assert.equal(f.s.npcs.沈美人.faction,'甲系');
    assert.match(f.run("JSON.stringify(playerKnownChronicle(state,'沈美人'))"),/隐情甲/);
    assert.doesNotMatch(f.run("JSON.stringify(playerKnownChronicle(state,'王贵妃'))"),/隐情甲/);
    assert.doesNotMatch(f.run("buildSceneSystem('方嫔')"),/隐情甲/);
  }
});

test('拜访首包和收场只给实际听者私账、秘闻与履约记录，文字提到皇帝或曾在场都不能取得御前心绪',()=>{
  const f=fixture();
  f.run("sceneCtx=null;sceneWhoHint=null;history=[{turn:3,focus:'旧档',log:'私信丙',narrative:'私信丙',knownTo:['方嫔']}]");
  f.s.emperor={privateMood:'御前私语丁',memories:[{text:'御前旧事戊'}],hisState:'御前心绪己'};
  f.s.chronicle=[{text:'方嫔的私下商议办结，密约甲',knownTo:['方嫔']}];
  f.s.relationships.方嫔.note='交情细节甲';
  f.s.npcs.方嫔.memories=[{text:'私单甲'}];
  f.s.npcs.沈美人.memories=[{text:'私单乙'}];
  f.s.secrets=[{id:'S1',who:'方嫔',kind:'旧事',text:'已掌握庚',learned:true},
    {id:'S2',who:'沈美人',kind:'旧事',text:'已掌握辛',learned:true}];
  f.s.pending=[{t:'私人差事壬',dialogueTask:{npc:'方嫔',actor:'npc',scope:'ordinary'},work:{due:4}}];
  f.run("const first=openingWho=>JSON.stringify(buildMessages('方嫔沈美人，帝主动与主控相见',{kind:'event',openingWho}))");
  assert.doesNotMatch(f.run("first('')"),/私单甲|私单乙|私信丙|御前私语丁|御前旧事戊|御前心绪己|已掌握庚|已掌握辛|私人差事壬/);
  const one=f.run("first('方嫔')");
  for(const label of ['私单甲','私信丙','已掌握庚','私人差事壬','交情细节甲','密约甲'])assert.ok(one.includes(label),label);
  assert.doesNotMatch(one,/私单乙|御前私语丁|御前旧事戊|御前心绪己|已掌握辛/);
  assert.match(f.run("first('皇帝')"),/御前私语丁/);
  assert.doesNotMatch(f.run("first('皇帝')"),/私单甲|私单乙|私信丙|已掌握庚|已掌握辛|私人差事壬/);
  f.run("reset();sceneCtx.cast.push('皇帝','沈美人');sceneCtx.wantWho='沈美人'");
  const closed=f.run("JSON.stringify(buildSettleMessages('方嫔沈美人，帝主动与主控相见'))");
  assert.match(closed,/私单乙/);
  assert.match(closed,/已掌握辛/);
  assert.doesNotMatch(closed,/私单甲|私信丙|御前私语丁|御前旧事戊|御前心绪己|已掌握庚|私人差事壬|交情细节甲|密约甲/);
  assert.doesNotMatch(f.run("sceneCtx.chamber=true;buildSceneSystem('沈美人')"),/御前私语丁|御前旧事戊|御前心绪己|密约甲/);
  assert.equal(f.s.relationships.方嫔.note,'交情细节甲');
});

test('同一人一次接下不同分项的赏银与实付，乱序、重报或事后换分项不能再扣',async()=>{
  for(const reversed of [false,true]){
    const f=fixture();
    const fee={...pay,part:1,gift:false,amount:3.25},reward={...pay,part:2};
    const payments=reversed?[reward,fee]:[fee,reward];
    await f.audit(pair(),{payments});
    assert.deepEqual(money(f.s),[14,15,2]);
    assert.equal(f.s.relationships.方嫔.value,56);
    assert.equal(new Set(f.s.dialogueReceipts.map(r=>r.transferId)).size,2);
    await f.audit([],{payments:[...payments,{...fee,amount:8,part:3,fresh:true}]},{end:true});
    assert.deepEqual(money(f.s),[14,15,2]);
    assert.equal(f.s.relationships.方嫔.value,56);
  }
});

test('多笔交款按原授权的分项顺序验余额，部分超支不动超支项，同额退款须唯一原号',async()=>{
  for(const balance of [4,20]){
    const f=fixture();
    f.s.protagonist.silver=balance;
    const first={...pay,part:1,gift:false},second={...pay,part:2,fresh:true};
    await f.audit(pair(),{payments:[second,first]});
    assert.deepEqual(money(f.s),balance===4?[1.25,11.75,2]:[14.5,14.5,2]);
    assert.equal(f.s.relationships.方嫔.value,balance===4?55:56);
    if(balance===4)continue;
    const refund={kind:'silver',target:'方嫔',payer:'player',amount:2.75,handed:true,stage:'returned',paymentLine:'L1',line:'L4'};
    await f.audit([player(),act()],{dialogueFacts:[refund]});
    assert.deepEqual(money(f.s),[14.5,14.5,2]);
    const returnId=f.s.dialogueReceipts.find(r=>r.part===1).transferId;
    await f.audit([],{dialogueFacts:[{...refund,returnId}]},{end:true});
    assert.deepEqual(money(f.s),[17.25,11.75,2]);
    assert.equal(f.s.dialogueReceipts.find(r=>r.part===1).returned,true);
    assert.ok(!f.s.dialogueReceipts.find(r=>r.part===2).returned);
  }
});

test('跨年切换到快进，原期限仍按可玩旬，直付、在途复命、来礼及退回均按实际金额和件数',async()=>{
  const f=fixture('抱琴');
  f.s.turn=23;
  f.s.time={era:'景和',year:1,month:12,xun:'上旬'};
  f.s.fastPace=true;
  f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:3}];
  const held={...pay,status:'held',target:'方嫔',carrier:'抱琴',wait:2};
  await f.audit(pair('抱琴'),{payments:[held]});
  const deliveryId=f.s.pending[0].id;
  assert.equal(f.s.pending[0].work.due,25);
  assert.equal(f.run('turnDateLabel(25,state)'),'明年正月');
  f.run('focusId="方嫔";reset()');
  await f.audit(pair(),{dialogueGifts:[{direction:'receive',item:'桂花糕',count:2,stage:'promised',wait:2,effective:true,npc:'方嫔',line:'L2'}]});
  assert.equal(f.s.pending.length,2);
  f.run('const next=()=>{const prev=xunSerial(state.time);state.turn++;state.time=advanceTime(state.time,requestedFastPace(state));'+
    'paceRememberDate(state,prev);dialogueGiftArrivalTick();reload()};next()');
  assert.equal(f.run('fastPace()'),false);
  assert.equal(f.s.pending.find(r=>r.dialogueGift).dialogueGift.stage,'promised');
  f.run('next()');
  assert.equal(f.run('fastPace()'),true);
  assert.equal(f.s.turn,25);
  assert.equal(f.s.time.month,1);
  assert.equal(f.s.time.year,2);
  assert.equal(f.s.pending.find(r=>r.dialogueGift).dialogueGift.stage,'arrived');
  assert.equal(f.s.inventory.length,0);
  f.run("dialogueGiftAnswer(state,state.pending.find(r=>r.dialogueGift),true);reload()");
  assert.equal(f.s.inventory.find(r=>r.name==='桂花糕').count,2);
  assert.equal(f.s.npcs.方嫔.inventory[0].count,1);
  await f.audit(pair(),{deliveryResults:[{deliveryId,status:'received',line:'L2'}]});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);
  await f.audit(pair(),{payments:[{...pay,amount:1.25,basis:'L3',line:'L4'}]});
  assert.deepEqual(money(f.s),[16,13,2]);
  const returnId=f.s.dialogueReceipts.findLast(r=>r.amount===1.25).transferId;
  await f.audit([player(),act()],{dialogueFacts:[{kind:'silver',target:'方嫔',payer:'player',amount:1.25,
    handed:true,stage:'returned',returnId,line:'L6'}]});
  assert.deepEqual(money(f.s),[17.25,11.75,2]);
  assert.equal(f.s.pending.length,0);
});
test('来礼复核错引赠主事后确认，补核按实际玩家行纠正而非程序猜测',async()=>{
  const f=fixture();
  f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:2}];
  await f.audit([say('把这包桂花糕给你。'),player('我收下了。'),say('你既已收下便好。')],
    {itemTransfers:[{...incoming,answerLine:'L3'}]},
    {more:[{itemTransfers:[incoming]}]});
  assert.equal(f.s.inventory[0].count,1);
  assert.equal(f.s.npcs.方嫔.inventory[0].count,1);
  const correction=f.run('requests.at(-1)');
  assert.equal(correction.recheck[0].answerLine,'L3');
  assert.equal(correction.playerReplyLines.find(x=>x.npc==='方嫔').lines[0].line,'L2');
});
test('旁白递物补核必须选同轮赠主实际行，第三人见证不能冒充赠主',async()=>{
  const f=fixture();
  f.s.npcs.方嫔.inventory=[{name:'桂花糕',count:2}];
  const hand={...incoming,line:'L2',answerLine:'L3',actorLine:'L2'};
  await f.audit([say('这个给你。'),{who:'narr',text:'方嫔递来桂花糕。'},player('我收下。')],{itemTransfers:[hand]},
    {more:[{itemTransfers:[{...hand,actorLine:'L1'}]}]});
  assert.equal(f.s.inventory[0].count,1);
  const correction=f.run('requests.at(-1)');
  assert.equal(correction.narrationWitnesses[0].witnesses[0].line,'L1');
  assert.equal(correction.recheck[0].actorLine,'L2');
});
test('信物知情属于独立语义事实，实际告知只写给真实听者，不改变原件',async()=>{
  const f=fixture('沈美人');
  f.run(`const piece={name:'玉佩',count:1,kind:'首饰',pawnable:true,usable:false};Keepsakes.receive(state,piece,{npc:'方嫔'});state.inventory.push(piece)`);
  const info={pieceId:'K1',giver:'方嫔',listener:'沈美人',basis:'L1',line:'L2'};
  await f.audit([player('我这玉佩是方嫔所赠。','沈美人'),say('原来是她送的。','沈美人')],{keepsakeKnowledge:[info]},{end:true});
  assert.deepEqual(list(f.s.keepsakeBook.records[0].known),['方嫔','沈美人']);
  assert.equal(f.s.inventory[0].pieceId,'K1');
  assert.equal(f.s.inventory[0].count,1);
  assert.equal(f.s.keepsakeBook.records[0].reports.length,1);
});
test('玩家跨轮转赠信物，原赠主与现收件人不混淆，实际收下前原件留在行囊',async()=>{
  const f=fixture('沈美人');
  f.run(`const piece={name:'玉佩',count:1,kind:'首饰',pawnable:true,usable:false};Keepsakes.receive(state,piece,{npc:'方嫔'});state.inventory.push(piece)`);
  const sent={recipient:'沈美人',item:'玉佩',id:'I1',count:1,gift:true,status:'handed',line:'L1'};
  await f.audit([player('这枚方嫔送的玉佩，我想赠你。','沈美人'),say('我还没有想好。','沈美人')],{playerItemTransfers:[sent]});
  assert.equal(f.s.inventory.length,1);
  await f.audit([player('（把玉佩递到她手边）请收下。','沈美人'),say('好，我收下了。','沈美人')],
    {playerItemTransfers:[{...sent,status:'accepted',answerLine:'L4'}]},{end:true});
  assert.equal(f.s.inventory.length,0);
  assert.equal(f.s.keepsakeBook.records[0].owner,'沈美人');
  assert.equal(f.s.keepsakeBook.records[0].origin.npc,'方嫔');
});
test('退还原信物必须真实退回且玩家接回，保留赠主和唯一身份',async()=>{
  const f=fixture('沈美人');
  f.run(`const piece={name:'玉佩',count:1,kind:'首饰',pawnable:true,usable:false};Keepsakes.receive(state,piece,{npc:'方嫔'});state.inventory.push(piece)`);
  await f.audit([player('玉佩赠你。','沈美人'),say('我收下了。','沈美人')],{playerItemTransfers:[{recipient:'沈美人',item:'玉佩',id:'I1',count:1,gift:true,status:'accepted',line:'L1',answerLine:'L2'}]});
  assert.equal(f.s.inventory.length,0);
  const ret=f.s.dialogueReceipts.find(x=>x.kind==='item'&&x.stage==='done');
  f.run('reload()');
  const back={returnId:ret.transferId,npc:'沈美人',item:'玉佩',count:1,handed:true,line:'L1',actionLine:'L2',answerLine:'L3'};
  await f.audit([say('还给你。','沈美人'),{who:'narr',text:'沈美人把玉佩递来。'},player('我接回原物。','沈美人')],{returnedItems:[back]},{end:true});
  assert.equal(f.s.inventory.length,1);
  assert.equal(f.s.inventory[0].pieceId,'K1');
  assert.equal(f.s.keepsakeBook.records[0].origin.npc,'方嫔');
  assert.equal(f.s.keepsakeBook.records[0].owner,'player');
});

test('银款已退后的两件独立委办，分流错引行号不吞掉原有有效承领；撤回一件不影响另一件',async()=>{
  const f=fixture('抱琴');
  const held={...pay,status:'held',target:'方嫔',carrier:'抱琴',wait:2};
  await f.audit(pair('抱琴'),{payments:[held]});
  const deliveryId=f.s.pending[0].id;
  await f.audit(pair('抱琴'),{deliveryResults:[{deliveryId,status:'returned',line:'L4'}]});
  assert.equal(f.s.protagonist.silver,20);
  const first={...duty,basis:'L5',line:'L6',part:1,topic:'请示皇后明日请安',scope:'petition',wait:1};
  const second={...duty,basis:'L5',line:'L6',part:2,topic:'查膳食份例明细',scope:'inquiry',wait:1};
  await f.audit(pair('抱琴'),{taskUpdates:[first,second]},{more:[{routes:[
    {ref:1,kind:'task',scope:'petition',effective:true,origin:'L3',part:1},
    {ref:2,kind:'task',scope:'inquiry',effective:true,origin:'L5',part:1}],payments:[],deliveryResults:[]}]});
  assert.ok(f.run('requests.some(r=>r.drafts?.some(d=>d.topic==="查膳食份例明细"))'));
  assert.equal(f.s.pending.length,2);
  assert.deepEqual(list(f.s.pending.map(r=>r.t)),['请示皇后明日请安','查膳食份例明细']);
  const entries=f.run('dialogueTaskEntries(state,sceneCtx)');
  const id=entries.find(x=>x.row.t==='请示皇后明日请安').ref;
  await f.audit(pair('抱琴'),{taskUpdates:[{op:'done',id,stage:'withdrawn',result:'failed',effective:true,line:'L7'}]},{more:[{taskClosures:[{id,stage:'withdrawn',line:'L7'}]}]});
  assert.deepEqual(list(f.s.pending.map(r=>r.t)),['查膳食份例明细']);
  assert.equal(f.s.protagonist.silver,20);
});

test('代银退回动作在旁白，模型绑定同轮经手人凭据后原银只退一次',async()=>{
  const f=fixture('抱琴');
  await f.audit(pair('抱琴'),{payments:[{...pay,status:'held',target:'方嫔',carrier:'抱琴',wait:2}]});
  const deliveryId=f.s.pending[0].id;
  const report={deliveryId,status:'returned',line:'L5'};
  const lines=[player('把原银退回。','抱琴'),say('奴婢遵命。','抱琴'),{who:'narr',text:'她将原银双手奉还。'},player('本宫收回原银。','抱琴')];
  await f.audit(lines,{deliveryResults:[report]},{more:[
    {deliveryResults:[report],routes:[],payments:[]},
    {deliveryResults:[{...report,line:'L4',actionLine:'L5'}]}]});
  assert.equal(f.run('requests.at(-1).orders[0].narrationLines[0].witnesses[0].line'),'L4');
  assert.equal(f.s.protagonist.silver,20);
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.dialogueReceipts.filter(r=>r.stage==='returned').length,1);
  await f.audit([],{deliveryResults:[{...report,line:'L4',actionLine:'L5'}]},{end:true});
  assert.equal(f.s.protagonist.silver,20);
});

test('代银旁白不得借跨轮或其他人身份冒认退款',()=>{
  const f=fixture('抱琴');
  const r=[{type:'player',text:'托她递钱'},{type:'say',who:'抱琴',text:'收了'},
    {type:'player',text:'这笔作罢'},{type:'say',who:'沈美人',text:'我知道'},{type:'narr',text:'银子被交还'}];
  const d={deliveryId:'test',carrier:'抱琴',target:'方嫔',payer:'player',amount:3,line:'L2'};
  const v={deliveryId:'test',status:'returned',line:'L5',actorLine:'L2'};
  f.run('globalThis.testRows='+JSON.stringify(r)+';globalThis.testOrder='+JSON.stringify(d)+';globalThis.testResult='+JSON.stringify(v));
  assert.equal(f.run('deliveryDecision(testOrder,[testResult],testRows)'),null);
  assert.equal(f.run("deliveryDecision(testOrder,[{...testResult,actorLine:'L4'}],testRows)"),null);
});

test('退款被误报为撤回另一原单时必须保留原单；经手人反问不能自行撤令',async()=>{
  const f=fixture('抱琴');
  const task={...duty,topic:'查膳食份例明细',scope:'inquiry',wait:2};
  await f.audit(pair('抱琴'),{taskUpdates:[task]});
  const taskRef=f.run('dialogueTaskEntries(state,sceneCtx)[0].ref');
  await f.audit(pair('抱琴'),{payments:[{...pay,status:'held',basis:'L3',line:'L4',target:'方嫔',carrier:'抱琴',wait:2}]});
  const deliveryId=f.s.pending.find(r=>r.proxyGift).id;
  const closure={op:'done',id:taskRef,stage:'withdrawn',result:'failed',effective:true,line:'L5'};
  await f.audit([player('只撤回方才那笔银子。','抱琴'),say('原数奉还。娘娘是改了主意吗？','抱琴')],
    {deliveryResults:[{deliveryId,status:'returned',line:'L6'}],taskUpdates:[closure]},
    {more:[{taskClosures:[{id:taskRef,stage:'unchanged'}]}]});
  assert.equal(f.s.protagonist.silver,20);
  assert.deepEqual(list(f.s.pending.map(r=>r.t)),['查膳食份例明细']);
  assert.ok(f.run('requests.some(r=>r.candidates?.some(c=>c.id===\"'+taskRef+'\"))'));
  await f.audit([say('娘娘是不是改了主意？','抱琴')],{taskUpdates:[{...closure,line:'L7'}]},
    {more:[{taskClosures:[{id:taskRef,stage:'unchanged'}]}]});
  assert.equal(f.s.pending.length,1);
});

test('尚在承领阶段的独立差事复命不把同场其他任务的原话当作已执行进展',()=>{
  const f=fixture();
  const x={dialogueTask:{actor:'npc',scope:'inquiry',stage:'promised'},work:{note:'先请皇后再查膳食，两件都应下。'}};
  f.run('globalThis.testDuty='+JSON.stringify(x));
  const p=f.run('pendingTaskProgress(testDuty)');
  assert.match(p,/尚无已核实的实质进展/);
  assert.doesNotMatch(p,/皇后/);
  f.run("testDuty.dialogueTask.stage='working';testDuty.work.note='已向内务府核实一份清单。'");
  assert.equal(f.run('pendingTaskProgress(testDuty)'),'已向内务府核实一份清单。');
  assert.match(f.run("finalPendingReplyMessages('仅查膳食')[0].content"),/其他差事只是历史语境/);
});

const bondReply={kind:'bond',npc:'方嫔',action:'拉拢',target:'沈美人',stage:'promised',effective:true,basis:'L1',line:'L2'};
const askBond=()=>[player('沈妹妹孤身在此，下回能否替她说句话？'),say('我愿意替她说句话。')];
const hearBond=(f,overrides={},lines=askBond())=>f.audit(lines,{dialogueFacts:[{...bondReply,...overrides}]});

test('拉拢只记本人答话，收场补核不叠加。不替沈美人答应，第三人无回忆、无私信',async()=>{
  const f=fixture();
  await hearBond(f);
  assert.equal(f.run('requests.length'),1);
  assert.ok(f.run('requests[0].roles.find(r=>r.npc==="方嫔").bonds.peers.includes("沈美人")'));
  assert.equal(f.s.dialogueReceipts.length,1);
  assert.equal(f.s.dialogueReceipts[0].kind,'bond');
  assert.equal(f.s.npcs.方嫔.memories.length,1);
  assert.equal(f.s.npcs.沈美人.memories,undefined);
  assert.equal(f.s.pending.length,0);
  assert.equal(f.run("PalaceBonds.known(state).length"),0);
  assert.equal(f.run("courtTie('方嫔','沈美人')"),0);
  assert.ok(f.run("PalaceBonds.leaning(state,'方嫔','沈美人')")>0);
  assert.equal(f.run("PalaceBonds.leaning(state,'沈美人','方嫔')"),0);
  assert.doesNotMatch(f.run("JSON.stringify(compactState(state,'拜访沈美人',null,'沈美人'))"),/暂时答应|替沈美人说话/);
  await f.audit([],{dialogueFacts:[bondReply]},{end:true});
  assert.equal(f.s.dialogueReceipts.length,1);
  f.run('reload();state.turn+=2');
  assert.ok(f.run("PalaceBonds.promise(state,'方嫔','沈美人')"));
  assert.equal(f.run("state.turn++;PalaceBonds.promise(state,'方嫔','沈美人')"),undefined);
});

test('人情干预必须由本人听到并开口，场外代答、未核实、失效场景、越权结盟和矛盾判定均不收',async()=>{
  for(const [change,lines,setup] of [
    [{stage:'done'}],[{action:'结盟'}],[{action:'离间'}],[{stage:'withdrawn'}],[{target:'方嫔'}],[{target:'唐才人'}],
    [{target:'皇帝'}],[{target:'抱琴'}],[{effective:false}],[{basis:'L2'}],[{line:'L1'}],
    [{},[player('试问','王贵妃'),say()]],[{},[player(),say('她替你点了头','沈美人')]],[{},[player(),act()]],
    [{},null,'state.npcs.沈美人.status="离宫"'],[{},null,'sceneCtx.envoy=true'],
    [{},null,'state.npcs.方嫔.dead=true'],[{},null,'sceneCtx.banquet=true']
  ]){
    const f=fixture();
    if(setup)f.run(setup);
    await hearBond(f,change,lines||askBond());
    assert.equal(f.s.dialogueReceipts?.length||0,0,JSON.stringify([change,lines,setup]));
  }
  const f=fixture();
  await f.audit(askBond(),{dialogueFacts:[bondReply,{...bondReply,stage:'refused'}]});
  assert.equal(f.s.dialogueReceipts?.length||0,0);
  await f.audit(askBond(),null,{primary:{dialogueFacts:[{...bondReply,basis:'L3',line:'L4'}]}});
  assert.equal(f.s.dialogueReceipts?.length||0,0);
});
test('同样一句话只按独立复核结算。劝和可婉拒、改口，离间暂时改变取舍而不虚构翻脸',async()=>{
  for(const action of ['劝和','离间']){
    const f=fixture();
    f.run("PalaceBonds.record(state,'方嫔','沈美人','结怨','old')");
    const prior=f.run("PalaceBonds.leaning(state,'方嫔','沈美人')");
    const chat=[player('那张帖子，你当真想好了？'),say('我答应照你说的做。')];
    await hearBond(f,{action},chat);
    assert.equal(Math.sign(f.run("PalaceBonds.leaning(state,'方嫔','沈美人')")-prior),action==='劝和'?1:-1);
    assert.equal(f.run("courtTie('方嫔','沈美人')"),-8);
    await hearBond(f,{action,stage:'withdrawn',basis:'L3',line:'L4'},[player('还做得数吗？'),say('前言作罢。')]);
    assert.equal(f.run("PalaceBonds.leaning(state,'方嫔','沈美人')"),prior);
    assert.deepEqual(list(f.s.dialogueReceipts.map(x=>x.stage)),['promised','withdrawn']);
    f.run('reload()');
    await hearBond(f,{action,stage:'refused'},[player('请三思。'),say('我不答应。')]);
    assert.equal(f.s.dialogueReceipts.at(-1).stage,'refused');
    assert.equal(f.run('PalaceBonds.known(state).length'),0);
  }
});
test('试探须当事人亲述一条有据可说的往来，缺少引文、捏造来源、私下结盟都不能公开',async()=>{
  const f=fixture(),value='那回是我帮沈美人取回了庚帖';
  f.run("PalaceBonds.record(state,'方嫔','沈美人','相助','journal/3/方嫔',{turn:3}).direct=true");
  const fact={...bondReply,action:'试探',stage:'done',disclosed:true,firsthand:true,value,ref:'journal/3/方嫔'};
  const lines=[player('可曾帮过她？'),say(value+'。')];
  for(const extra of [{value:'没有说过的话'},{disclosed:false},{firsthand:false},{ref:'other'},{target:'王贵妃'}]){
    f.run('reset()');await hearBond(f,{...fact,...extra},lines);
    assert.equal(f.run('PalaceBonds.known(state).length'),0);
  }
  f.run('reset()');await hearBond(f,fact,lines);
  assert.match(f.run('UI.sheetPalaceBonds()'),/亲述.*方嫔帮了沈美人/);
  assert.equal(f.run("!!PalaceBonds.pair(state,'方嫔','沈美人').events[0].open"),false);
  assert.equal(f.run("bondTalkOptions(state,sceneCtx,'沈美人').facts"),undefined);
  assert.doesNotMatch(f.run("dialogueFactPrompt(state,sceneCtx)"),/journal\/3|bonds/);
  f.run('reload();normalizePalaceBonds(state)');
  assert.match(f.run('UI.sheetPalaceBonds()'),/亲述.*方嫔帮了沈美人/);
  assert.equal(f.run("bondTalkOptions(state,sceneCtx,'沈美人').facts"),undefined);
  assert.equal(f.run("courtTie('方嫔','沈美人')"),8);
  f.run("reset();PalaceBonds.record(state,'方嫔','沈美人','结盟','secret')");
  const prior=f.run('UI.sheetPalaceBonds()');
  await hearBond(f,{...fact,ref:'secret'},lines);
  assert.equal(f.run('UI.sheetPalaceBonds()'),prior);
  assert.doesNotMatch(prior,/盟友|立约/);
});
test('信物只认手中原件和确知来历的听者，不因同名、冒称、转交后或旁人知晓而透露交情',async()=>{
  const f=fixture();
  f.run(`const it={name:'双鱼佩',kind:'首饰',count:1};
    state.inventory.push(it);Keepsakes.receive(state,it,{npc:'沈美人',proof:'旧礼',witnesses:['王贵妃']});`);
  const id=f.s.inventory[0].pieceId;
  assert.ok(id);
  await hearBond(f,{pieceId:id});
  assert.equal(f.s.dialogueReceipts?.length||0,0);
  f.run("reset();Keepsakes.learn(state,it,'方嫔',{giver:'沈美人'})");
  await hearBond(f,{pieceId:id},[player('可记得这双鱼佩？也请你帮沈妹妹一把。'),say('我会帮她。')]);
  assert.equal(f.s.dialogueReceipts[0].pieceId,id);
  f.run("reset();Keepsakes.move(state,it,'王贵妃','交付',{});state.inventory=[{name:'双鱼佩',kind:'首饰',count:1}]");
  assert.equal(f.run("bondTalkOptions(state,sceneCtx,'方嫔').pieces"),undefined);
  assert.equal(f.run("PalaceBonds.known(state).length"),0);
});

test('联合布局绑定真把柄和对象，独立复核才可应允。兑现仅一次，不能看到别人的把柄清单',async()=>{
  const f=fixture();
  const setup=`const lead={id:'玉牒',createdTurn:4,spyLeverage:{npc:'沈美人',level:2,quality:35,fact:'暗中涂了赤纹图章'}};
    state.spyLeverages=[lead,{id:'禁物',spyLeverage:{npc:'王贵妃',fact:'另案私物'}},
      {id:'伪印',spyLeverage:{npc:'沈美人',forgery:{quality:12}}}];
    const choose=()=>resolveLeverageLayout(state,lead,{id:'favor'});
    const base=layoutOdds(lead);`;
  f.run(setup);
  const consent=[player('我手里这张玉牒能证明沈美人动了图章。你愿一道办吗？'),say('此事我愿出力。')];
  for(const ref of ['虚构','禁物','伪印']){
    await hearBond(f,{action:'合谋',ref},consent);
    assert.equal(f.s.dialogueReceipts?.length||0,0);
    f.run('reset()');
  }
  assert.doesNotMatch(f.run("dialogueFactPrompt(state,sceneCtx)"),/玉牒|禁物|赤纹图章|另案私物/);
  await hearBond(f,{action:'合谋',ref:'玉牒'},consent);
  assert.ok(f.run('requests.at(-1).roles[0].bonds.plans.some(x=>x.ref==="玉牒")'));
  assert.equal(f.run("layoutOdds(lead)-base"),5);
  assert.match(f.run("UI.leverageGoalHtml(lead,'玉牒')"),/方嫔应过此事/);
  assert.equal(f.s.spyLeverages.length,3);
  f.run('reload();normalizePalaceBonds(state);const item=state.spyLeverages[0];const result=resolveLeverageLayout(state,item,{id:"favor"})');
  assert.equal(f.run('result.chance-base'),5);
  assert.match(f.run('result.effect'),/方嫔依约出力/);
  assert.equal(f.run("PalaceBonds.view(state,'方嫔','沈美人').event.kind"),'谋划');
  assert.equal(f.run("PalaceBonds.view(state,'沈美人','方嫔')"),undefined);
  assert.equal(f.run("courtTie('沈美人','方嫔')"),0);
  assert.equal(f.run("PalaceBonds.known(state).length"),0);
  assert.equal(f.run('resolveLeverageLayout(state,item,{id:"favor"})'),null);
  assert.equal(f.s.layoutResults.length,1);
});

test('应下后改口、转而护住盟友或退场，不再给联合布局加成。临时站队不会直接告知玩家',async()=>{
  for(const stop of ['改口','转向','退场','过期']){
    const f=fixture();
    f.run(`const it={id:'红笺',createdTurn:3,spyLeverage:{npc:'沈美人',level:2,quality:35,fact:'私改花名册'}};
      state.spyLeverages=[it];const base=layoutOdds(it)`);
    const offer={action:'合谋',ref:'红笺'};
    await hearBond(f,offer,[player('请你同我用红笺揭出沈美人。'),say('我愿相帮。')]);
    assert.equal(f.run('layoutOdds(it)-base'),5);
    if(stop==='改口')await hearBond(f,{...offer,stage:'withdrawn',basis:'L3',line:'L4'},[player('还肯吗？'),say('不能再帮你了。')]);
    if(stop==='退场')f.s.npcs.方嫔.status='离宫';
    if(stop==='过期')f.s.turn+=3;
    if(stop==='转向'){
      f.run("PalaceBonds.record(state,'方嫔','沈美人','作保','case/1');state.relationships.方嫔.value=0");
      assert.equal(f.run('layoutOdds(it)-base'),5,'成算预览不能泄露私下改口');
    }
    const result=f.run("resolveLeverageLayout(state,it,{id:'fear'})");
    assert.equal(result.chance,f.run('base'));
    assert.doesNotMatch(result.effect,/依约出力|提醒|私盟/);
    assert.equal(f.run("PalaceBonds.known(state).length"),0);
    if(stop==='转向')assert.equal(f.run("PalaceBonds.view(state,'沈美人','方嫔').event.kind"),'提醒');
  }
});

test('沿用同一句提议的后续亲口撤回可以覆盖原承诺，复核重放只留一次改口',async()=>{
  const f=fixture();
  await hearBond(f);
  const withdrawn={...bondReply,stage:'withdrawn',line:'L3'};
  await hearBond(f,withdrawn,[say('且慢，我方才应得太快了。这件事我不能做。')]);
  await f.audit([],{dialogueFacts:[bondReply,withdrawn]},{end:true});
  assert.deepEqual(list(f.s.dialogueReceipts.map(x=>x.stage)),['promised','withdrawn']);
  assert.equal(f.run("PalaceBonds.promise(state,'方嫔','沈美人')"),undefined);
});
test('劝和后只在有实际回应时串起旧事，另一宫不会从此事倒推出私下劝说',async()=>{
  const f=fixture();
  f.run("PalaceBonds.record(state,'方嫔','沈美人','结怨','old')");
  await hearBond(f,{action:'劝和'},[player('沈美人的事不如各退一步。'),say('我愿与她言和。')]);
  assert.equal(f.run("PalaceBonds.known(state).length"),0);
  f.run(`state.turn++;
    PalaceBonds.record(state,'方嫔','沈美人','修好','case/9/4',{open:true,seen:'公报',subject:'女学席位'});`);
  assert.match(f.run('UI.sheetPalaceBonds()'),/你曾向方嫔劝和.*女学席位/);
  assert.equal(f.run("PalaceBonds.promise(state,'方嫔','沈美人')"),undefined);
  assert.doesNotMatch(f.run("PalaceBonds.brief(state,'沈美人',['方嫔'])"),/你曾|主控|劝和|应允/);
  assert.equal(f.s.npcs.沈美人.memories,undefined);
});
test('拉拢她为自己出力只影响下次真实求援的意愿，交情太浅仍会被拒绝',async()=>{
  for(const [value,success] of [[23,true],[2,false]]){
    const f=fixture();
    f.s.relationships.方嫔.value=value;
    f.run(`const sc={id:'help',who:'沈美人',method:'allotment',severity:1,stage:'布子',clues:[]};
      state.schemes=[sc];openResponse(sc);`);
    assert.equal(f.run("responseAidOffer(state,sc,'方嫔').points"),0);
    await hearBond(f,{target:'player'},[player('若有人递状，能替我说句话么？'),say('好，我会尽力。')]);
    assert.equal(!!f.run("askResponseAid(state,sc,'方嫔').points"),success);
    assert.equal(f.run("PalaceBonds.promise(state,'方嫔','player')"),undefined);
    assert.equal(f.run('PalaceBonds.known(state).length'),0);
  }
});

test('拒绝另一件提议不替本人撤约，先前的承诺只影响下一次往来',async()=>{
  const f=fixture();
  await hearBond(f);
  await hearBond(f,{action:'离间',stage:'refused',basis:'L3',line:'L4'},
    [player('那你也提防着沈美人，可好？'),say('我不愿疑她。')]);
  const pledge="PalaceBonds.promise(state,'方嫔','沈美人')";
  assert.equal(f.run(pledge+'.action'),'拉拢');
  f.run(`state.turn++;
    PalaceBonds.record(state,'方嫔','沈美人','声援','case/c/0',{open:true,seen:'公报'});
    PalaceBonds.record(state,'方嫔','沈美人','互惠','case/c/1',{open:true,seen:'公报'});`);
  assert.equal(f.run(pledge),undefined);
  assert.equal(f.run("PalaceBonds.pair(state,'方嫔','沈美人').events.filter(e=>e.talk).length"),1);
  assert.equal(f.run("PalaceBonds.pair(state,'方嫔','沈美人').ally"),false);
});

test('主叙事与复核等待时，原键换人、改位、迁宫或退场不得授权扣款；无关人物变化不影响实收',async()=>{
  for(const part of ['story','review']){
    for(const change of ['state.npcs.方嫔={...state.npcs.方嫔}','state.npcs.方嫔.rank="贵人"',
      'state.npcs.方嫔.residence="永宁宫正殿"','sceneCtx.departed=["方嫔"]','state.protagonist.rank="皇后"',
      'sceneCtx.meta={where:"宫门"}','state.time.xun="下旬"','state.npcs.沈美人.rank="嫔"']){
      const f=fixture();f.scene.lines=pair();
      f.run(`let settled=0,refresh=0;Game.chatBusy=()=>{};Game.renderSceneOpts=()=>{refresh++};
        Game._sceneResolve=()=>{settled++};Game.handleCallErr=e=>{globalThis.unexpected=e};
        callModel=async(m,o)=>{
          const review=o.expect==='dialogueReview';
          if(review===${part==='review'}){${change}}
          return JSON.stringify(review?{dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[],payments:[${JSON.stringify(pay)}]}
           :{narrative:'乙',scene:{who:'方嫔',state:'resolve'},statePatch:{}});
        }`);
      await f.run("Game.requestScene('结账','告退',500,true,false,true)");
      assert.equal(f.run('globalThis.unexpected?.message'),undefined,part+change);
      const active=change.includes('沈美人');
      assert.equal(f.run('settled'),Number(active),part+change);
      assert.equal(f.run('refresh'),Number(!active),part+change);
      assert.deepEqual(money(f.s),active?[17.25,11.75,2]:[20,9,2],part+change);
    }
  }
});

test('普通拜访真实提示词携带中文、直答、当前时地与双方位份；无效果的整句复写走原纠偏',()=>{
  const f=fixture();
  const question='方嫔这半幅蝶戏图，是打算自个儿留着赏，还是送人的？';
  const text='这半幅蝶戏图，是打算自个儿留着赏，还是送人的？';
  const speech={who:'方嫔',to:'player',type:'say',text};
  const parts=[{who:'方嫔',to:'player',type:'act',text:'将画卷放在案上。'},speech];
  const issue=(rows=parts,extra={},q=question)=>f.run('scenePaceIssue(sceneCtx,'+JSON.stringify({scene:{who:'方嫔',parts:rows},dialogueCheck:'none',statePatch:{},...extra})+','+JSON.stringify(rows)+','+JSON.stringify(q)+')');
  assert.match(issue(),/复写/);
  assert.match(issue([{...speech,text:question}]),/复写/);
  assert.equal(issue([{...speech,text:'原想留着，如今你喜欢，就送你吧。'}]),'');
  assert.equal(issue([{...speech,type:'quote'}]),'');
  assert.equal(issue([{...speech,who:'沈美人'}]),'');
  assert.equal(issue(parts,{dialogueCheck:'action'}),'');
  assert.equal(issue(parts,{statePatch:{log:'已办'}}),'');
  assert.equal(issue(parts,{},question.slice(0,-1)),'');
  assert.equal(issue([{...speech,text:'送人么？'}],{},'方嫔送人么？'),'');
  f.run("sceneCtx.ordinaryVisit=true;sceneCtx.brief={kind:'social'}");
  const prompt=f.run('buildSceneSystem("方嫔",false,'+JSON.stringify(question)+')');
  assert.match(prompt,/面向玩家的台词、动作、旁白及选项使用简体中文/);
  assert.match(prompt,/不把玩家的问题重复一遍当作答复/);
  assert.match(prompt,/"time":/);
  assert.match(prompt,/"callMe":/);
  assert.match(prompt,/"protagonistRank":/);
});

test('公开试玩回归：旧医嘱撤销不能更新请安原单，旧单按实录之后独立核对',async()=>{
  const f=fixture('抱琴');
  f.s.pending=[{t:'向主位请安',touch:1,work:{due:3,note:'已经入殿回话',next:'缺物回正殿'}},
    {t:'孕中调养：红参炖鸡汤',touch:1,createdTurn:1,note:'每日一盅',next:'吩咐宫女备汤'}];
  f.run('sceneCtx.taskRefKeys=state.pending.map(pendingKey)');
  const first=f.run('dialogueTaskEntries(state,sceneCtx).find(x=>x.row===state.pending[0]).ref');
  const second=f.run('dialogueTaskEntries(state,sceneCtx).find(x=>x.row===state.pending[1]).ref');
  const bad={op:'update',id:first,stage:'working',line:'L2',actor:'player',scope:'ordinary',next:'向正殿说明撤汤'};
  const good={op:'done',id:second,stage:'withdrawn',line:'L1',effective:true,npc:'抱琴'};
  await f.audit([player('红参鸡汤不必再炖，将这份医嘱撤下来。','抱琴'),say('奴婢明白，不再备汤。','抱琴')],
    {taskUpdates:[bad,good]},{more:[{taskClosures:[{id:first,stage:'unchanged'},{id:second,stage:'withdrawn',line:'L1'}]}]});
  assert.deepEqual(list(f.s.pending.map(r=>r.t)),['向主位请安']);
  assert.equal(f.s.pending[0].work.note,'已经入殿回话');
  assert.equal(f.s.dialogueTaskClosed.at(-1).stage,'withdrawn');
});
test('正常传唤宫女可撤销无承办编号的旧琐事，不依赖预先选中待办或首轮提案',async()=>{
  const f=fixture('抱琴');
  f.s.npcs.抱琴.servant={role:'maid',job:'贴身',status:'在册'};
  const unrelated={t:'向主位宋良妃请安，认一认宫里的人',touch:5,staleMiss:0,work:{note:'已入正殿回话，宋良妃许缺物可来正殿说',next:'侧殿缺炭火汤药时打发人去正殿',due:6}};
  const soup={t:'孕中调养：红参炖鸡汤',touch:11,staleMiss:1,createdTurn:9,staleCheckedTurn:15,note:'秦院判医嘱：每日午后红参炖鸡汤一盅，忌辛辣骑射，炭火勿烈，卧房当风处贴封',next:'命抱琴每日午后备汤，并请方姑姑照看炭火与卧房封窗'};
  const fixed={id:'hospital-pregnancy-care',t:'孕中保养：太医请脉、忌骑射出宫',touch:5,createdTurn:5,staleMiss:0};
  const privateRow={t:'旁人的私事',note:'私话',knownTo:['方嫔']};
  f.s.pending=[unrelated,soup,fixed,privateRow];
  f.s.turn=16;
  assert.equal(f.run('dialogueTaskEntries(state,sceneCtx).some(x=>x.row===state.pending[1])'),false);
  const lines=[player('秦院判先前吩咐的每日午后红参炖鸡汤，往后不必再备了。这件差事就此撤下；其他待办仍照旧。','抱琴'),say('奴婢记下了。那日日午后的红参汤，往后就不备了。其他的还是照旧。','抱琴')];
  await f.audit(lines,{taskUpdates:[]},{more:[{taskClosures:[{id:'T2',stage:'withdrawn',line:'L1',answerLine:'L2'}]}]});
  assert.equal(f.run('requests[0].tasks.find(x=>x.id==="T2").note'),soup.note);
  assert.deepEqual(list(f.run('requests[0].tasks.find(x=>x.id==="T2").legacyListeners')),['抱琴']);
  assert.equal(f.run('requests[0].tasks.some(x=>x.topic==="旁人的私事")'),false);
  assert.deepEqual(list(f.s.pending),[unrelated,fixed,privateRow]);
  f.run('reload()');
  const before=list(f.s.pending);
  await f.audit(lines,{taskUpdates:[]},{end:true,more:[{taskClosures:[{id:'T2',stage:'withdrawn',line:'L1',answerLine:'L2'}]}]});
  assert.deepEqual(list(f.s.pending),before);
});
test('旧琐事撤销必须由实际受命的本宫宫人随后确认；无确认或第三人回话不得销单',async()=>{
  for(const answerLine of ['L1','L3',undefined]){
    const f=fixture('抱琴');
    f.s.npcs.抱琴.servant={role:'maid',job:'贴身',status:'在册'};
    f.s.pending=[{t:'添置屏风',note:'与宫人预备',next:'另日添置'}];
    const lines=[player('今日的屏风不必添置了。','抱琴'),say('奴婢听明白了。','抱琴'),say('此事我也知道。','方嫔')];
    await f.audit(lines,{taskUpdates:[{op:'done',id:'T1',stage:'withdrawn',line:'L1',npc:'抱琴',effective:true}]},
      {more:[{taskClosures:[{id:'T1',stage:'withdrawn',line:'L1',answerLine}]}]});
    assert.equal(f.s.pending.length,1);
  }
});
test('公开试玩回归：拒绝参入不等于调停；记录本人决定供以后相见，不变更关系或另立答复单',async()=>{
  const f=fixture();
  f.run("location.hostname='dev.hongqiangyin-preview.pages.dev'");
  const falseCounsel={kind:'counsel',action:'劝和',rival:'沈美人',stage:'done',effective:true,basis:'L2',line:'L3'};
  const boundary={kind:'stance',action:'decline',stage:'refused',effective:true,offerLine:'L1',basis:'L2',line:'L3'};
  await f.audit([say('你到底站在哪一边？'),player('我刚生产，只想照料孩子，无意选边。此事到此为止，不要再问。'),say('既如此，我便不再多言。')],
    {dialogueFacts:[falseCounsel,boundary]},
    {more:[{counselActions:[{ref:'C1',kind:'counsel',action:'劝和',stage:'done',basis:'L2',line:'L3',valid:false},
      {...boundary,ref:'C2',valid:true}]}]});
  assert.equal(f.s.npcLife.counsels,undefined);
  assert.equal(f.s.pending.length,0);
  assert.equal(f.s.dialogueReceipts.filter(r=>r.kind==='stance').length,1);
  f.run('reload();state.turn++');
  assert.match(f.run("npcDisclosureBrief('方嫔')"),/无意选边/);
});
test('公开试玩回归：常见蜜饯、梅子、素纱有实际物品，收下不丢件或重复给付',async()=>{
  const f=fixture();
  await f.audit([say('这盒蜜饯和这份素纱是送给你的。'),player('我收下了，多谢。')],
    {itemTransfers:['蜜饯','素纱'].map((item,i)=>({...incoming,item,part:i+1}))});
  assert.deepEqual(list(f.s.inventory.map(x=>[x.name,x.count])),[['蜜饯',1],['素纱',1]]);
  await f.audit([],{itemTransfers:['蜜饯','素纱'].map((item,i)=>({...incoming,item,part:i+1}))},{end:true});
  assert.equal(f.s.inventory.length,2);
  f.run('reload();state.turn++');
  await f.audit([say('这些腌梅子也请收下。'),player('谢了，我收下了。')],{itemTransfers:[{...incoming,item:'腌梅子'}]});
  assert.equal(f.s.inventory.find(x=>x.name==='腌梅子').count,1);
});

test('份例案开口、收场与锦囊使用同一册已核材料，候验存根不传姓名，口供不读私账',()=>{
  const f=fixture('皇帝');
  f.run(`state.schemes=[{id:'案',who:'王贵妃',fireAt:0,clueAt:0,supply:{ledger:true,witness:true,orderDue:0}}];
    sceneCtx.supplyHearing={host:'皇帝',id:'案',action:'peace',goal:'旧目标',proof:'未核存根王贵妃',standard:'伪判词'};
    sceneCtx.brief={kind:'supply',question:'旧目标',note:'未核存根王贵妃'};
    sceneCtx.lines=[{who:'npc',name:'皇帝',text:'你要她如何撤告？'}];sceneCtx.round=1;sceneCtx.logged=true;
    Game.requestScene=(msg,...args)=>requests.push({msg,args});
    Game.sceneRound('请先核对两册押记。');
    Game.sceneEnd()`);
  const [turn,end]=list(f.run('requests'));
  assert.doesNotMatch(turn.msg+end.msg,/未核存根|王贵妃|旧目标|伪判词/);
  const record=list(f.run('strategyScene(state,sceneCtx)'));
  assert.ok(turn.msg.includes(JSON.stringify(record)));
  assert.equal(turn.msg.split('请先核对两册押记。').length,2);
  const data=JSON.parse(end.msg);
  assert.deepEqual(data.当前局面,record);
  assert.equal(record.主持人,'皇帝');
  assert.deepEqual(data.必需证据,['ledger','witness']);
  assert.deepEqual(data.整场对证.map(x=>x.line||''),['','L1']);
});

test('份例原卷不进普通摘要，御前主持只取得本案已核证据，冒名回包纠正后才入场',async()=>{
  const f=fixture('皇帝');
  f.run(`state.schemes=[{id:'卷一',who:'王贵妃',insider:'案中内应',note:'案底绝密',fireAt:0,clueAt:0,supply:{ledger:true}}];
    state.plots=[{id:'图一',schemeId:'卷一',stage:'进行中',title:'案中内应',note:'案底绝密'}];
    sceneCtx.supplyHearing={id:'卷一',host:'皇帝',action:'clear'};
    sceneCtx.logged=true;sceneCtx.round=1;
    sceneCtx.meta={where:'养心殿'};sceneCtx.ledger=[];
    state.npcs.皇帝.memories=['此人私下的旧事'];
    Game.chatBusy=Game.renderSceneOpts=Game.scrollChatEnd=()=>{};
    Game.handleCallErr=e=>{throw e};
    callModel=async(msg,opts)=>{
      requests.push(opts.messages);
      const who=requests.length===1?'王贵妃':'皇帝';
      return JSON.stringify({narrative:'',scene:{who,state:'ongoing',
        parts:[{type:'say',who,text:who==='皇帝'?'副册我见到了，押记差在何处？':'我来经手审理。'}]},
        statePatch:{palaceOffice:{name:'冒领'}}});
    }`);
  assert.doesNotMatch(f.run("JSON.stringify(compactState(state,'问话'))"),/案中内应|案底绝密/);
  await f.run("Game.sceneRound('请先对验两册。')");
  assert.equal(f.run('requests.length'),2);
  const [system,input]=list(f.run('requests[0]'));
  assert.doesNotMatch(system.content+input.content,/案中内应|案底绝密|王贵妃|此人私下的旧事/);
  assert.match(system.content,/不能代告发方撤告/);
  assert.equal(JSON.parse(input.content).当前局面.主持人,'皇帝');
  assert.deepEqual(list(f.run("sceneCtx.lines.map(l=>l.text)")),['请先对验两册。','副册我见到了，押记差在何处？']);
  assert.equal(f.s.palaceOffice,undefined);
});

test('人设、心愿、旧档见闻和新近传闻都不能证明双方见过；来源和实际知情范围随听者走',()=>{
  const f=fixture();
  f.run(`state.npcMeets={方嫔:0};
    const npc=state.npcs.方嫔,now=xunSerial(state.time);
    npc.profile={traits:['谨慎'],recent:['曾在江南赏梅',{text:'旁人曾托沈美人办的事',knownTo:['沈美人']},
      {text:'尚未发生的冬猎',turn:state.turn+1},{text:'只听说过的旧案',src:'传闻'}]};
    npc.hidden={当前目标:'想学画一枝梅'};
    npc.activityByXun={[now]:[{source:'传闻',text:'府里新添了一匹白马。'},{source:'亲见',text:'已对你说过的话。'}],
      [now+1]:[{source:'亲见',text:'未来的亲见。'}]};
    const packet={hasEvent:true,scene:{state:'ongoing',who:'方嫔',parts:[{who:'方嫔',type:'say',text:'上回你我同游江南。'}],
      openingClaim:{kind:'priorMeeting',who:'方嫔',quote:'上回你我同游江南。'}}};
    const snapshot=JSON.stringify(state)`);
  assert.match(f.run("Game.visitOpeningClaimIssue(packet,'方嫔',{})"),/初见/);
  const system=f.run("buildSceneSystem('方嫔',false,'可曾来过？')");
  const compact=f.run("JSON.stringify(compactState(state,'方嫔',null,'方嫔',[]))");
  assert.doesNotMatch(system+compact,/旁人曾托沈美人办的事|尚未发生的冬猎|只听说过的旧案|未来的亲见/);
  assert.match(system,/曾在江南赏梅/);
  assert.match(system,/人设.*共同经历/);
  assert.match(system,/已对你说过的话/);
  assert.doesNotMatch(system,/府里新添了一匹白马/);
  assert.equal(f.run("sceneReplyArchive(state,'方嫔').find(x=>x.text.includes('白马')).source"),'传闻');
  assert.equal(f.run("playerKnowsNpcFact('方嫔','未来的亲见。')"),false);
  assert.equal(f.run("playerKnowsNpcFact('方嫔','府里新添了一匹白马。')"),false);
  assert.doesNotMatch(f.run("npcDisclosureBrief('方嫔')"),/未来的亲见/);
  assert.equal(f.run('JSON.stringify(state)===snapshot'),true);
  assert.equal(f.run("state.npcMeets.方嫔=1;Game.visitOpeningClaimIssue(packet,'方嫔',{})"),'');
});

test('本人近况实际披露后不再当备用开场反复投喂。保留当时完整引句和内容，摘要不能顶替引句',()=>{
  const f=fixture();
  f.run(`const n=state.npcs.方嫔,fact='昨天验过三箱绢花',quote='你问得正巧，昨天验过三箱绢花。';
    n.lifeArc={observed:fact,observedTurn:state.turn,meeting:'准备另查绢花的交付人',due:state.turn+1,rev:8};
    sceneCtx.ordinaryVisit=true;sceneCtx.lifeCandidate=npcLifeMeeting('方嫔');
    sceneCtx.lines=[{who:'npc',name:'方嫔',text:quote}];
    const claim={who:'方嫔',speaker:'方嫔',text:fact,quote,stage:'done',scope:'ordinary',firsthand:true};
    Game.recordSceneActivity({npcActivity:claim},0,sceneCtx.lifeCandidate)`);
  assert.equal(f.run('n.lastActivityTell.quote===quote&&n.lastLifeDisclosure.quote===quote'),true);
  assert.equal(f.run('n.lastActivityTell.text===fact'),true);
  assert.equal(f.run('npcLifeMeeting("方嫔")'),null);
  const system=f.run("buildSceneSystem('方嫔',false,'你今儿还去吗？')");
  assert.doesNotMatch(system,/【相遇·方嫔的近况】|准备另查绢花的交付人/);
  assert.match(system,/昨天验过三箱绢花/);
  assert.match(f.run("Game.visitOpeningClaimIssue({hasEvent:true,scene:{state:'ongoing',who:'方嫔',parts:[{type:'say',who:'方嫔',text:quote}]}},'方嫔',{})"),/旧话/);
  assert.equal(f.run("Game.visitOpeningClaimIssue({hasEvent:true,scene:{state:'ongoing',who:'方嫔',parts:[{type:'say',who:'方嫔',text:quote+'今日又来了一箱。'}]}},'方嫔',{})"),'');
});

test('近况慢回包等待中换了人物进展，旧稿不出声、不核收、不占后来的回合',async()=>{
  for(const edit of ['npc.lifeArc.rev++','npc.lifeArc.observed="改过的进展"','npc.lifeArc.due=state.turn']){
    const f=fixture();
    f.run(`const npc=state.npcs.方嫔;
      npc.lifeArc={rev:2,observed:'她刚抄完这份画样。',observedTurn:state.turn,meeting:'复核清单。',due:state.turn+1};
      sceneCtx.lifeCandidate=npcLifeMeeting('方嫔');sceneCtx.round=1;sceneCtx.ordinaryVisit=true;
      Game.chatBusy=Game.renderSceneOpts=Game.scrollChatEnd=()=>{};Game.handleCallErr=e=>{throw e};
      let release;
      callModel=msg=>{requests.push(msg);return new Promise(resolve=>release=resolve)};
      Game.sceneRound('画样的事如何了？');`);
    f.run(edit+`;release(JSON.stringify({narrative:'',dialogueCheck:'none',scene:{who:'方嫔',state:'ongoing',parts:[
      {who:'方嫔',type:'say',text:'画样抄好了。'}]}}))`);
    await new Promise(done=>setImmediate(done));
    assert.equal(f.run('sceneCtx.lines.length'),1,edit);
    assert.equal(f.run('requests.length'),1);
    assert.equal(f.run('phase'),'EVENT_CHOICE');
    assert.equal(f.run('lastRequest'),null);
    assert.match(f.run('notices.at(-1)'),/未结算/);
  }
});

test('当前进展不借未来记录。亲历已在当事人近况时，接话请求只带一次，空闲心愿仅作背景',()=>{
  const f=fixture();
  f.run(`const n=state.npcs.方嫔,fact='昨日归还了藏书阁的画卷。',now=xunSerial(state.time);
    n.profile={recent:[{text:'未经核实的旧消息。',source:'传闻'},{text:'已否认的旧消息。',proof:false}]};
    n.lifeArc={rev:2,observed:'未来才发生的消息。',observedTurn:state.turn+1};
    n.activityByXun={[now]:[{source:'亲见',text:fact}]};
    sceneCtx.round=1;sceneCtx.logged=true;sceneCtx.ordinaryVisit=false;
    Game.requestScene=msg=>requests.push(msg);
    Game.sceneRound('今天有空喝茶吗？')`);
  const compact=f.run("JSON.stringify(compactState(state,'方嫔',null,'方嫔',[]))");
  const scene=f.run("buildSceneSystem('方嫔',false,'今天有空喝茶吗？')")+f.run("requests[0]");
  assert.doesNotMatch(scene+compact,/未来才发生|未经核实的旧消息|已否认的旧消息/);
  assert.equal(scene.split(f.run('fact')).length,2);
  f.run("n.lifeArc.observed=fact;n.lifeArc.observedTurn=state.turn");
  assert.equal((f.run("buildSceneSystem('方嫔',false,'今天有空喝茶吗？')")+f.run('requests[0]')).split(f.run('fact')).length,2);
  f.run("delete n.lifeArc;n.arc='想为自己修一方小池塘。'");
  const intent=f.run("buildSceneSystem('方嫔')");
  assert.match(intent,/想为自己修一方小池塘/);
  assert.match(intent,/心愿|打算|意向/);
});

test('当轮没有备用谈资，知情栏已改正的旧版本也不能采纳。旁人无关条目不影响接话',async()=>{
  for(const target of ['方嫔','沈美人']){
    const f=fixture();
    f.run(`const now=xunSerial(state.time);
      for(const id of ['方嫔','沈美人'])state.npcs[id].activityByXun={[now]:[{source:'亲见',text:id+'曾经递过一张柬帖。'}]};
      sceneCtx.ordinaryVisit=true;sceneCtx.round=1;
      Game.chatBusy=Game.renderSceneOpts=Game.scrollChatEnd=()=>{};Game.handleCallErr=e=>{throw e};
      let release;callModel=msg=>new Promise(resolve=>release=resolve);
      Game.sceneRound('那封柬帖是何人所写？')`);
    f.run("state.npcs."+target+".activityByXun[now][0].text='柬帖尚未递出。';"+
      "release(JSON.stringify({narrative:'',dialogueCheck:'none',scene:{who:'方嫔',state:'ongoing',parts:[{who:'方嫔',type:'say',text:'柬帖是我亲笔写的。'}]}}))");
    await new Promise(done=>setImmediate(done));
    assert.equal(f.run("sceneCtx.lines.some(x=>x.text==='柬帖是我亲笔写的。')"),target!=='方嫔');
    assert.equal(f.run('phase'),'EVENT_CHOICE');
  }
});

test('主持人须亲口回应。只给旁白、转引证人或夹带听者的段落不充作答话，连错两次不签收',async()=>{
  for(const invalid of [
    {narrative:'有人在纸上按了手印。'},
    {scene:{who:'皇帝',parts:[{type:'quote',who:'经手人',text:'我当时不在。'}]}},
    {scene:{who:'皇帝',parts:[{type:'say',who:'皇帝',listeners:['王贵妃'],text:'旁人也在听。'}]}},
    {scene:{who:'皇帝',parts:[{type:'say',who:'皇帝',text:'请当面对验两册。'}]}},
    {scene:{who:'皇帝',line:'这一笔请你过目。',to:'王贵妃'}},
    {scene:{who:'皇帝',where:'御花园',line:'移到此处细说。'}},
    {scene:{who:'皇帝',parts:[{role:'dialogue',who:'皇帝',listeners:['王贵妃'],content:'她也听见了。'}]}},
    {scene:{who:'皇帝',parts:JSON.stringify([{t:'say',who:'皇帝',speakers:['王贵妃'],line:'旁人替你陈说。'}])}}
  ]){
    const f=fixture('皇帝');
    f.run(`state.schemes=[{id:'卷',who:'王贵妃',fireAt:0,clueAt:0,supply:{ledger:true}}];
      sceneCtx.supplyHearing={id:'卷',host:'皇帝',action:'clear'};
      sceneCtx.logged=true;sceneCtx.round=0;sceneCtx.meta={where:'养心殿'};sceneCtx.ledger=[];
      Game.chatBusy=Game.renderSceneOpts=Game.scrollChatEnd=()=>{};
      Game.handleCallErr=e=>{throw e};
      let paid=0,reply=`+JSON.stringify(invalid)+`;
      storyInk=()=>({sent:0});settleTrialInk=()=>paid++;
      callModel=async(msg,opts)=>{requests.push(opts.messages);return JSON.stringify({narrative:'',...reply})};`);
    await f.run("Game.sceneRound('请当面对验两册。')");
    assert.equal(f.run('requests.length'),2,JSON.stringify(invalid));
    assert.equal(f.run('paid'),0);
    assert.deepEqual(list(f.run("sceneCtx.lines.map(x=>x.who)")),['me']);
    assert.equal(f.run('phase'),'EVENT_CHOICE');
    f.run(`reply={scene:{who:'皇帝',listeners:['皇帝'],ledger:['不实的口供'],
      parts:[{type:'quote',who:'经手人',text:'这册子由我保管。'},
        {type:'say',who:'皇帝',text:'具体说说两处押记。'}]}}`);
    await f.run("Game.sceneRound('我先说领用簿上的押记。')");
    assert.equal(f.run('requests.length'),3);
    assert.equal(f.run('paid'),1);
    assert.equal(f.run('sceneCtx.lines.at(-1).text'),'具体说说两处押记。');
    assert.equal(f.run('sceneCtx.ledger.length'),0);
    assert.equal(f.run('supplyHearingView(state,sceneCtx).主持人'),'皇帝');
  }
});

test('旧档生平和当旬近况的存疑、未核实与限定听者在三类提示里一致，已知真事仍可追问',()=>{
  const f=fixture();
  f.run(`const n=state.npcs.方嫔,now=xunSerial(state.time);
    n.profile={biography:[
      {text:'亲口告知她家中养了一对燕子。',src:'亲见',turn:state.turn},
      {text:'听说她家有人在太医院当差。',source:'听说'},
      {text:'他人的旧记错写成她去看灯。',verified:false},
      {text:'明年才有的新差。',turn:state.turn+1}]};
    n.activityByXun={[now]:[
      {source:'亲见',text:'已经核实的亲见。'},
      {source:'亲见',text:'未核实的行程。',verified:false},
      {source:'亲见',text:'已存疑的行程。',doubt:true},
      {source:'亲见',text:'只向旁人透露的事。',knownTo:['沈美人']}]};`);
  const prompt=f.run("buildSceneSystem('方嫔')"),brief=f.run("npcDisclosureBrief('方嫔')");
  const snapshot=f.run("JSON.stringify(compactState(state,'方嫔',null,'方嫔',[]))");
  for(const request of [prompt,snapshot]){
    assert.match(request,/亲口告知她家中养了一对燕子/);
    assert.doesNotMatch(request,/在太医院当差|错写成她去看灯|明年才有的新差/);
  }
  for(const packet of [prompt,snapshot,brief]){
    assert.match(packet,/已经核实的亲见/);
    assert.doesNotMatch(packet,/未核实的行程|已存疑的行程|只向旁人透露的事/);
  }
  assert.equal(f.run("playerKnowsNpcFact('方嫔','未核实的行程。')"),false);
  assert.equal(f.run("playerKnowsNpcFact('方嫔','已经核实的亲见。')"),true);
});

test('开场与本轮近况复核都不接明确存疑或标为未核实的自述，后续本人确认仍可入档',()=>{
  const f=fixture();
  f.run(`const text='昨儿亲手补了两床被面。',who='方嫔',n=state.npcs[who];
    sceneCtx.lines=[{who:'npc',name:who,text}];
    const claim={who,speaker:who,text,quote:text,stage:'done',scope:'ordinary',firsthand:true};
    const news={kind:'activity',npc:who,target:who,line:'L1',value:text,quote:text,stage:'done',
      scope:'ordinary',firsthand:true,disclosed:true,effective:true};
    const record=flags=>Game.recordSceneActivity({npcActivity:{...claim,...flags}});
    const witness=flags=>Game.witnessedNews(sceneCtx,[{type:'say',who,text}],{...news,...flags});`);
  for(const extra of ['{verified:false}','{unverified:true}','{doubt:true}','{proof:false}']){
    f.run('record('+extra+')');
    assert.equal(f.run('!!n.lastActivityTell'),false,extra);
    assert.equal(f.run('witness('+extra+')'),false,extra);
  }
  assert.ok(f.run('witness({})'));
  assert.equal(f.run('n.lastActivityTell.quote'),f.run('text'));
  assert.equal(f.run('witness({})'),false);
});
