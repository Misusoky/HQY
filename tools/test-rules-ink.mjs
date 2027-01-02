import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

const drain=()=>new Promise(resolve=>setImmediate(resolve));
function withInk(){
  const f=fixture(),calls=[],payments=[],codes=[];
  let serial=0;
  f.ctx.crypto.randomUUID=()=>String(++serial);
  f.ctx.fetch=(url,{body})=>{
    const path=new URL(url).pathname,form=JSON.parse(body);
    if(path==='/api/trial/settle'){
      payments.push(form);
      return Promise.resolve(Response.json({settled:true},{status:codes.shift()||200}));
    }
    assert.equal(path,'/api/trial/chat');
    const inkReceipt='r'+calls.length;
    return new Promise(resolve=>calls.push({form,inkReceipt,fail:()=>resolve(Response.json({message:'离线故障'},{status:503})),
      reply:payload=>resolve(Response.json({
      choices:[{message:{content:JSON.stringify(payload)},finish_reason:'stop'}],inkReceipt}))}));
  };
  f.run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=>'hui',routeModel:()=>'offline',
      endpoint:()=>'https://offline.invalid/api/trial/chat',refresh:async()=>{}};
    cleanStart();loadSettings=()=>({stream:false});
    const [id,other]=palaceConsortIds(state).filter(k=>isConsortNpc(k,state.npcs[k])&&rankTitleOf(state.npcs[k].rank)!=='皇后'),notices=[];
    state.npcs[id].known=true;state.secrets=[];
    const card={name:'读心笺',count:2};state.inventory=[card];
    toast=t=>notices.push(t);syncActionState=UI.renderSheet=UI.updateStatusbar=UI.showBusy=UI.hideBusy=UI.openSheet=schedulePalaceNotices=()=>{};
    Game.previewCourtReply=()=>{};
    const meet=()=>{phase='EVENT_CHOICE';sceneCtx={who:id,scheme:{stage:'发难',who:'未明对手'},round:2,
      lines:[{who:'npc',name:id,text:'你当真见过那封信？'}]}};`);
  const reply=data=>{
    assert.ok(calls.length,'预期已发起模拟请求');
    calls.at(-1).reply(data);
  };
  const receipt=i=>({actionId:calls[i].form.actionId,inkReceipt:calls[i].inkReceipt});
  return {...f,calls,payments,codes,reply,receipt};
}
test('换人、改稿和超长锦囊均不扣墨。采用新稿才按这一稿的回执结算，重投同单不再生成',async()=>{
  const {run,node,calls,payments,codes,reply,receipt}=withInk();
  run('meet()');
  const editor=node('#chatInput');
  const draft=()=>run("Game.makeMiaoyan('拟一句')");
  const first=draft();
  run("state.npcs[id]={...state.npcs[id]}");
  reply({reply:'方才那封信你还留着么？'});await first;
  assert.equal(editor.value,'');assert.equal(payments.length,0);
  const second=draft();
  editor.value='我自己写';reply({reply:'不知是谁写的？'});await second;
  assert.equal(editor.value,'我自己写');assert.equal(payments.length,0);
  const third=run("Game.makeMiaoyan('投石问路')");
  reply({reply:'过'.repeat(37)});await third;
  assert.equal(editor.value,'我自己写');assert.equal(payments.length,0);
  codes.push(503,200);
  const success=run('Game.makeMiaoyan()');
  await run("Game.makeMiaoyan('拟一句')");
  reply({reply:'这信上写的什么？'});await success;await drain();
  assert.equal(editor.value,'这信上写的什么？');
  assert.equal(calls.length,4);assert.deepEqual(payments,[receipt(3),receipt(3)]);
  assert.equal(run('sceneCtx.lines.length'),1);
});
test('读心时失去原笺不扣墨，同名新笺再窥心只结算新的一次',async()=>{
  const {run,reply,payments,receipt}=withInk();
  const ask=()=>run('Game.readMind(id)');
  const answer={impression:'我倒想听听你的道理。',mind:{speaker:run('id'),listener:'player',rank:'none',mine:'none',yours:'none',refs:['status']}};
  const first=ask();
  run('state.inventory=[{...card}]');
  reply(answer);await first;
  assert.equal(run('state.inventory[0].count'),2);assert.equal(payments.length,0);
  const second=ask();reply(answer);await second;
  assert.equal(run('state.inventory[0].count'),1);
  assert.deepEqual(payments,[receipt(1)]);
});
test('判诗未核实不记分不扣墨。已判无效占一轮，按已采用结果结算',async()=>{
  const {run,payments,reply,receipt}=withInk();
  run(`state.turn=5;state.time={era:'景安',year:1,month:2,xun:'上旬'};
    Game._place='qushui';Game.renderPlaceActs=UI.flashDeltas=()=>{};PoetryMeet.open();`);
  const ask=()=>run("document.getElementById('poetryAnswer').value='海上生明月';PoetryMeet.submit()");
  const first=ask();reply({verdict:'uncertain',score:0,source:''});await first;
  assert.equal(run('state.poetryMeet.used'),0);assert.equal(payments.length,0);
  const second=ask();reply({verdict:'rejected',score:0,source:'离线判诗'});await second;
  assert.equal(run('state.poetryMeet.used'),1);assert.deepEqual(payments,[receipt(1)]);
});
test('小厨房回包先到时等小游戏。取消和丢失材料均不结算，完成入囊才扣墨',async()=>{
  const {run,payments,reply,receipt}=withInk();
  run(`Game._place='kitchen';state.energy=80;state.protagonist.skills={烹饪:55};
    state.inventory=[{name:'粳米',matKind:'食',count:3,mat:true}];
    const args={mode:'self',materials:{粳米:1},energy:20};let finish;
    const start=()=>Cook.make(args,{signal:new AbortController().signal,result:new Promise(r=>finish=r)});`);
  const food={name:'清粥',quality:'珍品',traits:['清甜'],dark:false,description:'浅瓷盏中盛着粥。'};
  const first=run('start()');reply(food);await drain();
  assert.equal(payments.length,0);run('finish(null)');await assert.rejects(first,{name:'AbortError'});
  const second=run('start()');reply(food);await drain();
  run('state.inventory=[{...state.inventory[0]}];finish(true)');
  await assert.rejects(second,/原料或耗费/);
  assert.equal(payments.length,0);assert.equal(run("craftInventoryCount('粳米')"),3);
  const third=run('start()');run('finish(true)');reply(food);await third;
  assert.equal(run("craftInventoryCount('粳米')"),2);assert.deepEqual(payments,[receipt(2)]);
});

test('宫市取消、全数作废后补常备货都不扣墨。部分采用扣一笔，本月重开不再请求',async()=>{
  const {run,reply,payments,calls,receipt}=withInk(),ask=()=>run('Game.openMarket()');
  const row={name:'山楂酪',kind:'食物',tier:'寻常'},fake={name:'出宫腰牌',kind:'玩意儿',tier:'珍罕'};
  const first=ask();run('Game.cancelMarket()');reply({items:[row]});await first;
  assert.equal(payments.length,0);
  const retry=ask();reply({items:[fake]});await retry;
  assert.equal(run("state.market.items.filter(x=>x.origin==='generated').length"),0);
  assert.equal(payments.length,0);
  run('state.time.month++');
  const second=ask();reply({items:[fake,row]});await second;await ask();
  assert.equal(run("state.market.items.filter(x=>x.origin==='generated').length"),1);
  assert.deepEqual(payments,[receipt(2)]);assert.equal(calls.length,3);
  assert.equal(run("JSON.stringify(state).includes('inkReceipt')"),false);
});
test('家书审核缺字段、改动收信人或取消不记费用。真正收到退信时只采用一次审核',async()=>{
  const {run,reply,node,payments,receipt}=withInk();
  const form=node('#familyComposeForm');
  const route={value:'',options:[{},{}]},request={value:'',options:[{value:'letter'},{value:'silver'}]},letter={value:'家中一切可好？'};
  form.elements=Object.assign([route,request,letter],{route,request,letter});
  node('#familyCompose').open=true;
  run(`state.turn=11;state.time.xun='下旬';const kin=state.familyHouse.people;
    const index=kin.findIndex((p,i)=>OutsidePalace.canWrite(state.familyHouse,i)&&OutsidePalace.reach(state.familyHouse,i)==='known');
    UI.closeNativePopup=n=>n.close();UI.openNativePopup=n=>n.showModal();UI.flashDeltas=()=>{};
    const compose=()=>OutsideTalk.prepare($('#familyComposeForm'),index);`);
  assert.equal(run('compose()'),true);request.value='silver';
  const send=()=>run('Game.sendFamilyMail()');
  const first=send();reply({rejected:0});await first;
  const second=send();run('kin[index]={...kin[index]}');reply({rejected:false});await second;
  assert.equal(run('state.familyHouse.mail.length'),0);assert.equal(payments.length,0);
  run('compose()');request.value='silver';
  const third=send();run('Game.cancelFamilyRequest()');reply({rejected:true});await third;
  assert.equal(run('state.familyHouse.mail.length'),0);assert.equal(payments.length,0);
  const last=send();reply({rejected:true});await last;
  assert.equal(run('state.familyHouse.mail.length'),1);assert.equal(run('state.familyHouse.mail[0].rejected'),true);
  assert.deepEqual(payments,[receipt(3)]);
});
test('派系回信按期本人答复才结墨，拒绝可计，串单与改期不计',async()=>{
  for(const mode of ['stale','wrong','refuse','leave']){
    const {run,reply,payments,receipt}=withInk();
    run(`state.turn=11;state.npcs[id].faction='采薇一系';
      state.factions=[{name:'采薇一系',leader:other,members:[id]}];
      const row={id:'job1',title:'离系商议',factionTalk:{npc:id,from:'采薇一系'},work:{due:11,note:'到时请回信'}};
      state.pending=[row];Game._endXunOpening=()=>true;`);
    const pending=run('Game._requestFactionLetter(row)');
    if(mode==='stale')run('row.work.due++');
    reply({narrative:'',factionLetter:{id:mode==='wrong'?'job2':'job1',npc:run('id'),
      decision:mode==='refuse'?'refuse':'leave',text:mode==='refuse'?'我愿意留下。':'我已离开了。'}});
    await pending;
    assert.equal(run("state.npcs[id].faction"),mode==='leave'?'':'采薇一系');
    assert.equal(run('state.pending.length'),mode==='stale'?1:0);
    assert.deepEqual(payments,['leave','refuse'].includes(mode)?[receipt(0)]:[],mode);
  }
});
test('非合写近况分开暂存与采用。只有切实续写入册才结算，重复收尾和过期回包无效',async()=>{
  for(const mode of ['valid','invalid','stale']){
    const {run,reply,payments,receipt}=withInk();
    run(`state.turn=12;state.npcLife={news:[],turn:12,slots:[id]};
      npcLifePrompt=()=>'请续写近况';courtPlanRequest=()=>'';
      Game._endXunOpening=()=>true;routedModelReady=()=>true;`);
    const pending=run('Game._runNpcLife()');
    if(mode==='stale')run('state.turn++');
    reply({narrative:'',statePatch:{npcLife:[{npc:run('id'),topic:'心愿',goal:'想给母亲备一件礼物',fact:mode==='invalid'?'':'她找出一块秋香色绸料，裁好两片鞋面。'}]}});
    await pending;
    assert.equal(payments.length,0);
    run('npcLifeResolve();npcLifeResolve()');
    assert.equal(run("!!state.npcs[id].lifeArc?.facts?.length"),mode==='valid');
    assert.deepEqual(payments,mode==='valid'?[receipt(0)]:[]);
  }
});

test('旧委办补档校验原人、回话、事项、实际成败与确认标记。作废无费用，按旧答复归档只扣一次复核笔墨',async()=>{
  for(const mode of ['actor','title','late','invalid','contradiction','wrong','ok','failed']){
    const {run,reply,payments,receipt}=withInk();
    run(`state.turn=7;state.energy=40;
      const row={id:'old',t:'请核对花名册',work:{note:'已把花名册按籍核对过。',due:7},dialogueTask:{actor:'npc',npc:id}};
      state.pending=[row];UI.closeSheet=()=>{};Game.round1=()=>{throw Error('不能重办')};`);
    const pending=run("Game.pendingAction('old')");
    const valid=['ok','failed'].includes(mode);
    if(mode==='actor')run('state.npcs[id]={...state.npcs[id]}');
    if(mode==='title')run("row.t='代为递送花名册'");
    if(mode==='late')run('row.work.due++');
    const proof={id:mode==='wrong'?'other':'old',npc:run('id'),status:'done',success:mode!=='failed',completionEvidence:run('row.work.note')};
    if(mode==='invalid')proof.confirmed=false;
    if(mode==='contradiction'){proof.accepted=true;proof.success=false}
    reply({effective:true,scope:'ordinary',previousOutcome:proof});await pending;
    assert.equal(run('state.pending.length'),valid?0:1,mode);
    assert.equal(run('state.energy'),40);assert.deepEqual(payments,valid?[receipt(0)]:[],mode);
    assert.equal(run('state.dialogueTaskClosed?.length||0'),valid?1:0);
  }
});
test('听回话失败重试碰到改期、撤回或换人，会收回等待界面，不重发请求或扣墨',async()=>{
  for(const mode of ['postpone','cancel','replace','order','title']){
    const {run,reply,payments,calls}=withInk();
    run(`state.turn=7;state.energy=40;state.pending=[];
      const row={id:'check',t:'核对名册',work:{note:'已让人查问。',due:7},dialogueTask:{actor:'npc',npc:id,scope:'inquiry'}};
      state.pending=[row];Game.handleCallErr=()=>$('#errModal').classList.add('on');
      Game.errBackHome=()=>{lastRequest=null;phase='FOCUS_SELECT'};`);
    const pending=run("Game.pendingAction('check')");
    calls.at(-1).fail();await pending;
    assert.ok(run("$('#errModal').classList.contains('on')"));
    if(mode==='postpone')run('row.work.due++');
    if(mode==='cancel')run('state.pending=[]');
    if(mode==='replace')run('state.npcs[id]={...state.npcs[id]}');
    if(mode==='order')run('state.pending[0]={...row}');
    if(mode==='title')run("row.t='把名册拿过来'");
    run("Game.errRetry()");
    assert.equal(calls.length,1);
    assert.equal(run('phase'),'FOCUS_SELECT',mode);
    assert.equal(payments.length,0);assert.equal(run('state.energy'),40);
  }
});

test('查问只用委办人当下的自称。核对第三人身份和现状，变动不承认旧回话也不计作拖延',async()=>{
  for(const change of ['state.npcs[other]={...state.npcs[other]}','state.npcs[other].dead=true',
    "state.npcs[other].rank='正三品 妃'","state.npcs[other].rankEpithet='静'",'']){
    const {run,calls,reply,payments,receipt}=withInk();
    run(`state.turn=7;
      const row={id:'verify',t:'查问上旬出入',work:{note:'已让人查问。',due:7},
        dialogueTask:{actor:'npc',npc:id,scope:'inquiry',target:other}};
      state.npcs[other].known=true;state.npcs[other].rank='正六品 美人';state.npcs[other].rankEpithet='荣';
      state.pending=[row];UI.actResult=UI.flashDeltas=()=>{};Game.backHome=()=>phase='FOCUS_SELECT';
      const replyLine='我问过了，那天只有她去过一趟。';
      const result={narrative:replyLine,pendingOutcome:{...dialogueWorkOrder(row),status:'done',success:true,completionEvidence:replyLine}};`);
    const pending=run("Game.pendingAction('verify')");
    const input=calls[0].form.messages.at(-1).content;
    assert.ok(input.includes(run('npcLifeName(other,state)')));
    assert.ok(input.includes(run("sceneAddress(id).对方自称")));
    if(change)run(change);
    reply(run('result'));await pending;
    assert.equal(run('state.pending.length'),change?1:0,change);
    assert.equal(run('row.work.replyMisses||0'),0);assert.deepEqual(payments,change?[]:[receipt(0)],change);
  }
});

test('旧迁居原单核准后只复核一次。回话串号不搬，重试取得本人原令才履行，读档保留新住处',async()=>{
  const {run,reply,payments,calls,receipt}=withInk();
  run(`state.turn=9;state.energy=63;
    const king=emperorKey(),old=state.world.mainPalace;
    const palace=residenceOptions(state,'player').find(x=>x!==old);
    const note='朕准你迁往'+palace+'。',line='已照旨办妥。';
    const row={id:'old-move',t:'移居',work:{note,due:9},dialogueTask:{actor:'npc',npc:king}};
    const review={scope:'residence',effective:true,speaker:king,target:'player',palace,quote:note};
    state.pending=[row];UI.closeSheet=UI.actResult=UI.flashDeltas=()=>{};Game.backHome=()=>phase='FOCUS_SELECT';
    const result={narrative:line,pendingOutcome:{...dialogueWorkOrder(row),status:'done',success:true,completionEvidence:line}};`);
  const first=run("Game.pendingAction('old-move')");
  reply(run('review'));await drain();
  assert.equal(calls.length,2);assert.deepEqual(payments,[receipt(0)]);
  assert.ok(calls[1].form.messages.at(-1).content.includes(run('note')));
  reply(run("({...result,pendingOutcome:{...result.pendingOutcome,id:'串单'}})"));await first;
  assert.equal(run('state.world.mainPalace'),run('old'));assert.equal(run('state.pending.length'),1);
  const second=run("Game.pendingAction('old-move')");
  assert.equal(calls.length,3);assert.ok(calls[2].form.messages.at(-1).content.includes(run('note')));
  reply(run('result'));await second;
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.world.mainPalace'),run('palace'));
  assert.deepEqual(payments,[receipt(0),receipt(2)]);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)));Game.pendingAction('old-move')");
  assert.equal(run('state.world.mainPalace'),run('palace'));
  assert.equal(calls.length,3);assert.equal(run('state.energy'),63);
});

test('旧迁居指向第三人时，复核与答复之间任一处同键换人都不挪住户',async()=>{
  for(const point of ['check','reply']){
    const {run,calls,reply,payments,receipt}=withInk();
    run(`state.turn=9;
      const king=emperorKey(),old=residenceOf(state,id);
      const palace=residenceOptions(state,id).find(x=>!old.includes(x));
      const note='朕准她迁往'+palace+'。',line='已照旨办妥。';
      const row={id:'legacy',t:'迁居',work:{note,due:9},dialogueTask:{actor:'npc',npc:king}};
      const review={scope:'residence',effective:true,speaker:king,target:id,palace,quote:note};
      state.pending=[row];UI.closeSheet=UI.actResult=UI.flashDeltas=()=>{};Game.backHome=()=>phase='FOCUS_SELECT';
      const result={narrative:line,pendingOutcome:{...dialogueWorkOrder(row),status:'done',success:true,completionEvidence:line}};`);
    assert.ok(run('palace'));
    const pending=run("Game.pendingAction('legacy')");
    if(point==='check')run('state.npcs[id]={...state.npcs[id]}');
    reply(run('review'));await drain();
    assert.equal(calls.length,point==='check'?1:2);
    if(point==='reply'){run('state.npcs[id]={...state.npcs[id]}');reply(run('result'))}
    await pending;
    assert.equal(run('state.pending.length'),1);
    assert.equal(run('residenceOf(state,id)'),run('old'));
    assert.deepEqual(payments,point==='check'?[]:[receipt(0)]);
  }
});

function mixedReview(){
  const f=withInk();
  f.run(`state.turn=6;phase='EVENT_CHOICE';
    const who='抱琴',payId='proxy-silver-5-1';
    state.npcs[who]={name:who,rank:'宫女',known:true,servant:{role:'贴身宫女'}};
    state.servantIds=[who];
    const duty={t:'去问李太医',id:'dialogue-task-4-2',dialogueTask:{npc:who,scope:'ordinary',actor:'npc',stage:'working'}};
    const money={id:payId,t:'转送',proxyGift:{payer:'player',carrier:who,target:id,amount:2,gift:true},work:{due:6}};
    state.pending=[money,duty];state.inventory=[{name:'荷包',count:1,note:'玉扣'}];
    const lines=[{who:'me',listener:who,text:'原来的钱还我。荷包给你，再替我去问问膳房。'},
      {who:'npc',name:who,text:'荷包我领了。膳房的事我去办。李太医那里还没有消息。'},
      {who:'narr',text:'她把两锭银子放回你手上。'}];
    sceneCtx={who,lines,cast:[who]};const context=sceneCtx;
    const rows=Game.sceneItemReviewRows(sceneCtx),orders=[{ref:'T1',row:duty}];
    const items=Game.sceneItemCandidates(sceneCtx,rows),fields=['dialogueFacts','taskUpdates','dialogueGifts','sceneItemTransfers'];
    const check=()=>reviewDialogueRecord(state,context,rows,orders,items,fields,[]);`);
  const cash={deliveryId:'proxy-silver-5-1',status:'returned',line:'L3'};
  const receipt={id:'I1',recipient:'抱琴',item:'荷包',line:'L1',answerLine:'L2',gift:true,status:'accepted',count:1};
  const original={dialogueFacts:[],dialogueGifts:[],itemTransfers:[],payments:[],deliveryResults:[cash],
    playerItemTransfers:[{...receipt,answerLine:'L40'}],taskUpdates:[
      {op:'accept',scope:'inquiry',part:2,nonSilver:true,topic:'问膳房',line:'L2',basis:'L1',effective:true,wait:1},
      {id:'T1',op:'done',stage:'done',line:'L2'}]};
  const fixed={itemTransfers:[],playerItemTransfers:[receipt],payments:[],
    deliveryResults:[{...cash,line:'L2',actionLine:'L3'}],taskClosures:[{id:'T1',stage:'unchanged'}],
    routes:[{ref:1,kind:'task',effective:true,scope:'inquiry',origin:'L1',part:2}]};
  return {...f,original,fixed};
}
test('四种复核缺口同场只补一次，交物和退款各归原行，另一件差事不随退款终结',async()=>{
  for(const scenario of ['normal','partial','limit','stale','offline']){
    const {run,calls,reply,original,fixed,payments}=mixedReview();
    const result=run('check()');
    reply(original);await drain();
    assert.equal(calls.length,2,scenario);
    const form=calls[1].form,data=JSON.parse(form.messages.at(-1).content);
    assert.deepEqual(new Set(data.fields),new Set(['deliveryResults','routes','payments','taskClosures','itemTransfers','playerItemTransfers']));
    assert.equal(form.actionId,calls[0].form.actionId);
    assert.equal(data.orders[0].narrationLines[0].witnesses[0].line,'L2');
    assert.equal(data.candidates[0].id,'T1');
    assert.equal(data.rows.length,3);
    assert.equal(data.taskOrders[0].topic,'去问李太医');
    assert.ok(form.max_tokens<=2300);
    if(scenario==='stale')run('sceneCtx=null');
    if(scenario==='partial')fixed.playerItemTransfers=[{...fixed.playerItemTransfers[0],answerLine:'L8'}];
    if(scenario==='limit')fixed.deliveryResults=original.deliveryResults;
    if(scenario==='offline')calls[1].fail();else reply(fixed);
    await drain();
    assert.equal(calls.length,2,scenario);
    const review=await result;
    assert.equal(payments.length,0,'复核本身不扣款');
    if(scenario==='stale'){assert.equal(review.result,undefined);continue}
    const r=review.result;
    assert.ok(!r.taskUpdates.some(t=>t.id==='T1'));
    assert.equal(r.dialogueFacts.filter(x=>x.outcome==='returned').length,Number(!['limit','offline'].includes(scenario)));
    assert.equal(r.sceneItemTransfers.length,Number(!['partial','offline'].includes(scenario)));
    assert.ok(r.taskUpdates.some(t=>t.topic==='问膳房'));
  }
});

function invoiceTalk(){
  const f=withInk();
  f.run(`state.inventory=[];state.turn=7;state.protagonist.silver=12;
    state.npcs[id].silver=3;state.pending=[];
    phase='EVENT_CHOICE';
    const errors=[],text='这两两银子给你。';
    sceneCtx={who:id,cast:[id],lines:[{who:'me',listener:id,text}],round:1};
    Game.scrollChatEnd=Game.renderSceneOpts=Game.bubble=Game.chatBusy=UI.flashDeltas=()=>{};
    Game.handleCallErr=e=>errors.push(e.stack);
    const start=()=>Game.requestScene('当面给钱',text,MAX_OUTPUT_TOKENS,true,true);
    const stats=()=>[state.protagonist.silver,state.npcs[id].silver,sceneCtx.stopped?.length||0];`);
  const who=f.run('id');
  const answer=(line='这银子我收下了。')=>f.reply({dialogueCheck:'action',scene:{state:'ongoing',who,listeners:[who],
    parts:[{type:'say',who,to:'player',text:line}]}});
  const blank=()=>{
    const data=JSON.parse(f.calls.at(-1).form.messages.at(-1).content);
    return Object.fromEntries(data.fields.map(k=>[k,k==='residenceMove'?null:[]]));
  };
  return {...f,who,answer,blank};
}

test('真实对话结账区分空核对、未定、拒收、实交、混合有效和完全错引，错误和重复确认不收费',async()=>{
  for(const mode of ['empty','pending','paid','declined','partial','line','speaker','badAmount','invalid','aborted','failed']){
    const {run,json,calls,payments,answer,reply,receipt,blank,who}=invoiceTalk();
    if(mode==='failed')run('settleAtXun=()=>false');
    const pending=run('start()');
    answer(['paid','partial'].includes(mode)?'这银子我收下了。':mode==='declined'?'你留着吧，我不能收。':'我先看看。');
    await drain();
    assert.equal(calls.length,2,mode+JSON.stringify(json('errors')));
    assert.equal(payments.length,0);
    const valid={status:'paid',line:'L2',basis:'L1',target:'recipient',amount:2,gift:true};
    const review=blank();
    if(mode==='pending')review.payments=[{status:'pending'}];
    if(mode==='declined')review.payments=[{status:'refused',line:'L2',basis:'L1',npc:who,amount:2}];
    if(mode==='paid'||mode==='partial')review.payments=[valid];
    if(mode==='partial'||mode==='line')review.payments.push({...valid,part:2,line:'L80'});
    if(mode==='speaker')review.payments=[{...valid,npc:run('other')}];
    if(mode==='badAmount')review.payments=[{...valid,amount:-2}];
    if(mode==='aborted')run('sceneCtx.who=other');
    reply(mode==='invalid'?{dialogueFacts:[{kind:'silver',source:'say',line:'L3'}]}:review);
    await pending;await drain();
    assert.deepEqual(json('errors'),[],mode);
    assert.equal(calls.length,2,mode);
    const paid=['paid','partial'].includes(mode),accepted=paid||['empty','pending','declined'].includes(mode);
    assert.deepEqual(json('stats()'),[paid?10:12,paid?5:3,Number(mode==='declined')],mode);
    assert.deepEqual(payments,['aborted','failed'].includes(mode)?[]:accepted?[receipt(1),receipt(0)]:[receipt(0)],mode);
    run('Game.retry()');
    assert.equal(calls.length,2);
  }
});

test('夜话中途失去原件不采用旧回包。写入当前档后自动档失败不重演，当前档写入失败不确认笔墨',async()=>{
  for(const mode of ['late','failed','backup','saved']){
    const {run,json,calls,payments,reply,receipt,blank}=invoiceTalk();
    run(`delete state.tutorialOpening;state.pregnancy=null;state.postpartumUntil=0;state.nightForce=state.turn;
      state.inventory=[{name:'暖玉佩',kind:'首饰',count:2,note:'太湖所购'}];
      const n=resolveNight(state.turn);n.phase='together';n.step=2;
      n.lines=[{who:'npc',name:'皇帝',text:'又在看什么？',evidence:[{type:'say',text:'又在看什么？'}]}];n.ledger=[];
      Game.setChatBg=Game.setChatSpeaker=UI.syncGlobalBar=()=>{};
      Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};
      Game.resumeChamber(n);Game.saveChamber();
      const write=localStorage.setItem;
      localStorage.setItem=(k,v)=>{
        if(k===SV.cur&&${mode==='failed'}||k===SV.auto&&${mode==='backup'})throw Error('空间不足');
        write(k,v);
      };
      const restart=()=>{cancelInFlight();sceneCtx=null;state=normalizeState(loadCurrent().state);Game.resumeChamber(chamberCurrent())};`);
    const pending=run("Game.giftItem(0,'这玉佩就送给您。')");
    if(mode==='late')run('state.inventory[0]={...state.inventory[0]}');
    reply({narrative:'',itemOutcome:'gifted',dialogueCheck:'action',scene:{who:'皇帝',state:'ongoing',
      parts:[{type:'say',who:'皇帝',text:'朕收下了。'}],chamber:{phase:'together',action:'none',player:'none',emperor:'none',
      mood:'想再说会话',actions:['hand','hug','share']}}});
    await drain();
    if(mode!=='late'){
      assert.equal(calls.length,2,mode+JSON.stringify(json('notices')));
      const data=JSON.parse(calls[1].form.messages.at(-1).content);
      const selected=data.selections[0];
      reply({...blank(),playerItemTransfers:[{item:'暖玉佩',count:1,id:selected.id,recipient:'皇帝',line:selected.line,
        answerLine:data.rows.at(-1).line,status:'accepted',gift:true}]});
    }
    await pending;
    const saved=mode==='saved'||mode==='backup';
    assert.deepEqual(payments,saved?[receipt(1),receipt(0)]:[],mode);
    run('localStorage.setItem=write;restart();Game.retry();restart()');
    assert.equal(run('state.inventory[0].count'),saved?1:2,mode);
    assert.equal(calls.length,mode==='late'?1:2,mode);
    assert.equal(run('chamberCurrent().step'),saved?3:2);
  }
});

function observeWrites(f,mode){
  f.run(`saveActionProgress(true);
    const initial=localStorage.getItem(SV.cur);
    const put=localStorage.setItem,writes=[];
    localStorage.setItem=(k,v)=>{
      if(k===SV.cur||k===SV.auto)writes.push(k);
      if(k===SV.cur&&${mode==='failed'}||k===SV.auto&&${mode==='backup'})throw Error('空间不足');
      put(k,v);
    };
    const reloadProgress=()=>{cancelInFlight();sceneCtx=null;state=normalizeState(loadCurrent().state);Game.retry()};`);
}
function checkWrites(f,mode){
  const {run,json}=f;
  assert.deepEqual(json('writes'),json(mode==='failed'?'[SV.cur]':'[SV.cur,SV.auto]'),mode);
  assert.equal(run('localStorage.getItem(SV.cur)===initial'),mode==='failed',mode);
  assert.equal(run('localStorage.getItem(SV.auto)===initial'),mode!=='saved',mode);
  assert.equal(run("notices.some(x=>x.includes('存档失败'))"),mode!=='saved',mode);
  run('localStorage.setItem=put');
}
test('当面付款和收场补记只在同轮结清后写一次。当前档失败不扣墨、不再重试，副本失败可读回已交的银两',async()=>{
  for(const end of [false,true])for(const mode of ['failed','backup','saved']){
    const f=invoiceTalk(),{run,json,answer,reply,blank,receipt,calls,payments}=f;
    run(`UI.renderTurnCard=UI.syncGlobalBar=()=>{};
      const closeScene=()=>Game.requestScene('结束本场','','',true,false,true);`);
    if(end)run("sceneCtx.lines.push({who:'npc',name:id,text:'两两银子我已经收好。'});sceneCtx.dialogueAction=true");
    observeWrites(f,mode);
    const pending=run(end?'closeScene()':'start()');
    if(end)reply({dialogueCheck:'action',scene:{state:'resolve',who:f.who},narrative:'你走出正殿。'});
    else answer();
    await drain();
    assert.equal(calls.length,2,mode+JSON.stringify(json('[errors,notices]')));
    assert.deepEqual(json('writes'),[]);
    reply({...blank(),payments:[{status:'paid',line:'L2',basis:'L1',target:'recipient',amount:2,gift:true}]});
    await pending;await drain();
    assert.deepEqual(json('errors'),[],mode);
    assert.deepEqual(json('stats()'),[10,5,0],mode);
    checkWrites(f,mode);
    assert.deepEqual(payments,mode==='failed'?[]:[receipt(1),receipt(0)],mode);
    run('Game.retry();reloadProgress();reloadProgress()');
    assert.equal(calls.length,2);
    assert.equal(run('state.protagonist.silver'),mode==='failed'?12:10);
    assert.equal(run('state.npcs[id].silver'),mode==='failed'?3:5);
  }
});

test('单独献艺不必等到收场才保存。互动与对白复核同批提交，重载后作品次数和精力同步',async()=>{
  for(const mode of ['failed','backup','saved']){
    const f=invoiceTalk(),{run,json,calls,payments,answer,reply,receipt,blank}=f;
    run(`const pc={skill:'琴',id:'p1',name:'旧曲',mastery:30,perfCount:1};
      state.repertoire=[pc];state.energy=60;state.protagonist.skills.琴=60;
      UI.hideBusy=Game.renderActChip=()=>{};
      const cost=focusEnergyCost('献艺');sceneCtx.lines=[];
      const perform=()=>Game.scenePerform(pc,'请听这一曲。');`);
    observeWrites(f,mode);
    const pending=run('perform()');
    answer('这末一句倒是合我的意。');
    await drain();
    assert.equal(calls.length,2,JSON.stringify(json('[errors,notices]')));
    assert.deepEqual(json('writes'),[]);
    reply(blank());
    await pending;await drain();
    assert.deepEqual(json('errors'),[],mode);
    assert.deepEqual(json('[state.energy,pc.perfCount,!!sceneCtx.confirmedDialogue]'),[60-run('cost'),2,false],mode);
    checkWrites(f,mode);
    assert.deepEqual(payments,mode==='failed'?[]:[receipt(1),receipt(0)],mode);
    run('Game.retry();reloadProgress();reloadProgress()');
    assert.equal(calls.length,2);
    assert.deepEqual(json('[state.energy,state.repertoire[0].perfCount]'),mode==='failed'?[60,1]:[60-run('cost'),2],mode);
  }
});

test('普通会面同一轮核对赠物与银两，当前档保存失败也不重复交出，副本失效按当前档还原',async()=>{
  for(const mode of ['failed','backup','saved']){
    const f=invoiceTalk(),{run,json,calls,who,reply,blank,receipt,payments}=f;
    run(`state.inventory=[{kind:'首饰',name:'灰玉环',count:3}];sceneCtx.lines=[];
      UI.hideBusy=Game.renderActChip=()=>{};`);
    observeWrites(f,mode);
    const pending=run("Game.giftItem(0,'一枚玉环和两两银子，都给你。')");
    reply({itemOutcome:'gifted',dialogueCheck:'action',scene:{state:'ongoing',who,listeners:[who],
      parts:[{type:'say',who,to:'player',text:'钱和环我都收下了。'}]}});
    await drain();
    assert.equal(calls.length,2,mode+JSON.stringify(json('[errors,notices]')));
    const data=JSON.parse(calls[1].form.messages.at(-1).content),selected=data.selections[0];
    const paid={status:'paid',basis:selected.line,line:data.rows.at(-1).line,target:'recipient',amount:2,gift:true};
    const offer={item:'灰玉环',count:1,id:selected.id,recipient:who,line:selected.line,answerLine:paid.line,status:'accepted',gift:true};
    reply({...blank(),payments:[paid],playerItemTransfers:[offer,offer]});
    await pending;await drain();
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('[state.inventory[0].count, ...stats()]'),[2,10,5,0]);
    checkWrites(f,mode);
    assert.deepEqual(payments,mode==='failed'?[]:[receipt(1),receipt(0)]);
    run('Game.retry();reloadProgress();reloadProgress()');
    assert.equal(calls.length,2);
    assert.deepEqual(json('[state.inventory[0].count,state.protagonist.silver,state.npcs[id].silver]'),
      mode==='failed'?[3,12,3]:[2,10,5],mode);
  }
});

test('信物知情、遗失和销毁单独发生也要立刻保存，向第三人说话不能补证',async()=>{
  for(const status of ['informed','other','lost','destroyed']){
    const f=invoiceTalk(),{run,json,calls,reply,blank,who}=f;
    const tell=['informed','other'].includes(status);
    const said=tell?'这件首饰是她送我的。':status==='lost'?'（垂手时遗落了玉簪）':'（把手中玉簪折断）';
    run(`const it={name:'玉簪',count:1,kind:'首饰'};
      state.npcs[other].known=true;sceneCtx.cast.push(other);
      Keepsakes.receive(state,it,{npc:other});state.inventory=[it];
      const choice=${JSON.stringify(said)};sceneCtx.lines[0].text=choice;
      const giveInfo=()=>Game.requestScene(choice,choice,MAX_OUTPUT_TOKENS,true,true);`);
    observeWrites(f,'saved');
    const pending=run('giveInfo()'),source=run('other');
    const parts=tell?[{type:'say',who,to:status==='other'?source:'player',text:'原是她送的。'}]:
      [{type:'narr',text:status==='lost'?'玉簪滚落深井。':'玉簪断成两截。'},{type:'say',who,to:'player',text:'可惜了。'}];
    reply({dialogueCheck:'action',scene:{state:'ongoing',who,listeners:[who],parts}});
    await drain();
    assert.equal(calls.length,2,JSON.stringify(json('[errors,notices]')));
    const reported={item:'玉簪',id:'I1',count:1,recipient:who,line:'L1',answerLine:'L2',status:tell?'informed':status,giver:source};
    reply({...blank(),keepsakeKnowledge:tell?[{pieceId:'K1',giver:source,listener:who,basis:'L1',line:'L2'}]:[],
      playerItemTransfers:[reported]});
    await pending;await drain();
    assert.deepEqual(json('errors'),[],status);
    if(status!=='other')checkWrites(f,'saved');
    run('Game.retry();reloadProgress();reloadProgress()');
    assert.equal(calls.length,2);
    const rec=json('state.keepsakeBook.records[0]');
    assert.equal(rec.owner,tell?'player':status,status);
    assert.equal(run('state.inventory.length'),Number(tell));
    assert.deepEqual(rec.known,status==='informed'?[source,who]:[source],status);
    assert.equal(rec.reports?.length||0,Number(status==='informed'));
  }
});

function forgedNote(){
  const f=withInk();
  f.run(`phase='FOCUS_SELECT';state.protagonist.attributes.才华=75;state.energy=64;state.turn=9;Object.assign(state.time,{era:'淳熙',year:11,month:9});
    const form=$('#forgeLeverageForm'),target=state.npcs[id],button=form.querySelector('#forgeDraftSuggest');
    form.isConnected=true;form.elements={target:{value:id},text:{value:'值房纸页，指称有人误换旧签。'},forgeTier:{value:'2'}};
    const original=form.elements.text.value;
    $('#sheet').classList.add('on');
    UI.sheetBack=()=>{};
    const draft=()=>Game.suggestForgedLeverage(form),submit=()=>Game.submitForgedLeverage(form);
    const counts=()=>[state.energy,spyLeverageRows(state).length];
    Game.bindForgeryForm(form);`);
  return f;
}
test('伪件草稿只回到原档原人原页。关窗、改稿、改称、迁宫、失效和迟到的回复均不收笔墨',async()=>{
  for(const op of ['UI.closeSheet()','form.isConnected=false','state.npcs[id]={...target}','target.realName="杏云"',
    'target.rank="从一品贵妃"','state.turn++','state=JSON.parse(JSON.stringify(state))','cancelInFlight()',
    'form.elements.target.value=other','form.elements.text.value="我自己再想想。";Game.forgeLeverageDraftChanged(form)',
    'state.energy=19','state.time.era="景和"','residenceOf=()=>"另居东院"','state.lastForgeryTurn=9','wrongDate','ok']){
    const {run,json,calls,payments,reply,receipt}=forgedNote();
    const request=run('draft()');
    await run('draft()');
    assert.equal(calls.length,1,op+JSON.stringify(json('notices')));
    assert.equal(run('button.disabled'),true);
    if(!['ok','wrongDate'].includes(op))run(op);
    const value=op==='wrongDate'?'残页：永安二年八月，某人改过座次。':'残页：淳熙十一年八月，某人改过座次。';
    const textBefore=run('form.elements.text.value');
    reply({reply:value});
    await request;await drain();
    assert.equal(run('form.elements.text.value'),op==='ok'?value:textBefore,op);
    assert.deepEqual(payments,op==='ok'?[receipt(0)]:[],op);
    assert.deepEqual(json('counts()'),[op==='state.energy=19'?19:64,0],op);
    assert.equal(run('button.disabled'),false,op);
    if(op==='UI.closeSheet()'||op==='cancelInFlight()')assert.equal(run('Game._forgedLeverageDraft'),null);
  }
});
test('伪造按表单开启时的档、人物和本旬凭据核验，重新提交、旧表、换档、异常余额不另扣',()=>{
  for(const op of ['UI.closeSheet()','form.isConnected=false','state.npcs[id]={...target}','target.realName="杏云"',
    'state.turn++','state=JSON.parse(JSON.stringify(state))','cancelInFlight()','state.energy=Infinity','state.energy=NaN',
    'state.lastForgeryTurn="9"','state.spyLeverages=[{id:"forge-9"}]','state.layoutResults=[{id:"布局-forge-9"}]',
    'state.spyLeverages={}','state.energy=19','state.protagonist.attributes.才华=74','ok']){
    const {run}=forgedNote();
    if(op!=='ok')run(op);
    const energy=run('state.energy');
    run('submit();submit()');
    assert.equal(run('state.energy'),op==='ok'?44:energy,op);
    assert.equal(run("spyLeverageRows().filter(r=>r.spyLeverage?.forgery).length"),Number(op==='ok'),op);
    if(op==='ok'){
      assert.equal(run('spyLeverageRows()[0].spyLeverage.npc===id'),true);
      run('state.turn++;submit()');
      assert.equal(run('state.energy'),44);
      assert.equal(run('spyLeverageRows().length'),1);
    }
  }
});
test('拟稿中确认玩家原稿只制作一次，回包不得覆盖、补办或收笔墨',async()=>{
  const {run,json,payments,reply}=forgedNote();
  const request=run('draft()');
  run('submit();submit()');
  reply({reply:'临席前新抄的纸页，声称有人把花帖换了。'});
  await request;
  assert.deepEqual(json('counts()'),[44,1]);
  assert.deepEqual(payments,[]);
  assert.equal(run('spyLeverageRows()[0].spyLeverage.forgery.text===original'),true);
  assert.equal(run('form.elements.text.value===original'),true);
});

test('伪造对象、把柄列表与详情对同名同位的妃嫔沿用妙言标记，入账始终是所选人的名册键',()=>{
  const {run,json}=forgedNote();
  run(`state.npcs[other]={...target};
    const oldId=id,newId=other,ordered=Object.keys(state.npcs).filter(x=>x===oldId||x===newId);
    const labels=leverageChoiceNames(state),second=ordered[1],name=labels.get(second);
    const options=UI.sheetForgeLeverage();
    form.elements.target.value=second;
    Game.bindForgeryForm(form);submit();const made=spyLeverageRows()[0];`);
  const names=json('ordered.map(k=>labels.get(k))');
  assert.match(names[1],/（2）$/);
  assert.deepEqual(json('ordered.map(k=>miaoyanKnownPeople(state).find(x=>x.id===k).name)'),names);
  assert.equal(run(`options.includes(escAttr(second)+'">'+esc(name)+'</option>')`),true);
  assert.equal(run('made.spyLeverage.npc===second'),true);
  assert.equal(run('UI.gongLeveragesHtml().includes(esc(name))'),true);
  assert.equal(run('UI.sheetLeverageDetail(made.id).includes(esc(name))'),true);
  assert.equal(run('dispName(second).includes("（2）")'),false);
});

function envoyTalk(){
  const f=invoiceTalk();
  f.run(`const maid='沅儿',holder=state.npcs[id],replyLog=[];
    state.npcs[maid]={name:maid,known:true,rank:'宫女',servant:{role:'随侍'}};
    state.npcs[other].known=true;
    sceneCtx={who:maid,cast:[maid],envoy:{who:maid,from:id},round:2,lines:[
      {who:'npc',name:maid,text:'主子叫我来问一声。'},{who:'me',text,listener:maid}]};
    Game.bubble=(side,name,text,segs)=>replyLog.push([side,name,text||segs?.map(x=>x.text||x.act).join('')]);
    Game.renderActChip=()=>{};
    const watch=()=>[state.protagonist.silver,state.npcs[id].silver,state.pending.length,
      sceneCtx.lines.filter(x=>x.who==='npc').length,phase,!!lastRequest];`);
  const from=f.run('id');
  const send=(who=from,text='那银子我收了。')=>f.reply({scene:{who,state:'ongoing',parts:[{type:'say',who,to:'player',text}]},
    dialogueCheck:'action',payments:[{status:'paid',line:'L3',basis:'L2',amount:2,target:'recipient',gift:true}]});
  return {...f,send};
}
test('使者不能替缺席的主人受领。两份候选均错人时没有虚构承诺、历史复核或等待扣墨',async()=>{
  for(const mode of ['absent','stranger','newActor','newSender','valid']){
    const {run,json,send,calls,payments,receipt,reply}=envoyTalk();
    const job=run('start()');
    if(mode==='newActor')run('state.npcs[id]={...holder}');
    if(mode==='newSender')run('sceneCtx.envoy.from=other');
    send(mode==='stranger'?run('other'):undefined);
    await drain();
    const changed=mode.startsWith('new');
    assert.equal(calls.length,changed?1:2,mode+JSON.stringify(json('errors')));
    if(mode==='valid')reply({scene:{state:'ongoing',who:run('maid'),parts:[{type:'say',who:run('maid'),to:'player',
      text:'这银子请您留着。'}]},dialogueCheck:'none'});
    else if(!changed)send();
    await drain();
    assert.equal(calls.length,changed?1:2,mode);
    await job;
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('watch()'),[12,3,0,mode==='valid'?2:1,'EVENT_CHOICE',false],mode);
    assert.deepEqual(payments,mode==='valid'?[receipt(1)]:[],mode);
    const line=json('replyLog.map(x=>x[2])');
    if(mode==='valid')assert.ok(line.includes('这银子请您留着。'));
    else{
      assert.match(line.join(''),changed?/原单有变/:/没有新答复/);
      assert.equal(run("replyLog.some(([side])=>side==='npc')"),false);
    }
    run('Game.retry()');
    assert.equal(calls.length,changed?1:2);
  }
});

test('错人回包不能凭早先的话补结选物。原件和玩家行仍可供下一轮核验',async()=>{
  const {run,json,calls,reply,payments}=envoyTalk();
  run(`state.inventory=[{name:'方胜香囊',count:2,kind:'礼物'}];sceneCtx.lines.pop()`);
  const job=run("Game.giftItem(0,'这只香囊请你递给她。')");
  reply({scene:{state:'ongoing',who:run('id'),parts:[{type:'say',who:run('id'),text:'我收下了。'}]},
    itemOutcome:'gifted',dialogueCheck:'action'});
  await drain();
  assert.equal(calls.length,1);
  await job;
  assert.deepEqual(json('errors'),[]);
  assert.deepEqual(json('watch()'),[12,3,0,1,'EVENT_CHOICE',false]);
  assert.deepEqual(json('[!!sceneCtx.giftBusy,sceneCtx.itemSelections.length,sceneCtx.itemSelections[0].item===state.inventory[0],state.inventory[0].count]'),
    [false,1,true,2]);
  assert.deepEqual(payments,[]);
});

test('初封的请求及册命共读本档位号。异称不改品级，反复核表不预抽妃嫔',async()=>{
  const {run,node,calls,payments,reply,receipt}=withInk();
  run(`crRollAll();cr.family=4;Game._courtReady=true;$('#screen-create').classList.add('active');$('#screen-court').classList.add('active');
    const table=defaultCourtTable();
    table.正七品.names=['菡萏'];table.正九品.names=['常在','奉花'];
    Game.readCourt=rank=>{if(rank)openingSeatPlan(table,rank);else validateCourtTable(table);return table};
    const originalRandom=Math.random;
    Math.random=()=>{throw Error('核对品级与名额不应预抽人物')};
    Game.updateOpeningRank();`);
  assert.equal(node('#courtRank').textContent,'');
  assert.equal(node('#courtRank').hidden,true);
  run('table.正七品.cap=0;Game.updateOpeningRank()');
  assert.match(node('#courtRank').textContent,/正七品没有名额/);
  run(`table.正七品.cap=8;$('#courtFamilyStory').value='城南灯坊长大，举目无亲。';Game.updateFamilyStoryCount()`);
  const pending=run('Game.generateOpeningRank()');
  const text=JSON.parse(calls[0].form.messages.at(-1).content);
  assert.equal(text.choices.find(x=>x.grade==='正九品')?.title,'常在');
  assert.equal(text.choices.find(x=>x.grade==='正七品')?.title,'菡萏');
  assert.equal(text.choices.some(x=>x.title==='采女'),false);
  reply({grade:'正九品',title:'妃',family:[]});
  assert.equal(await pending,true);
  assert.match(node('#courtRankResult').textContent,/常在（正九品）/);
  await drain();
  assert.deepEqual(payments,[receipt(0)]);
  run('Game.startWorldGen=()=>{};Game.confirmCreate();Math.random=originalRandom');
  assert.equal(run('Game._createdProtagonist.rank'),'正九品采女');
  assert.equal(run("courtLabel(Game._createdProtagonist.rank,'',{courtTable:Game.openingTable})"),'正九品常在');
});
test('初封等待时改表再复原、改姓名身世、返回、换档或静默改表，旧答不写家谱或扣墨，新稿仍可采用',async()=>{
  for(const edit of [
    "table.正九品.cap=0;Game.updateOpeningRank();Object.assign(table,defaultCourtTable());Game.updateOpeningRank()",
    "table.正九品.names=['贵妃'];Game.updateOpeningRank();Object.assign(table,defaultCourtTable());Game.updateOpeningRank()",
    "cr.name='沈知芷';Game.updateOpeningRank()",
    "$('#courtFamilyStory').value='母亲照看我。';Game.updateFamilyStoryCount()",
    "UI.show=()=>{};Game.backToStart()",
    "cancelInFlight()",
    "table.正九品.names=['奉花']"
  ]){
    const {run,calls,payments,reply,receipt}=withInk();
    run(`crRollAll();cr.name='江洄';Game._courtReady=true;$('#screen-create').classList.add('active');
      const table=defaultCourtTable();Game.readCourt=rank=>{if(rank)openingSeatPlan(table,rank);else validateCourtTable(table);return table};
      $('#courtFamilyStory').value='长在寺里。';Game.updateFamilyStoryCount();`);
    const stale=run('Game.generateOpeningRank()');
    run('const stamp=Game._openingRankRequest;'+edit);
    if(!edit.endsWith("['奉花']"))assert.equal(run('stamp.controller.signal.aborted'),true,edit);
    calls[0].reply({grade:'正九品',family:[]});
    assert.equal(await stale,false,edit);
    assert.equal(run('Game._openingRank'),null,edit);
    assert.deepEqual(payments,[],edit);
    run("$('#screen-create').classList.add('active');$('#courtFamilyStory').value='自幼随行商四处游历。';Game.updateFamilyStoryCount()");
    const fresh=run('Game.generateOpeningRank()');
    reply({grade:'正九品',family:[]});
    assert.equal(await fresh,true,edit);
    assert.equal(run('Game._openingRank.story'),'自幼随行商四处游历。');
    await drain();
    assert.deepEqual(payments,[receipt(1)],edit);
  }
});
test('反复预览候选后按同一种子开局，姓名、人物分配、帝设与抽取序列一致',()=>{
  for(const seed of [247,1129,80903]){
    const runGame=(checks)=>{
      const {run,json}=fixture(seed);
      run('const table=defaultCourtTable();table.正九品.names=["奉花","采女"]');
      for(let i=0;i<checks;i++)run('openingRankChoices(table);openingSeatPlan(table,samplePlayer.rank)');
      return json('(()=>{const s=cleanStart({},table);return [s.time,s.world.emperor,Object.entries(s.npcs).map(([k,n])=>[k,n.name,n.realName,n.rank,n.palace]),Math.random()]})()');
    };
    assert.deepEqual(runGame(3),runGame(0),'抽签种子 '+seed);
  }
});
