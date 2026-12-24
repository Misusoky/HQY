import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture({realContext=false}={}){
  const els=new Map(),get=id=>{
    if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',scrollTop:0,scrollHeight:0,focus(){},
      classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return els.get(id);
  };
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{emperor:{name:'周景明'}},emperor:{},
      protagonist:{name:'闻人令仪',rank:'妃',attributes:{},skills:{}},
      npcs:{闻采女:{name:'闻采女',realName:'闻人若宁',rank:'采女',known:true,favor:32,fear:16,profile:{traits:['风趣']}},
        沈美人:{name:'沈美人',rank:'美人',known:true},皇帝:{name:'皇帝',rank:'天子'}},
      familyHouse:{sister:'闻采女'},relationships:{皇帝:{type:'宠爱',value:52}},
      inventory:[],npcLife:{turn:4,news:[]},factions:[]};
    sceneCtx={who:'皇帝',round:0,lines:[],lastOptions:[],cast:['皇帝'],standalone:true};
    phase='EVENT_CHOICE';
    const reqs=[],messages=[];
    Game.chatBusy=()=>{};Game.sceneMeta=()=>{};Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;Game.renderSceneOpts=()=>{};Game.quoteBubble=()=>{};
    ${realContext?'':"Game.sceneContextBlock=()=>'';"}
    Game.bubble=(who,_,text)=>{if(who==='sys')messages.push(text)};
    UI.markHtml=t=>t; UI.updateStatusbar=()=>{};syncActionState=()=>{};logXunAction=()=>{};
    settleAtXun=f=>f();Game.handleCallErr=e=>{globalThis.modelError=e.stack};
    callModel=(msg,opts)=>{reqs.push({msg,opts});return Promise.resolve(JSON.stringify(globalThis.reply));};
    const request='求陛下多去看看我的族妹。';
    const oath='朕答应你，三月下旬去看看她。';
    const offer={id:'闻采女',round:1};
    const payload=(quote=oath,target=offer.id)=>({quote,target});
    const say=(text=oath,who='皇帝',type='say')=>({type,who,text});
    const collect=()=>{
      const row=state.pending.find(x=>x.dialogueGift?.stage==='arrived');
      return dialogueGiftAnswer(state,row,true);
    };
    const next=()=>{state.turn++;state.time.xun='下旬';npcLifePrepare()};
  `);
  return {run,async turn(text,reply){
    ctx.player=text;ctx.reply={narrative:'',...reply};
    run('Game.sceneRound(player)');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ctx.modelError,undefined);
  }};
}
test('自由对话承诺写入游戏排期：跨旬才结算，消息进入合并弹窗且只发一次',async()=>{
  const {run,turn}=fixture();
  const quote='朕答应你，三月下旬去看看她。';
  await turn('求陛下多去看看我的族妹。',{scene:{who:'皇帝',state:'ongoing',parts:[{type:'say',who:'皇帝',text:quote}]},
    allyVisit:{target:'闻采女',quote}});
  assert.match(run('reqs[0].msg'),/引荐.*闻采女.*三月下旬/);
  assert.match(run('messages.at(-1)'),/引荐已记下.*三月下旬见闻采女/);
  assert.equal(run('state.npcs.闻采女.favor'),32);
  assert.equal(run('allyVisitPending()?.work.due'),5);
  assert.equal(run('state.npcLife.news.length'),0);
  assert.match(run("UI.sheetPendingDetail(pendingKey(allyVisitPending()))"),/三月下旬有回音.*等回音/s);
  run('state.pending=normalizePending(state.pending,state.turn);applyPendingPatch({remove:[{id:allyVisitPending().id}]});');
  assert.equal(run('allyVisitPending()?.allyVisit'),'闻采女');
  run('state=JSON.parse(JSON.stringify(state));next();npcLifePrepare();npcLifeAllyVisitTick();');
  assert.equal(run('allyVisitPending()'),undefined);
  assert.equal(run('state.npcs.闻采女.favor'),36);
  assert.equal(run('state.npcs.闻采女.fear'),18);
  assert.equal(run('state.relationships.皇帝.value'),52);
  assert.equal(run("npcLifeReadyNews().filter(r=>r.kind==='引荐/相见').length"),1);
  assert.match(run("UI.showPalaceNews(npcLifeReadyNews());$('#palaceNewsBody').innerHTML"),/皇帝依约见了闻采女.*宠爱 \+4.*忌惮 \+2/);
  assert.equal(run('acceptAllyVisit(state,offer,payload(),[say()])'),null);
});
test('推托、假引用、重复、日期冲突、旁人代答都不会排探望',()=>{
  const {run}=fixture();
  assert.equal(run("allyVisitTarget(state,'她上旬去看看我族妹了。')"),'');
  assert.equal(run("allyVisitTarget(state,'（想请陛下去看看族妹。）')"),'');
  assert.equal(run("allyVisitTarget(state,'请陛下不要去看看我的族妹。')"),'');
  assert.equal(run("allyVisitTarget(state,'请陛下去见一见沈美人。')"),'');
  assert.equal(run("allyVisitOffer(state,{who:'沈美人',round:1},request)"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload('朕知道了。'),[say('朕知道了。')])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload(),[say('若是得空，'+oath)])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload(),[say(oath,'皇帝','quote')])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload(),[say(oath,'沈美人')])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload('朕四月上旬去看看她。'),[say('朕四月上旬去看看她。')])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload(undefined,'沈美人'),[say()])"),null);
  assert.equal(run("acceptAllyVisit(state,offer,payload(),[say()]).due"),5);
  assert.equal(run("acceptAllyVisit(state,offer,payload(),[say()])"),null);
});
test('皇帝失约会交代：无到访、无帝宠、无晋位资格',()=>{
  const {run}=fixture();
  run("acceptAllyVisit(state,offer,payload(),[say()]);state.emperor.absence={reason:'巡幸'};next();npcLifeRankReview();");
  assert.equal(run('state.npcs.闻采女.favor'),32);
  assert.equal(run('state.npcs.闻采女.fear'),16);
  assert.equal(run('state.npcs.闻采女.lifeArc?.allyVisitTurn'),undefined);
  assert.match(run("UI.showPalaceNews(npcLifeReadyNews());$('#palaceNewsBody').innerHTML"),/私下递话.*未能成行.*未结算宠爱/);
});
test('清淡相见不加宠；同派盟友可推荐；达到玩家晋位门槛才在季末晋位',()=>{
  const {run}=fixture();
  assert.equal(run("state.factions=[{player:true,leader:'闻人令仪',members:['沈美人']}];allyVisitTarget(state,'求陛下召见沈美人。')"),'沈美人');
  run("state.npcs.闻采女.profile.traits=['淡泊'];acceptAllyVisit(state,offer,payload(),[say()]);next();npcLifeRankReview();");
  assert.equal(run('state.npcs.闻采女.favor'),32);
  assert.equal(run("state.npcs.闻采女.rank"),'采女');
  assert.match(run("npcLifeReadyNews().find(r=>r.kind==='引荐/相见').text"),/宠爱 未变/);
  const second=fixture();
  second.run("state.npcs.闻采女.fear=22;acceptAllyVisit(state,offer,payload(),[say()]);next();npcLifeRankReview();");
  assert.equal(second.run("rankTitleOf(state.npcs.闻采女.rank)"),'答应');
  assert.equal(second.run("npcLifeReadyNews().filter(r=>r.kind==='位份').length"),1);
});
test('同一轮有明确日期和无条件应允时，模型漏字段也不丢约；同一轮的推托仍不安排',async()=>{
  const {run,turn}=fixture();
  const reply=text=>({scene:{who:'皇帝',state:'ongoing',parts:[{type:'say',who:'皇帝',text}]}});
  await turn('求陛下多去看看我的族妹。',reply('若得空，朕三月下旬去看看她。'));
  assert.equal(run('allyVisitPending()'),undefined);
  await turn('求陛下多去看看我的族妹。',reply('朕三月下旬去看看她。'));
  assert.equal(run('allyVisitPending()?.work.due'),5);
});
test('一诺一单：NPC答应送布先排回音，到期收下只入一件；玩家许诺留待自行交物',()=>{
  const {run}=fixture();
  run(`
    sceneCtx.who='沈美人';
    const give={direction:'give',npc:'沈美人',item:'《春山图》',quote:'这幅《春山图》，本宫改日送给你。'};
    const receive={direction:'receive',npc:'沈美人',item:'好布',quote:'我明日遣人给您送一匹好布。'};
    sceneCtx.lines=[{who:'me',text:give.quote},{who:'npc',name:'沈美人',text:receive.quote}];
    const giftRows=dialogueGiftPromises(state,sceneCtx,[give,receive,receive]);
  `);
  assert.equal(run('giftRows.length'),2);
  assert.equal(run('state.inventory.length'),0);
  assert.match(run("UI.sheetPendingDetail(pendingKey(giftRows[1]))"),/三月下旬有回音.*届时在「本旬新鲜事」/s);
  assert.match(run("UI.sheetPendingDetail(pendingKey(giftRows[0]))"),/选物提交.*《春山图》/s);
  run('state.pending=normalizePending(state.pending,state.turn);next();dialogueGiftArrivalTick();');
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run('collect()'),'');
  assert.equal(run("state.inventory.filter(x=>x.name==='上等素绢').reduce((a,x)=>a+x.count,0)"),1);
  assert.equal(run('state.pending.length'),1);
  assert.match(run("UI.showPalaceNews(npcLifeReadyNews());$('#palaceNewsBody').innerHTML"),/约定回音.*沈美人依约.*上等素绢/);
  run(`
    state.energy=50;
    state.inventory.push({name:'《春山图》',count:1,crafted:true});
    const act={key:pendingKey(state.pending[0]),text:pendText(state.pending[0]),cost:10,
      delivery:{need:{name:'《春山图》'},it:state.inventory.at(-1)}};
    Game.applyPendingOutcome(act,{narrative:'沈美人没有收。',pendingOutcome:{status:'progress',success:false,accepted:false,note:'没有收。'}});
  `);
  assert.equal(run("state.inventory.at(-1).count===1&&state.energy===50&&state.pending.length===1"),true);
  run("Game.applyPendingOutcome(act,{narrative:'沈美人把春山图收好了。',pendingOutcome:{status:'done',accepted:true,success:true,note:'亲手收下。'}})");
  assert.equal(run("state.inventory.length===1&&state.energy===40&&state.pending.length===0"),true);
});
test('旁人代答、条件句和撤回的礼约不建待办；不从模型领取特殊道具',()=>{
  const {run}=fixture();
  run(`
    sceneCtx.who='沈美人';
    const incoming=(item,quote)=>({direction:'receive',npc:'沈美人',item,quote});
    const yes='我改日给您送一匹好布。', no='若是得空，我改日给您送一匹好布。';
    sceneCtx.lines=[{who:'npc',name:'皇帝',text:yes},{who:'npc',name:'沈美人',text:no}];
  `);
  assert.equal(run("dialogueGiftPromises(state,sceneCtx,[incoming('好布',yes)]).length"),0);
  run("sceneCtx.lines=[{who:'npc',name:'沈美人',text:yes},{who:'npc',name:'沈美人',text:'那匹布不送了。'}]");
  assert.equal(run("dialogueGiftPromises(state,sceneCtx,[incoming('好布',yes)]).length"),0);
  run("sceneCtx.lines=[{who:'npc',name:'沈美人',text:'我改日给您送出宫腰牌。'}]");
  assert.equal(run("dialogueGiftPromises(state,sceneCtx,[incoming('出宫腰牌',sceneCtx.lines[0].text)]).length"),0);
});
test('无引荐、无私账剧情的非盟友也按忌惮和宠爱季末晋位',()=>{
  const {run}=fixture();
  run("state.npcs.沈美人.fear=46;state.npcs.沈美人.favor=10;npcLifeRankReview();");
  assert.equal(run("rankTitleOf(state.npcs.沈美人.rank)"),'美人');
  run("state.time.xun='下旬';npcLifeRankReview();");
  assert.equal(run("rankTitleOf(state.npcs.沈美人.rank)"),'贵人');
  const second=fixture();
  second.run("state.npcs.沈美人.fear=0;state.npcs.沈美人.favor=60;state.time.xun='下旬';npcLifeRankReview();");
  assert.equal(second.run("rankTitleOf(state.npcs.沈美人.rank)"),'贵人');
});
test('命途立系从才人开始，仍看好感、派系，忌惮至少 50',()=>{
  const {run}=fixture();
  run(`
    const ml={id:'fan',stage:3,beats:{banner:4}};
    state.protagonist.attributes['忌惮']=50;
    state.factions=[{player:true,leader:'闻人令仪',attitude:'盟友',members:[]}];
    state.relationships.沈美人={type:'好感',value:45};
    const status=()=>mlStageCheck(state,ml);
    const rankReq=()=>status().reqs[1];
  `);
  assert.equal(run("rankReq().label"),'从五品及以上盟友');
  assert.equal(run("rankReq().have"),0);
  assert.equal(run("state.npcs.沈美人.rank='从五品 才人';status().done"),true);
  assert.equal(run("state.npcs.沈美人.rank='正五品 贵人';status().done"),true);
  assert.equal(run("state.relationships.沈美人.value=44;rankReq().ok"),false);
  assert.equal(run("state.relationships.沈美人.value=45;state.protagonist.attributes['忌惮']=49;status().done"),false);
  assert.equal(run("state.protagonist.attributes['忌惮']=50;state.factions=[];status().done"),false);
});

const taskScene=(text,updates,who='沈美人')=>({
  scene:{who,state:'ongoing',parts:[{type:'say',who,text}]},
  taskUpdates:updates
});
test('同一次模型回复决定待办：委婉、直说以及分几轮的承诺不靠玩家关键词',async()=>{
  const cases=[
    ['我这几天顾不上西园，烦你替我留意。','留在我案上，下旬我给你个准信。'],
    ['那扇门后谁在值夜？','等我问过守门的，下旬答你。'],
    ['你可愿意？','方才的事容我想一旬，下旬给你一句准话。']
  ];
  for(const [player,quote] of cases){
    const {run,turn}=fixture();
    run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];");
    await turn(player,taskScene(quote,[{op:'add',topic:'西园值夜',npc:'沈美人',actor:'npc',next:'等她回话',wait:1,source:'say',speaker:'沈美人',quote}]));
    assert.equal(run('reqs.length'),1);
    assert.match(run('reqs[0].msg'),/本轮待办.*taskUpdates/);
    assert.match(run('messages.at(-1)'),/待办已记下.*三月下旬有回音/);
    assert.equal(run('state.pending[0].dialogueTask.actor'), 'npc');
    assert.match(run("UI.sheetPendingDetail(pendingKey(state.pending[0]))"),/三月下旬有回音/);
  }
});
test('同一主题换负责人、跨场遇到结果原地结清，未经过“去办”',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];");
  const participant={npc:'沈美人',speaker:'沈美人',source:'say'};
  const a='若你替我在请安上说句话，我便认真考虑你的提议。';
  await turn('我想同你商量。',taskScene(a,[{...participant,op:'add',topic:'请安说情',actor:'player',next:'在请安时开口',quote:a}]));
  run('const oldId=state.pending[0].id;state.pending=normalizePending(state.pending,state.turn);');
  assert.match(run("UI.sheetPendingDetail(pendingKey(state.pending[0]))"),/我来办/);
  const b='你方才已经替我开口，下旬我给你答复。';
  await turn('我刚在众人面前说过了，你怎么看？',taskScene(b,[{...participant,op:'update',id:'T1',actor:'npc',next:'等她答复',wait:1,quote:b}]));
  assert.equal(run('state.pending.length'),1);
  assert.equal(run("state.pending[0].id===oldId&&state.pending[0].dialogueTask.actor==='npc'"),true);
  assert.match(run('reqs[1].msg'),/"id":"T1".*"topic":"请安说情"/);
  run("sceneCtx={who:'沈美人',round:0,lines:[],cast:['沈美人'],standalone:true};");
  const end='你相托请安的那件事，我已经回绝了。';
  await turn('（在御花园偶遇）你怎么在这里？',taskScene(end,[{...participant,op:'done',id:'T1',result:'failed',quote:end}]));
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('reqs.length'),3);
  assert.match(run('messages.at(-1)'),/待办未成.*请安说情/);
});
test('不把寒暄、传闻、假引文、自述或将来式当实据',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];");
  const make=quote=>({op:'add',topic:'荐人',npc:'沈美人',actor:'npc',next:'等她荐人',source:'say',speaker:'沈美人',quote});
  await turn('你考虑一下？',taskScene('这件事再说吧。',[make('这件事再说吧。')]));
  assert.equal(run('state.pending'),undefined);
  await turn('那之后呢？',taskScene('等我过了这关再找你。',[make('我已经办好了。')]));
  assert.equal(run('state.pending'),undefined);
  const q='我替你写一封荐书，下旬交给你。';
  await turn('劳烦你了。',taskScene(q,[make(q)]));
  const done=(quote,source='say')=>({op:'done',id:'T1',result:'success',source,speaker:'沈美人',quote});
  for(const line of ['听说荐书已经交到了。','荐书备好，明日便交给你。','荐书还没送到，我再问一问。']){
    await turn('可有回话？',taskScene(line,[done(line)]));
    assert.equal(run('state.pending.length'),1);
  }
  await turn('我已经拿到荐书了。',taskScene('你等我的准信。',[done('我已经拿到荐书了。','player')]));
  assert.equal(run('state.pending.length'),1);
});
test('非对话剧情真的发生结果，已有待办可就地结清；不从背景平添待办',()=>{
  const {run}=fixture();
  run(`
    state.pending=[{id:'dialogue-task-4-1',t:'荐书回话',work:{next:'等沈美人递信',due:5},dialogueTask:{actor:'npc',npc:'沈美人'}}];
    const p={narrative:'沈美人把你等的荐书交到你手里。',changes:[],taskUpdates:[
      {op:'done',id:'T1',result:'success',source:'narr',quote:'沈美人把你等的荐书交到你手里。'}]};
    Game.dialogueTaskResult(p,dialogueTaskEntries(state),'',null,{storyOnly:true});
  `);
  assert.equal(run('state.pending.length'),0);
  assert.match(run('p.changes.at(-1)'),/待办办结.*荐书回话/);
});
test('旁白不能替主控签收，约赠物跨场从原条办结，只发一份并过滤重复物品回写',()=>{
  const {run}=fixture();
  run(`
    sceneCtx.who='沈美人';
    const q='我改日给您送好布。';
    sceneCtx.lines=[{who:'npc',name:'沈美人',text:q}];
    dialogueGiftPromises(state,sceneCtx,[{direction:'receive',npc:'沈美人',item:'好布',quote:q}]);
    const line='沈美人差人把好布送到你手上了。';
    const p={narrative:line,changes:[],statePatch:{'inventory.add':[{name:'上等素绢',count:1}]},
      taskUpdates:[{op:'done',id:'T1',result:'success',source:'narr',quote:line}]};
    Game.dialogueTaskResult(p,dialogueTaskEntries(state),'',null,{storyOnly:true});next();
  `);
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.inventory.filter(x=>x.name==='上等素绢').length"),1);
  assert.equal(run("p.statePatch['inventory.add'].length"),0);
});

test('实机复现：先推辞素绢、改送碎绢；玩家接受后本轮立待办，换旬真的送到',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];");
  await turn('手边若有素绢，能下旬差人送来么？',taskScene('素绢没有。剩的碎绢倒有几块，娘娘若不嫌，下旬我理出来送去。'));
  assert.equal(run('state.pending?.length||0'),0);
  const repeat='娘娘言重了，几块碎绢罢了。下旬我理清爽，就送去。';
  await turn('（颔首）碎绢也好，劳你费心。',taskScene(repeat));
  assert.equal(run('reqs.length'),2);
  assert.equal(run("state.pending[0]?.dialogueGift?.item"),'碎绢');
  assert.equal(run('state.pending[0]?.work.due'),5);
  assert.match(run('messages.at(-1)'),/待办已记下.*碎绢.*三月下旬/);
  assert.equal(run('state.inventory.length'),0);
  await turn('多谢。',taskScene(repeat));
  assert.equal(run('state.pending.length'),1);
  run('state=JSON.parse(JSON.stringify(state));next();dialogueGiftArrivalTick();dialogueGiftArrivalTick()');
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.inventory.find(x=>x.name==='碎绢').count"),1);
  assert.match(run("npcLifeReadyNews().find(r=>r.kind.startsWith('约定/送到')).text"),/碎绢.*尚未收下/);
});

test('实机复现：玩家说以后送已有帕子，不等收场、不提前扣；真正交付才关单',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];state.energy=50;state.inventory=[{name:'素缎帕子',count:2}];");
  await turn('柿饼我收下了，多谢妹妹。我这儿正有两方素缎帕子，回头挑一方送到你宫里，权作回礼。',taskScene('帕子嫔妾收着，下回还来讨娘娘一杯茶也好。'));
  assert.equal(run("state.pending[0]?.dialogueGift.direction"),'give');
  assert.equal(run("pendingDeliveryOf(state.pending[0]).name"),'素缎帕子');
  assert.equal(run("state.inventory[0].count"),2);
  assert.match(run('messages.at(-1)'),/待办已记下.*素缎帕子.*我来办/);
  run(`const deliver={key:pendingKey(state.pending[0]),text:pendText(state.pending[0]),cost:10,
    delivery:{need:{name:'素缎帕子'},it:state.inventory[0]}};
    Game.applyPendingOutcome(deliver,{narrative:'沈美人收下帕子。',pendingOutcome:{status:'done',accepted:true,success:true,note:'已收。'}})`);
  assert.equal(run("state.inventory[0].count"),1);
  assert.equal(run("state.pending.length"),0);
});

test('礼约漏字段兜底不把请求、转述、换成第三人、拒绝或未来假设当成应允',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];state.energy=50;state.inventory=[{name:'素缎帕子',count:2}];");
  for(const [player,line] of [
    ['你能送我一点碎绢吗？','娘娘这话，嫔妾不敢应。'],
    ['能不能送素绢给我？','听说御前下旬送来素绢。'],
    ['你且忙。','素绢我下旬送给闻采女。'],
    ['你可愿给我一匹好布？','若是得空，下旬我送来好布。'],
    ['想送一方素缎帕子，不过回头再说。','好。'],
    ['娘娘很爱你的做工。','要不要下旬送我一方素绢？'],
    ['替我把素缎帕子明日送过来。','我不敢。'],
    ['碎绢也好，劳你费心。','下旬我理清爽，就送去。']
  ])await turn(player,taskScene(line));
  assert.equal(run("state.pending?.length||0"),0);
  assert.equal(run("state.inventory[0].count"),2);
});

test('布局热区锚在左侧桌边，在手机尺寸不盖住歇下一旬',()=>{
  const html=readFileSync('index.html','utf8');
  const at=id=>{
    const m=html.match(new RegExp('id="'+id+'" data-x="([.0-9]+)" data-y="([.0-9]+)"'));
    assert.ok(m,id);
    return [Number(m[1]),Number(m[2])];
  };
  const l=at('hsIntrigue'), rest=at('hsRest');
  assert.ok(l[0]<=.15&&l[1]>=.50&&l[1]<=.56);
  for(const [w,h] of [[320,568],[375,667],[390,844],[430,932]]){
    const scale=Math.max(w/804,h/1748),oy=h-1748*scale;
    const placed=(a,floor)=>Math.min(Math.max(oy+a[1]*1748*scale,70),floor);
    assert.ok(placed(rest,h-110)-placed(l,h-158)>65);
  }
});

const incomingWithProp=(act,speech,actor='沈美人')=>({scene:{who:'沈美人',state:'ongoing',parts:[
  {type:'act',who:actor,text:act},
  {type:'say',who:'沈美人',text:speech}
]}});
test('实机回放：碎绢只在动作里，十一月上旬只在台词里，也能登记冬月并兑现一次',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];state.time.month=10;state.time.xun='下旬';");
  const q='裁得不齐也无妨，那方碎绢我正用得着。今日先不取了，劳妹妹十一月上旬遣人送到含凉殿，我在宫里等便是。';
  await turn(q,incomingWithProp('（她把袖中碎绢按了按）','是。娘娘既这样说，我十一月上旬便送去含凉殿。娘娘慢走。'));
  assert.deepEqual(run("JSON.stringify(state.pending.map(x=>[x.dialogueGift.item,x.work.due]))"),'[["碎绢",5]]');
  assert.match(run("messages.at(-1)"),/待办已记下.*碎绢.*冬月上旬有回音/);
  assert.equal(run("state.inventory.length"),0);
  run("state.pending=normalizePending(state.pending,state.turn);state.turn++;state.time.month=11;state.time.xun='上旬';npcLifePrepare();dialogueGiftArrivalTick()");
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run("state.pending.length"),0);
  assert.equal(run("state.inventory.find(x=>x.name==='碎绢').count"),1);
  assert.match(run("npcLifeReadyNews().find(r=>r.kind.startsWith('约定/送到')).text"),/碎绢.*尚未收下/);
});
test('实机回放：同一句群里另有“不用着急给”，不影响前一件回礼；两个方向可同轮并存',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];state.inventory=[{name:'素缎帕子',count:2}];");
  await turn('如此便说定了。礼尚往来，我这儿正有两方素缎帕子，过几日挑一方送到你宫里。你的碎绢也不用着急今儿就给，三月下旬送来就好。',
    taskScene('娘娘这么一说，我倒不好白收。帕子我收下，只是别挑太好的料子。'));
  assert.equal(run("state.pending.find(x=>x.dialogueGift.direction==='give')?.dialogueGift.item"),'素缎帕子');
  assert.equal(run("state.pending.length"),1);
  assert.equal(run("state.inventory[0].count"),2);
  const second=fixture();second.run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];state.inventory=[{name:'素缎帕子',count:2}];");
  await second.turn('我回头送你一方素缎帕子。碎绢下旬劳你送来。',incomingWithProp('她把袖中碎绢按了按。','我下旬便送去含凉殿。'));
  assert.equal(second.run("JSON.stringify(state.pending.map(x=>x.dialogueGift.direction))"),'["give","receive"]');
});
test('借动作消解物件时，不借旁人的动作，不把歧义、条件、请求或转述挂成礼约',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人','闻采女'];");
  const say='我下旬便送去含凉殿。';
  for(const [act,speech,actor,player] of [
    ['闻采女把袖中碎绢按了按。',say,'闻采女','那方碎绢下旬送来可好？'],
    ['她把手中碎绢与素绢叠起来。',say,'沈美人','那方碎绢下旬送来可好？'],
    ['她把手中碎绢攥了攥。','若有多的。'+say,'沈美人','那方碎绢下旬送来可好？'],
    ['她把手中碎绢攥了攥。','听说下旬会送去含凉殿。','沈美人','那方碎绢下旬送来可好？'],
    ['她把手中碎绢攥了攥。',say,'沈美人','我想要一匹素绢。'],
    ['她把手中碎绢攥了攥。',say+'不送了。','沈美人','那方碎绢下旬送来可好？'],
    ['她把手中碎绢攥了攥。','娘娘先回罢。','沈美人','那方碎绢下旬送来可好？']
  ])await turn(player,incomingWithProp(act,speech,actor));
  assert.equal(run('state.pending?.length||0'),0);
});
test('礼约日期支持十二月与腊月，并在腊月下旬正确排到明年正月',()=>{
  for(const [month,raw,label] of [[11,'十二月上旬','腊月上旬'],[12,'明年正月上旬','明年正月上旬']]){
    const {run}=fixture();
    run(`sceneCtx.who='沈美人';state.time.month=${month};state.time.xun='下旬';
      const text=${JSON.stringify('我'+raw+'送来碎绢。')};
      sceneCtx.lines=[{who:'npc',name:'沈美人',text}];
      dialogueGiftPromises(state,sceneCtx,[{direction:'receive',npc:'沈美人',item:'碎绢',quote:text}]);`);
    assert.equal(run('turnDateLabel(state.pending[0].work.due)'),label);
    assert.equal(run('state.pending[0].work.due'),5);
  }
});

test('自立和自动入系在 39 不触发，在 40 生效；好感不覆盖忌惮、位份和派系闸门',()=>{
  for(const mode of ['found','join']){
    const {run}=fixture();
    run(`
      state.protagonist.attributes['忌惮']=51;
      state.protagonist.rank=${mode==='found'?"'正三品 妃'":"'正六品 美人'"};
      state.npcs.沈美人.rank='从四品 嫔';state.npcs.沈美人.known=true;
      state.npcs.沈美人.faction='';
      state.relationships.沈美人={type:'好感',value:39};
      state.factions=${mode==='join'?"[{name:'沈氏一系',leader:'沈美人',members:[],attitude:'观望',power:80}]":"[]"};
      state.pending=[];state.heirs=[];
    `);
    assert.equal(run('autoFactionSync()'),null);
    run('state.relationships.沈美人.value=40');
    assert.equal(run('autoFactionSync()?.kind'),mode);
  }
});
test('结善在 40 计入一名妃嫔，敌对值不计；剧情详情公开好感门槛',()=>{
  const {run}=fixture();
  run(`state.relationships={沈美人:{type:'好感',value:39}};
    const an=()=>mlStageCheck(state,{id:'an',stage:2}).reqs[0];
    const fan=()=>mlStageCheck(state,{id:'fan',stage:3}).reqs[1];`);
  assert.equal(run('an().have'),0);
  run('state.relationships.沈美人.value=40');
  assert.equal(run('an().have'),1);
  assert.match(run('an().text'),/好感至少 40/);
  assert.match(run('fan().text'),/好感 ≥45/);
  run("state.relationships.沈美人.type='仇恨';state.relationships.沈美人.value=90");
  assert.equal(run('an().have'),0);
  assert.equal(run('fan().have'),0);
});

test('派系的拉拢和盟友更早成立，不改宫谱人物称呼，不跳过实际来往与敌对记录',()=>{
  const {run}=fixture();
  run(`
    state.relationships={沈美人:{type:'好感',value:40}};
    state.npcMeets={沈美人:3};state.schemes=[];state.plots=[];
    const row={leader:'沈美人',name:'沈氏一系',members:[],attitude:'观望',stance:'主和'};
  `);
  assert.equal(run('recalcFactionAttitude(row)'), '观望');
  assert.equal(run('state.npcMeets.沈美人=4;recalcFactionAttitude(row)'), '拉拢');
  assert.notEqual(run("relTier('沈美人').label"),'盟友');
  assert.equal(run('state.npcMeets.沈美人=6;state.relationships.沈美人.value=60;recalcFactionAttitude(row)'), '盟友');
  assert.equal(run("row.stepLine='敌对';row.lastMove=xunSerial(state.time);recalcFactionAttitude(row)"),'压制');
});

test('NPC 说下次送你普通礼物：不等模型填字段，记在听回话，下一旬才收且只收一次',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];");
  for(const phrase of ['我下次送你一盒桂花糕。','我下回便送您一盒桂花糕。']){
    await turn('说起东市，最近有什么好吃的？',taskScene(phrase));
  }
  assert.deepEqual(run("JSON.stringify(state.pending.map(r=>[r.dialogueGift?.direction,r.dialogueGift?.item,r.work?.due]))"),'[["receive","桂花糕",5]]');
  assert.match(run('messages.at(-1)'),/待办已记下.*桂花糕/);
  assert.equal(run("state.inventory.length"),0);
  assert.match(run("UI.questLedgerHtml()"),/听回话<\/h3>.*等沈美人送来 · 桂花糕/s);
  run("state.pending=normalizePending(state.pending,state.turn);next();dialogueGiftArrivalTick();dialogueGiftArrivalTick()");
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.inventory.find(x=>x.name==='桂花糕')?.count"),1);
});

test('下次送礼仍不把有条件、转述、送别人、要求玩家送或特殊物品误登记',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人','闻采女'];");
  for(const text of ['若有多的，我下次送你桂花糕。','听说她下次送你桂花糕。','我下次送给闻采女桂花糕。','娘娘下次送我桂花糕可好？','我下次送你出宫腰牌。','我下次送你一盒桂花糕。不送了。']){
    await turn('说起东市，最近有什么好吃的？',taskScene(text));
  }
  assert.equal(run("state.pending?.length||0"),0);
});

test('收尾不凭旁人动作办结礼约，也不凭问句去掉问号或一句这就去办销账',()=>{
  const {run}=fixture();
  run(`sceneCtx.who='沈美人';
    const q='我改日给您送好布。';
    sceneCtx.lines=[{who:'npc',name:'沈美人',text:q}];
    dialogueGiftPromises(state,sceneCtx,[{direction:'receive',npc:'沈美人',item:'好布',quote:q}]);
    const quote='将好布递给了你。';
    const forged={op:'done',result:'success',id:'T1',source:'act',speaker:'闻采女',quote};
    settleDialogueTasks(state,{taskUpdates:[forged]},dialogueTaskEntries(state),[{type:'act',who:'闻采女',text:quote}],sceneCtx,{fullReview:true});`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.inventory.length'),0);
  assert.equal(run("dialogueTaskProof({op:'add',source:'player',quote:'我下旬便替你办'},[{type:'player',text:'我下旬便替你办？'}])"),null);
  run(`const original={t:'取回名册',dialogueTask:{actor:'npc',npc:'沈美人'},work:{next:'取回名册'}};
    state.pending=[original];
    const review=(speaker,quote,op)=>settleDialogueTasks(state,{taskUpdates:[{op,id:'T1',source:'say',speaker,quote,result:'success',actor:'npc',next:'再去取一回'}]},
      [{row:original,ref:'T1'}],[{who:speaker,type:'say',text:quote}],sceneCtx,{fullReview:true});
    review('闻采女','我替你去取那本名册。','update');
    review('沈美人','我这就去取名册。','done');`);
  assert.equal(run("state.pending[0]===original&&original.work.next==='取回名册'"),true);
});

test('多人同场，非当前对话对象亲口许礼也按本人登记；读档后只履行一次',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人','闻采女'];");
  const reply={scene:{who:'沈美人',state:'ongoing',parts:[
    {type:'say',who:'沈美人',text:'今儿这茶正好。'},
    {type:'say',who:'闻采女',text:'我下次送你一盒桂花糕。'}
  ]}};
  await turn('这茶闻着真香。',reply);
  assert.equal(run('JSON.stringify(state.pending?.map(r=>[r.dialogueGift?.npc,r.dialogueGift?.item,r.work?.due]))'),'[["闻采女","桂花糕",5]]');
  assert.match(run('messages.at(-1)'),/待办已记下.*闻采女.*桂花糕/);
  await turn('好呀。',reply);
  assert.equal(run('state.pending.length'),1);
  run("state.pending=normalizePending(JSON.parse(JSON.stringify(state.pending)),state.turn);next();dialogueGiftArrivalTick();dialogueGiftArrivalTick()");
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('collect()'),/已收下/);
  assert.equal(run("state.inventory.find(x=>x.name==='桂花糕')?.count"),1);
  assert.equal(run('state.pending.length'),0);
});

test('多人同场不把第三人的话、转送、条件句当作主控获赠',async()=>{
  const {run,turn}=fixture();
  run("sceneCtx.who='沈美人';sceneCtx.cast=['沈美人','闻采女'];");
  const parts=[
    {type:'quote',who:'闻采女',text:'我下次送你桂花糕。'},
    {type:'say',who:'闻采女',text:'我下次送沈美人一盒桂花糕。'},
    {type:'say',who:'闻采女',text:'若手头还有桂花糕，我下次送你。'},
    {type:'say',who:'沈美人',text:'你可别当真。'}
  ];
  await turn('怎么了？',{scene:{who:'沈美人',state:'ongoing',parts}});
  assert.equal(run('state.pending?.length||0'),0);
  assert.equal(run('state.inventory.length'),0);
});

test('普通收场同一证据只发送一次，仍保留全场原话与礼约判定说明',()=>{
  const {run}=fixture({realContext:true});
  const quote='我下次送你一盒桂花糕。';
  run(`
    sceneCtx.who='沈美人';sceneCtx.cast=['沈美人'];
    sceneCtx.ledger=['糕已备好'];sceneCtx.meta={where:'御花园'};
    sceneCtx.lines=[{who:'me',text:'那就说定了。'},{who:'npc',name:'沈美人',text:'${quote}'}];
    const outs=[];callModel=(msg)=>{outs.push(msg);return new Promise(()=>{})};
    Game.sceneEnd();
  `);
  const prompt=run('outs[0]');
  assert.ok(prompt);
  assert.equal(prompt.split(quote).length-1,1);
  assert.match(prompt,/整场实况（按时序）/);
  assert.match(prompt,/dialogueGifts/);
  assert.match(prompt,/御花园/);
  assert.match(prompt,/糕已备好/);
});
