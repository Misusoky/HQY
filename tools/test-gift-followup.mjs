import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const boxes=new Map(),get=id=>{
    if(!boxes.has(id))boxes.set(id,{value:'',scrollTop:0,scrollHeight:0,classList:{add(){},remove(){},toggle(){}}});
    return boxes.get(id);
  };
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null,setItem(){}},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`
    state={turn:5,energy:90,time:{year:1,month:2,xun:0},inventory:[],
      protagonist:{name:'闻人令仪',skills:{},attributes:{}},
      npcs:{谢美人:{name:'谢美人',realName:'谢澧兰'},王贵妃:{name:'王贵妃'}},
      relationships:{谢美人:{type:'好感',value:30},王贵妃:{type:'好感',value:10}}};
    const original={name:'《楷书·雪夜》',count:1,src:'墨妙斋',crafted:true};
    const sameTitle={name:original.name,count:1,src:'旧藏',crafted:true};
    state.inventory=[original,sameTitle];
    sceneCtx={who:'谢美人',round:1,lines:[],lastOptions:[],cast:['谢美人','王贵妃']};
    phase='EVENT_CHOICE';
    const messages=[],requests=[],actions=[],checks=[];toast=msg=>messages.push(msg);
    Game.chatBusy=()=>{}; Game.renderSceneOpts=()=>{}; Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false; Game.sceneMeta=()=>{}; Game.sendSceneAct=(_,text)=>Game.recordLine('me',text);
    Game.bubble=(who,_,msg)=>{if(who==='sys')messages.push(msg)};
    Game.sayParts=(parts)=>{for(const q of parts)sceneCtx.lines.push({who:q.type==='say'||q.type==='act'?'npc':q.type,name:q.who||sceneCtx.who,text:q.text,evidence:[q]})};
    UI.markHtml=t=>t; avatarHtml=()=>''; Game.handleCallErr=e=>{globalThis.callError=e.stack};
    syncActionState=()=>{}; UI.updateStatusbar=()=>{};logXunAction=v=>actions.push(v);
    settleAtXun=f=>f(); npcRumorTopics=()=>[];npcRumorPrompt=()=>'';npcDisclosureBrief=()=>''; npcActCue=()=>'';relCue=()=>'';
    storyInk=()=>null;
    callModel=async(msg,opts)=>{
      if(opts.expect!=='dialogueReview'){
        requests.push({msg,opts});
        return JSON.stringify(globalThis.response);
      }
      const data=JSON.parse(opts.messages.at(-1).content);
      checks.push(data);
      const check=globalThis.itemDecision;
      if(data.order)return JSON.stringify({...data.order,quote:data.narrative,...check});
      if(data.taskOrders)return JSON.stringify({taskClosures:check?.taskClosures||[]});
      if(check?.review)return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[],...check.review});
      const selection=data.selections?.at(-1),it=data.items?.find(x=>x.id===selection?.id);
      const proof=check?.status==='withdrawn'?data.rows.findLast(r=>r.type==='player'):data.rows.at(-1);
      const itemTransfers=check&&it?[{sender:'player',recipient:selection.who,item:it.name,id:it.id,
        count:1,line:selection.line,answerLine:proof.line,gift:true,...check}]:[];
      return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers});
    };
  `);
  return {ctx,run,async reply(response,code,decision=null){
    ctx.itemDecision=response===open?{status:'offered'}:decision;
    ctx.response={narrative:'',...(decision?{dialogueCheck:'action'}:{}),scene:{state:'ongoing',who:'谢美人',parts:[]},...response};
    run(code);await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ctx.callError,undefined);
  }};
}
const open={itemOutcome:'gift_retained',giftOfferOpen:true,scene:{state:'ongoing',who:'谢美人',parts:[{type:'say',who:'谢美人',text:'娘娘还未给我一句准信。'}]}};
const accept=(type,who,text,quote=text)=>({
  scene:{state:'ongoing',who:'谢美人',parts:[{type,who,text}]},
  giftFollowup:{status:'accepted',quote,reception:'polite'}
});
test('从物品选中只需一次；真正收进袖中时只结算原件一次、同名另一份保留',async()=>{
  const {reply,run}=fixture();
  await reply(open,"Game.giftItem(0,'拿出这幅字，是送给你的。')");
  assert.equal(run('sceneCtx.pendingGift.item===original'),true);
  assert.equal(run('state.inventory.length'),2);
  await reply(accept('act','谢美人','接了纸，折好收进袖中'),"Game.sceneRound('字你收好，本宫的话就是准信。')",{status:'accepted'});
  assert.match(run('requests[1].msg'),/待收赠礼.*楷书·雪夜/);
  assert.equal(run('requests.length'),2);
  assert.equal(run('state.inventory.length===1 && state.inventory[0]===sameTitle'),true);
  assert.match(run('messages.at(-1)'),/赠礼 · 谢美人收下/);
  await reply(accept('say','谢美人','这幅字我收下了。'),"Game.sceneRound('去吧。')");
  assert.equal(run('state.inventory.length'),1);
  assert.equal(run('actions.filter(x=>x.startsWith(\'赠礼\')).length'),1);
  assert.equal(run('state.relationships.谢美人.value'),31);
});
test('赞字、否定和旁人代答不扣；受礼人明确拒收后也不凭后话扣件',async()=>{
  const {reply,run}=fixture();
  await reply(open,"Game.giftItem(0,'这幅字给你。')");
  for(const p of [
    accept('say','谢美人','娘娘的字真好。'),
    accept('say','谢美人','等明日我再收下。','等明日我再收下'),
    accept('say','谢美人','这幅字我还没有收下。','这幅字我还没有收下'),
    accept('quote','谢美人','这幅字我收下了。'),
    accept('say','王贵妃','这幅字我收下了。')
  ])await reply(p,"Game.sceneRound('你仔细看看。')");
  assert.equal(run('state.inventory.length===2&&!!sceneCtx.pendingGift'),true);
  await reply({scene:{state:'ongoing',who:'谢美人',parts:[{type:'say',who:'谢美人',text:'这份礼我不能收。'}]},giftFollowup:{status:'refused',quote:'这份礼我不能收'}},
    "Game.sceneRound('你收着吧。')",{status:'refused'});
  assert.equal(run('sceneCtx.pendingGift===null'),true);
  assert.equal(run('state.inventory.length'),2);
});

test('玩家明确撤回之后，不再承接待收赠礼',async()=>{
  const {reply,run}=fixture();
  await reply(open,"Game.giftItem(0,'这幅字给你。')");
  await reply({giftFollowup:{status:'withdrawn',quote:'本宫把这幅字收回。'}},"Game.sceneRound('本宫把这幅字收回。')",{status:'withdrawn'});
  assert.equal(run('sceneCtx.pendingGift===null'),true);
  await reply(accept('say','谢美人','娘娘的字，我收下了。'),"Game.sceneRound('你下去吧。')");
  assert.equal(run('state.inventory.length'),2);
  assert.doesNotMatch(run('requests.at(-1).msg'),/待收赠礼/);
});

function proxyFixture(){
  const f=fixture();
  f.run(`
    state.pending=[]; state.protagonist.maids=['晚晴'];
    state.npcs.晚晴={name:'晚晴',rank:'宫女'};
    const report=(entry,decision,options)=>Game.finishProxyGift(entry,{id:entry?.id,target:entry?.proxyGift.target,
      carrier:entry?.proxyGift.carrier,item:entry?.proxyGift.item.name,count:entry?.proxyGift.item.count,...decision},options);
    state.relationships.晚晴={type:'好感',value:17};
    sceneCtx.who='晚晴';sceneCtx.maid=true;sceneCtx.cast=['晚晴'];
    withDeltas=f=>f();longBuffAfterGains=()=>{};chronicleAdd=()=>{};
    UI.actResult=(title,_,rows)=>messages.push([title,...rows].join('｜'));
  `);
  return f;
}
const parcel=(target='谢美人',status='accepted')=>({target,status});
const hand={sender:'player',recipient:'晚晴',id:'I1',item:'《楷书·雪夜》',count:1,gift:true,status:'accepted',
  target:'谢美人',line:'L1',answerLine:'L2'};
const closeCall="Game.requestScene('收场','（结束对话）',undefined,undefined,undefined,true)";
const proxyReply=(status,target,text,itemOutcome='delivery_retained')=>({
  itemOutcome, proxyTransfer:{status,target,quote:text},
  scene:{state:'ongoing',who:'晚晴',parts:[{type:'act',who:'晚晴',text}]}
});
test('代送后来接手：只扣一件，存档保留待复命；确认最终签收才结算收礼人',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('pending','谢美人','她把字拿在掌心，且等吩咐。'),"Game.giftItem(0,'帮我把这幅字送给谢美人。')",parcel('谢美人','offered'));
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('sceneCtx.pendingGift.target'),'谢美人');
  await reply(proxyReply('accepted','谢美人','她将这幅字收进袖中。'),"Game.sceneRound('只说本宫新写的，去吧。')",parcel());
  assert.equal(run('state.inventory.length===1&&state.inventory[0]===sameTitle'),true);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('normalizePending(JSON.parse(JSON.stringify(state.pending)),5)[0].proxyGift.target'),'谢美人');
  assert.equal(run('state.relationships.谢美人.value'),30);
  assert.equal(run('state.relationships.晚晴.value'),17);
  assert.match(run('messages.at(-1)'),/晚晴已接手.*待复命/);
  run("const back=state.pending[0];state.turn=6;");
  assert.equal(run(`report(back,{status:'received',quote:'真的收下了',reception:'warm',narrative:'谢美人没见到，等下旬。'})`),false);
  assert.equal(run('state.relationships.谢美人.value'),30);
  assert.equal(run(`report(back,{status:'received',quote:'谢美人收下了',reception:'warm',narrative:'《楷书·雪夜》谢美人收下了，还说很喜欢。'})`),true);
  assert.equal(run('state.relationships.谢美人.value'),31);
  assert.equal(run('state.relationships.晚晴.value'),17);
  assert.equal(run(`report(back,{status:'received',quote:'谢美人收下了',reception:'warm',narrative:'《楷书·雪夜》谢美人收下了，还说很喜欢。'})`),false);
  assert.equal(run('state.relationships.谢美人.value'),31);
});
test('代送当场接手、拒收退还和目的地不清都不提前算好感',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('accepted','谢美人','她将这幅字收进袖中。','delivered'),"Game.giftItem(0,'劳你把这幅字转送给西偏院。')",parcel('','offered'));
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('state.pending.length'),0);
  await reply(proxyReply('accepted','谢美人','她将此卷放进匣中。','delivered'),"Game.sceneRound('拿给谢美人作礼。')",parcel());
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.inventory.length'),1);
  run("const back=state.pending[0];state.turn=6;");
  assert.equal(run(`report(back,{status:'returned',quote:'没收，奴婢把原物带回',narrative:'谢美人见了《楷书·雪夜》没收，奴婢把原物带回。'})`),true);
  assert.equal(run('state.inventory.length===2&&state.inventory.some(x=>x.src==="墨妙斋"&&x.crafted)'),true);
  assert.equal(run('state.relationships.谢美人.value'),30);
});

test('宫女当场接手可登记，但本人接手的旧消息不能当作收礼人签收',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('accepted','谢美人','晚晴把这幅字收进袖中。','delivered'),"Game.giftItem(0,'帮我把这幅字送给谢美人。')",parcel());
  assert.equal(run('state.inventory.length'),1);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.relationships.谢美人.value'),30);
  run("const back=state.pending[0];state.turn=6;");
  assert.doesNotMatch(run("UI.sheetPendingDetail('proxy-gift-5-1')"),/移出待办/);
  assert.equal(run(`report(back,{status:'received',target:'晚晴',quote:'奴婢收下了',reception:'warm',narrative:'谢美人只看了《楷书·雪夜》，奴婢收下了。'})`),false);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.relationships.谢美人.value'),30);
});

test('再次劝礼后亲口收珠且示好：赠礼当场单独加分，不占交谈好感',async()=>{
  const {reply,run}=fixture();
  run("original.name='南海碎珠'");
  await reply(open,"Game.giftItem(0,'南海碎珠送给你。')");
  await reply(accept('say','谢美人','娘娘这样说，我再推，倒显得拿乔了。我收着，只当沾娘娘的光也好。','我收着，只当沾娘娘的光也好。'),
    "Game.sceneRound('市集上淘的，不值什么，你收着玩。')",{status:'accepted'});
  assert.equal(run('state.relationships.谢美人.value'),31);
  assert.match(run('messages.at(-1)'),/赠礼 · 谢美人收下「南海碎珠」×1｜好感 \+1/);
  assert.equal(run('state.inventory.length'),1);
  run(`const end={dialogueFacts:[{kind:'rapport',action:'garden',result:'cordial',independent:true,
      stage:'done',effective:true,basis:'L1',line:'L2'}],statePatch:{}};
    const garden={who:'谢美人',brief:{kind:'encounter'},lines:[{who:'me',listener:'谢美人',text:'今日天色正好。'},
      {who:'npc',name:'谢美人',text:'正巧同游。'}]};
    bindDialogueEvidence(end,Game.sceneItemReviewRows(garden));reviewedDialoguePayloads.add(end);
    settleGardenRapport(end,garden);
    applyPatch(end.statePatch,new Set(['谢美人']));`);
  assert.equal(run('state.relationships.谢美人.value'),32);
});

test('收场复核早段交办和明确接手，扣原物、建等回音且不重复',async()=>{
  const {reply,run}=proxyFixture();
  run(`state.inventory=[original];
    Game._sceneResolve=()=>{};
    sceneCtx.lines=[{who:'me',listener:'晚晴',text:'请把《楷书·雪夜》递给谢美人。'},{who:'npc',name:'晚晴',text:'好，奴婢这就替娘娘送过去。'},
      ...Array.from({length:15},()=>({who:'npc',name:'晚晴',text:'今儿天气倒好。'}))];`);
  const close=()=>reply({scene:{state:'resolve',who:'晚晴'},taskUpdates:[]},closeCall,{review:{itemTransfers:[hand]}});
  await close();
  assert.match(run('requests.at(-1).msg'),/整场待办审查.*必须返回顶层 taskUpdates/);
  assert.match(run('requests.at(-1).msg'),/请把《楷书·雪夜》递给谢美人/);
  assert.equal(run('state.inventory.length'),0);
  assert.equal(run('state.pending[0].proxyGift.target'),'谢美人');
  assert.equal(run('state.pending[0].work.status'),'waiting');
  assert.equal(run('state.relationships.谢美人.value'),30);
  await close();
  assert.equal(run('state.pending.length'),1);
});

test('收场不能把拒绝、旁人代答、换题后接别的东西当成代送接手',async()=>{
  for(const [i,tail] of [
    [{who:'npc',name:'晚晴',text:'奴婢不便替您递给谢美人。'}],
    [{who:'npc',name:'王贵妃',text:'我收下了。'}],
    [{who:'npc',name:'晚晴',text:'奴婢再想想。'},{who:'me',text:'这盏茶你拿稳。'},{who:'npc',name:'晚晴',text:'（她接过茶盏。）'}],
  ].entries()){
    const {ctx,run,reply}=proxyFixture();ctx.auditTail=tail;
    run(`Game._sceneResolve=()=>{};state.inventory=[original];sceneCtx.lines=[{who:'me',listener:'晚晴',text:'帮我把《楷书·雪夜》递给谢美人。'},...auditTail];`);
    const rejected=[{...hand,status:'refused'},hand,{...hand,item:'茶盏',answerLine:'L4'}][i];
    await reply({scene:{state:'resolve',who:'晚晴'}},closeCall,{review:{itemTransfers:[rejected]}});
    assert.equal(run('state.inventory.length'),1);
    assert.equal(run('state.pending.length'),0);
  }
});

test('收场可引用早段已说的话新建、更新、办结，不接受收场新编的证明',async()=>{
  const {reply,run}=proxyFixture();
  run(`Game._sceneResolve=()=>{};
    state.pending=[
      {id:'done1',t:'归还茶盏',work:{next:'取回茶盏'},dialogueTask:{npc:'晚晴',actor:'npc',scope:'ordinary'}},
      {id:'update1',t:'寻找团扇',work:{next:'找回团扇'},dialogueTask:{npc:'晚晴',actor:'npc',scope:'ordinary'}}];
    sceneCtx.lines=[
      {who:'me',listener:'晚晴',text:'先回两件旧事，还请你去重配钥匙。'},
      {who:'npc',name:'晚晴',text:'奴婢已经把茶盏送回内室了。'},
      {who:'npc',name:'晚晴',text:'团扇找到一半，奴婢明日去库里再找。'},
      {who:'npc',name:'晚晴',text:'奴婢明日去找管事重配钥匙。'}];`);
  await reply({scene:{state:'resolve',who:'晚晴',parts:[{type:'say',who:'晚晴',text:'奴婢明日替您去换马车。'}]},taskUpdates:[
    {op:'done',id:'T2',result:'success',source:'say',speaker:'晚晴',quote:'奴婢已经把茶盏送回内室了。'},
    {op:'update',id:'T1',next:'去库里继续找团扇',actor:'npc',wait:1,source:'say',speaker:'晚晴',quote:'团扇找到一半，奴婢明日去库里再找。'},
    {op:'add',topic:'重配钥匙',next:'找管事重配钥匙',actor:'npc',npc:'晚晴',wait:1,source:'say',speaker:'晚晴',quote:'奴婢明日去找管事重配钥匙。'},
    {op:'add',topic:'换马车',next:'去换马车',actor:'npc',npc:'晚晴',wait:1,source:'say',speaker:'晚晴',quote:'奴婢明日替您去换马车。'},
  ]}, closeCall,{review:{taskUpdates:[
    {op:'done',id:'T2',stage:'done',result:'success',line:'L2'},
    {op:'update',id:'T1',stage:'working',next:'去库里继续找团扇',actor:'npc',line:'L3'},
    {op:'accept',topic:'重配钥匙',scope:'ordinary',nonSilver:true,basis:'L1',line:'L4',wait:1},
    {op:'accept',topic:'换马车',scope:'ordinary',nonSilver:true,basis:'L1',line:'L5',wait:1}
  ],},taskClosures:[{id:'T2',stage:'done',line:'L2'},{id:'T1',stage:'working',line:'L3'}]});
  assert.equal(run("state.pending.some(x=>x.id==='done1')"),false);
  assert.equal(run("state.pending.find(x=>x.id==='update1').work.next"),'去库里继续找团扇');
  assert.equal(run("state.pending.some(x=>x.t==='重配钥匙')"),true);
  assert.equal(run("state.pending.some(x=>x.t==='换马车')"),false);
});

test('收场核对宫女在普通对话里已复命：原待办办结、有实据再加收礼人好感',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('accepted','谢美人','晚晴把这幅字收进袖中。','delivered'),"Game.giftItem(0,'帮我把这幅字送给谢美人。')",parcel());
  run(`Game._sceneResolve=()=>{};state.turn=6;sceneCtx={who:'晚晴',cast:['晚晴'],lines:[]};sceneCtx.lines=[
    {who:'me',listener:'晚晴',text:'上回那幅字送到了吗？'},
    {who:'npc',name:'晚晴',text:'《楷书·雪夜》谢美人收下了，还说很喜欢。'}];`);
  const result={scene:{state:'resolve',who:'晚晴'},taskUpdates:[],proxyReports:[
    {id:'P1',status:'received',quote:'《楷书·雪夜》谢美人收下了，还说很喜欢。',reception:'warm'}]};
  const id=run('state.pending[0].id');
  await reply(result,closeCall,{review:{proxyReports:[{id,carrier:'晚晴',target:'谢美人',item:hand.item,count:1,status:'received',line:'L2'}]}});
  assert.equal(run('checks.at(-1).itemOrders[0].id'),id);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.inventory.length'),1);
  assert.equal(run('state.relationships.谢美人.value'),31);
});

test('晚晴转呈《小楷·雪夜》，原话里补问署名不影响已核准的真实接手',async()=>{
  const {reply,run}=proxyFixture();
  run(`original.name='《小楷·雪夜》';
    state.npcs.皇帝={name:'皇帝'};
    state.npcs.高公公={name:'高公公'};
    state.relationships.皇帝={type:'宠爱',value:55};
    Game.sendSceneAct=(act,note)=>Game.recordLine('me',act+note);
  `);
  await reply({itemOutcome:'delivery_retained',scene:{state:'ongoing',who:'晚晴',parts:[
    {type:'say',who:'晚晴',text:'娘娘这字，奴婢看着不像随手写的。那句「岁岁长相见」，是要陛下瞧见字，还是瞧见这句话？高公公那头，奴婢可以寻时机去。只是这话怎么递，娘娘得先给奴婢一个准。'}]}},
    "Game.giftItem(0,'劳你去找高公公，便说是本宫近日写了幅字想也给陛下看看。')",parcel('皇帝','offered'));
  assert.equal(run('sceneCtx.pendingGift.target'),'皇帝');
  assert.equal(run('state.inventory.includes(original)'),true);
  assert.match(run('sceneCtx.lines.at(-1).text'),/先给奴婢一个准/);
  await reply({scene:{state:'ongoing',who:'晚晴',parts:[
    {type:'act',who:'晚晴',text:'把卷子收入袖中，垂手站定。'},
    {type:'say',who:'晚晴',text:'奴婢记下了。只一样：高公公若问是谁写的，奴婢照实说娘娘，还是含糊些？'}]}},
    "Game.sceneRound('（指尖轻点卷轴）本宫要陛下瞧见的，自然是字里的意思。你只把话递到便好。')",{...parcel('皇帝'),answerLine:'L4'});
  assert.match(run('requests.at(-1).msg'),/只有缺了会改变结果的关键信息/);
  assert.equal(run('state.inventory.includes(original)'),false);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].proxyGift.target'),'皇帝');
  assert.equal(run('state.relationships.皇帝.value'),55);
  assert.match(run("sceneCtx.lines.at(-1).text"),/含糊些|是谁写的/);
  assert.match(run('messages.at(-1)'),/晚晴已接手.*待复命/);
});

test('真实阻碍及纯口信只保留原话，无已交实物凭据不扣卷',async()=>{
  const {run,reply}=proxyFixture();
  const words='陛下这两日不见外人，送到御书房还是等陛下病愈？';
  await reply(proxyReply('pending','皇帝',words),"Game.giftItem(0,'只传口信，卷子留下。')",{review:{itemTransfers:[]}});
  assert.equal(run('sceneCtx.lines.at(-1).text'),words);
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('state.pending.length'),0);
});

test('转呈给皇帝时复命可以用陛下，而不是非要说帝',async()=>{
  const {reply,run}=proxyFixture();
  run("state.npcs.皇帝={name:'皇帝'};state.relationships.皇帝={type:'宠爱',value:55};");
  await reply(proxyReply('accepted','陛下','晚晴把这幅字收入袖中。','delivered'),"Game.giftItem(0,'替本宫把字递给陛下。')",parcel('皇帝'));
  assert.equal(run("report(state.pending[0],{status:'received',quote:'陛下收下了',narrative:'《楷书·雪夜》陛下收下了，说留在案头。'})"),true);
  assert.equal(run('state.pending.length'),0);
});

const qingheReceived='青禾回禀：奴婢携《溪岸图》至御前，陛下亲手接过画卷，言道：“此图甚佳，朕便收下了。”奴婢见陛下神色和悦，方敢退下复命。';

async function riverGift(){
  const f=proxyFixture();
  f.run("state.npcs.皇帝={name:'皇帝'};state.relationships.皇帝={type:'宠爱',value:55};original.name='《溪岸图》';state.npcs.晚晴.name='青禾';");
  await f.reply(proxyReply('accepted','陛下','把画卷收进袖中。','delivered'),"Game.giftItem(0,'替本宫把《溪岸图》转呈陛下。')",parcel('皇帝'));
  f.run('var river=state.pending[0];state.turn=6;');
  return f;
}

test('截图回归：皇帝接卷并说朕便收下了，引用缺称呼也正常办结',async()=>{
  const {ctx,run}=await riverGift();
  ctx.riverReport=qingheReceived;
  assert.equal(run("report(river,{status:'pending',quote:'朕便收下了',narrative:riverReport})"),false);
  assert.equal(run("report(river,{status:'received',quote:'朕便收下了',narrative:riverReport})"),true);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.inventory.some(x=>x.name==='《溪岸图》')"),false);
  assert.equal(run("report(river,{status:'received',narrative:riverReport})"),false);
});

test('旧档已有签收回执才清在途单，单独的叙述不补结、不重扣也不添好感',async()=>{
  const {ctx,run}=await riverGift();
  ctx.riverReport='，皇上亲展画卷，道：“此画朕收下了，青禾回话，心意朕知。”遂命内侍将《溪岸图》收入画库，奴婢亲见画入匣中，方敢回来复命。；'+qingheReceived;
  run("river.work.note=riverReport;river.work.due=8;state.pending=normalizePending(state.pending,state.turn)");
  assert.equal(run('dialogueProxyClosed(state,state.pending[0])'),false);
  run(`const ledger={kind:'item',deliveryId:river.id,carrier:'晚晴',npc:'晚晴',target:'皇帝',
    item:river.proxyGift.item.name,count:1,stage:'done',text:riverReport,turn:6};
    state.dialogueReceipts.push(ledger);
    state.pending=state.pending.filter(x=>!dialogueProxyClosed(state,x));
    state.pending=state.pending.filter(x=>!dialogueProxyClosed(state,x));`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.relationships.皇帝.value'),55);
  assert.equal(run('state.inventory.length'),1);
});

test('仍在等、假设收下、经手人收下或只带回口信，不误办结；原物退回才恢复',async()=>{
  const {ctx,run}=await riverGift();
  for(const note of [
    '奴婢携《溪岸图》到御前，尚未见到陛下。陛下若说收下，奴婢再回来。',
    '奴婢携《溪岸图》至御前，陛下亲展画卷，道：“朕改日再收下。”',
    '青禾携《溪岸图》至御前，陛下不肯收；青禾自己收下了。',
    '《溪岸图》仍在途中，奴婢先把口信带回。'
  ]){
    ctx.riverReport=note;
    assert.equal(run("report(river,{status:'returned',narrative:riverReport})"),false);
    assert.equal(run('state.pending.length'),1);
    assert.equal(run('state.inventory.length'),1);
  }
  ctx.riverReport='奴婢携《溪岸图》至御前，陛下没有收。奴婢已把原物带回。';
  assert.equal(run("report(river,{status:'returned',quote:riverReport,narrative:riverReport})"),true);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.inventory.length'),2);
});

test('复命未核去向仍在途，不顺延；原物确已退回才关单',async()=>{
  const {ctx,run,reply}=await riverGift();
  run("phase='FOCUS_SELECT';UI.closeSheet=()=>{};UI.showBusy=()=>{};UI.hideBusy=()=>{};");
  await reply({narrative:'奴婢携《溪岸图》到御前，尚未见到陛下，下旬再试。',proxyReport:{status:'pending'}},
    "Game.readProxyGift(state.pending[0].id)",{status:'unresolved'});
  assert.equal(run('state.pending[0].work.due'),6);
  assert.equal(run('state.inventory.length'),1);
  await reply({narrative:'奴婢已经把原物《溪岸图》带回。'},
    "Game.readProxyGift(state.pending[0].id)",{status:'returned'});
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.inventory.filter(x=>x.name==="《溪岸图》").length'),1);
  assert.equal(run('state.relationships.皇帝.value'),55);
  assert.equal(run('report(river,{status:"returned"},{finalReply:true})'),false);
  assert.match(run('messages.at(-1)'),/原物退回/);
});

test('合口味的食品实际受赠后另加 1～2，展示、未收、单纯交付不加；普通礼仍加基础分',()=>{
  const {run}=fixture();
  run(`const choice=npcTasteOf(state,'谢美人').values.food;
    const hand=(outcome,{name='名字无关的点心',tasteTags=[choice],cook=true,quality='寻常',...rest}={})=>{
      const it={name,tasteTags,cook,quality,count:1,...rest};state.inventory.push(it);
      Game.recordLine('me','选定原件');
      sceneCtx.lines.push({who:'npc',name:'谢美人',text:'这份我收下了。'});
      const rows=Game.sceneItemReviewRows(sceneCtx),items=Game.sceneItemCandidates(sceneCtx,rows);
      const id=items.find(x=>x.item===it).id;
      const result={sceneItemTransfers:['gifted','delivered'].includes(outcome)?
        [{id,item:name,stage:'done',action:'handover',sender:'player',recipient:'谢美人',gift:outcome==='gifted',
          basis:'L'+(rows.length-1),line:'L'+rows.length}]:[]};
      reviewedDialoguePayloads.add(result);
      Game.settleSceneItemReview(result,sceneCtx,items,rows);};`);
  for(const k of ['show','gift_retained','delivered'])run('hand('+JSON.stringify(k)+')');
  assert.equal(run("relNumOf('谢美人')"),30);
  run("hand('gifted',{name:choice+'酥饼',tasteTags:[],quality:'珍品'});hand('gifted',{cook:false,crafted:true,name:'桂花图·'+choice});");
  assert.equal(run("relNumOf('谢美人')"),32);
  run("hand('gifted')");
  assert.equal(run("relNumOf('谢美人')"),34);
  run("hand('gifted',{quality:'精巧'})");
  assert.equal(run("relNumOf('谢美人')"),37);
  assert.match(run('messages.at(-1)'),/好感 \+3（合口味 \+2）/);
  assert.equal(run("knownNpcTastes(state,'谢美人').length"),0);
  run("relSetNum('谢美人',99);hand('gifted',{quality:'珍品'})");
  assert.equal(run("relNumOf('谢美人')"),100);
});

test('几轮后收礼与代送确认均只在真实收下时给原收礼人偏好加成',async()=>{
  const {reply,run}=fixture();
  run("const taste=npcTasteOf(state,'谢美人').values.food,food='梨花甜点';original.name=food;original.crafted=false;original.cook=true;original.tasteTags=[taste];");
  await reply(open,"Game.giftItem(0,'这份点心送给你。')");
  assert.equal(run("relNumOf('谢美人')"),30);
  await reply(accept('say','谢美人','这份点心我收下了。'),"Game.sceneRound('你收着便好。')",{status:'accepted'});
  assert.equal(run("relNumOf('谢美人')"),32);
  run(`UI.actResult=()=>{};state.pending=[];
    const delivery={t:'送点心',proxyGift:{carrier:'王贵妃',target:'谢美人',item:{name:food,kind:'食物',src:'市集',tasteTags:[taste],quality:'精巧',count:1}}};
    state.pending.push(delivery);`);
  assert.equal(run("Game.finishProxyGift(delivery,{status:'pending',narrative:'只是经手，尚未送达。'})"),false);
  assert.equal(run("relNumOf('谢美人')"),32);
  assert.equal(run("Game.finishProxyGift(delivery,{status:'received',quote:'谢美人收下了',narrative:food+'谢美人收下了。'})"),true);
  assert.equal(run("relNumOf('谢美人')"),35);
  assert.equal(run("relNumOf('王贵妃')"),10);
  assert.equal(run("Game.finishProxyGift(delivery,{status:'received',quote:'谢美人收下了',narrative:food+'谢美人收下了。'})"),false);
  assert.equal(run("relNumOf('谢美人')"),35);
});

test('食盒代送回归：接过并说这就送去，顺口问带不带话，仍只扣一份并挂待复命',async()=>{
  const {reply,run}=proxyFixture();
  run(`original.name='五色清心羹';original.kind='食物';original.count=2;
    Game.sendSceneAct=(act,note)=>Game.recordLine('me',act+note);`);
  await reply({itemOutcome:'delivery_retained',scene:{state:'ongoing',who:'晚晴',parts:[
    {type:'say',who:'晚晴',text:'（双手接过，揭盖看了一眼便合上）哎，奴婢这就送去。娘娘可要带句话？'}
  ]}},"Game.giftItem(0,'（拿出「五色清心羹」）劳你把这盒羹送给谢美人。')",parcel());
  assert.equal(run('original.count'),1);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].proxyGift.target'),'谢美人');
  assert.equal(run('state.pending[0].work.status'),'waiting');
  assert.equal(run('state.relationships.谢美人.value'),30);
  assert.doesNotMatch(run('messages.join(" ")'),/仍留在行囊/);
  await reply({scene:{state:'ongoing',who:'晚晴',parts:[
    {type:'say',who:'晚晴',text:'（把食盒提稳）奴婢这就去。'}
  ]}},"Game.sceneRound('就说本宫盼她趁热用。')");
  await reply({scene:{state:'ongoing',who:'晚晴',parts:[{type:'say',who:'晚晴',text:'奴婢明白。'}]}},
    "Game.sceneRound('去吧。')",{...parcel(),answerLine:'L2'});
  assert.equal(run('original.count'),1);
  assert.equal(run('state.pending.length'),1);
});

test('食盒只揭盖看、试探要不要送或有条件才送，都不能代扣',async()=>{
  for(const line of ['（双手接过，揭盖看了一眼便合上）娘娘可要奴婢这就送去？',
    '若贵人肯收，奴婢这就送去。娘娘可要带句话？',
    '奴婢这就送去。等等，奴婢不敢替娘娘送，原物奉还。']){
    const {run,reply}=proxyFixture();
    await reply(proxyReply('pending','谢美人',line),"Game.giftItem(0,'把食盒递给谢美人。')",{review:{itemTransfers:[]}});
    assert.equal(run('state.inventory.length'),2);
    assert.equal(run('state.pending.length'),0);
  }
});

test('仅旁人收下而字段误写 gifted 不扣物、不奖原对象，不重发物品请求',async()=>{
  const {run,reply}=fixture();
  await reply({itemOutcome:'gifted',scene:{who:'王贵妃',parts:[{type:'say',who:'王贵妃',text:'本宫收下了。'}]},
    statePatch:{'relationships.谢美人.value':80}},"Game.giftItem(0,'这幅字送给你。')");
  assert.equal(run('state.inventory[0]===original&&original.count===1'),true);
  assert.equal(run("relNumOf('谢美人')"),30);
  assert.equal(run('requests.length'),1);
});

test('南枝先收粉蒸鸭后收酸梅凉糕：同旬两件各加基础好感，合口味另加并计入赠礼合计',async()=>{
  const {reply,run}=fixture();
  run(`state.servantIds=['南枝'];state.npcs['南枝']={name:'南枝',servant:{status:'当差'}};
    state.relationships['南枝']={type:'好感',value:30};
    const n=npcTasteOf(state,'南枝');n.values.food='甜口';n.discovered.push('food');
    sceneCtx.who='南枝';sceneCtx.cast=['南枝'];sceneCtx.maid=true;
    state.inventory=[
      {name:'荷叶粉蒸鸭',kind:'食物',cook:true,count:1,quality:'寻常',tasteTags:['咸鲜']},
      {name:'酸梅凉糕',kind:'食物',cook:true,count:1,quality:'寻常',tasteTags:[],traits:['酸甜味','清凉']}
    ];`);
  const acceptGift=(name,text,reception)=>({itemOutcome:'gifted',giftReception:reception,
    scene:{state:'ongoing',who:'南枝',parts:[{type:'act',who:'南枝',text:'她捧稳了'+name},{type:'say',who:'南枝',text}]}});
  await reply(acceptGift('荷叶粉蒸鸭','小主待奴婢这样好，这份奴婢收下了。','warm'),"Game.giftItem(0,'这粉蒸鸭赏你了。')",{status:'accepted'});
  assert.equal(run("relNumOf('南枝')"),31);
  assert.equal(run("state.npcs['南枝'].giftFavorTurn"),5);
  await reply(acceptGift('酸梅凉糕','酸梅凉糕……奴婢正馋这个呢。','polite'),"phase='EVENT_CHOICE';Game.giftItem(0,'这个也赏你。')",{status:'accepted'});
  assert.equal(run("relNumOf('南枝')"),33);
  assert.equal(run('state.inventory.length'),0);
  assert.match(run('messages.at(-1)'),/南枝.*酸梅凉糕.*好感 \+2（合口味 \+1）/);
  assert.equal(run("sceneCtx.gifts.reduce((n,g)=>n+g.delta,0)"),3);
  assert.equal(run("npcTasteFoodMatches({kind:'食物',tasteTags:['甜口']},'酸甜')"),false);
  assert.equal(run("npcTasteFoodMatches({cook:true,dark:true,traits:['酸甜']},'甜口')"),false);
});

test('柳姑姑先推辞两轮，再接过食盒说「老奴就领了」，漏报也只扣一份',async()=>{
  const {reply,run}=fixture();
  run(`original.name='笋尖糟鹅';original.count=2;original.crafted=false;original.cook=true;
    original.tasteTags=[npcTasteOf(state,'谢美人').values.food];
    state.npcs.谢美人.realName='柳姑姑';`);
  const reaction=text=>({scene:{state:'ongoing',who:'谢美人',parts:[{type:'say',who:'谢美人',text}]}});
  await reply({...reaction('小主客气，老奴不敢收。'),itemOutcome:'gift_retained',giftOfferOpen:false},
    "Game.giftItem(0,'这份笋尖糟鹅是赏给姑姑的。')",{status:'offered'});
  assert.equal(run('sceneCtx.pendingGift.item===original&&original.count===2'),true);
  await reply({...reaction('这怎么好意思，老奴实在不敢收。'),giftFollowup:{status:'refused',quote:'老奴实在不敢收。'}},
    "Game.sceneRound('不过一份吃食，姑姑不用推。')",{status:'offered'});
  assert.equal(run('sceneCtx.pendingGift.item===original&&original.count===2'),true);
  const received='（柳姑姑看他一眼，这才伸手把食盒接过去，掀开一角嗅了嗅）既这么说，老奴就领了。小主往后有什么差事，只管吩咐，老奴嘴严，手也稳。';
  await reply(reaction(received),"Game.sceneRound('姑姑说得对，重油重盐确实不惯。那这笋尖糟鹅正合您口味。')",{status:'accepted'});
  assert.equal(run('sceneCtx.pendingGift===null&&original.count===1'),true);
  assert.equal(run("relNumOf('谢美人')"),32);
  assert.match(run('messages.at(-1)'),/赠礼 · .*收下「笋尖糟鹅」/);
  await reply(reaction(received),"Game.sceneRound('姑姑且用着。')");
  assert.equal(run('original.count'),1);
  assert.equal(run('sceneCtx.gifts.length'),1);
});

test('普通续话没回报时，不把旁人代答、反问、暂看或接别的物件认作收礼',async()=>{
  for(const [who,text,choice] of [
    ['王贵妃','这幅字，我收下了。','这幅字你就收着吧。'],
    ['谢美人','娘娘是要我收下了？','这幅字你就收着吧。'],
    ['谢美人','若娘娘准了，我就收下了。','这幅字你就收着吧。'],
    ['谢美人','（她把字接过去，看了一眼）这字写得好。','这幅字你先看看。'],
    ['谢美人','这盒我收下了。','另一件是给你的绿豆糕，《楷书·雪夜》先等等。'],
  ]){
    const {reply,run}=fixture();
    run("state.inventory.push({name:'绿豆糕',count:1,cook:true})");
    await reply(open,"Game.giftItem(0,'这幅字给你。')");
    await reply({scene:{state:'ongoing',who:'谢美人',parts:[{type:'say',who,text}]}},
      'Game.sceneRound('+JSON.stringify(choice)+')');
    assert.equal(run('original.count'),1,text);
    assert.equal(run('sceneCtx.gifts?.length||0'),0,text);
  }
});

test('玩家本人撤礼核实后即关原提议，之后不误扣',async()=>{
  const {reply,run}=fixture();
  await reply(open,"Game.giftItem(0,'这幅字给你。')");
  await reply({scene:{state:'ongoing',who:'谢美人',parts:[{type:'say',who:'谢美人',text:'我收下了。'}]}},
    "Game.sceneRound('（我把这幅字收回）这份先不送了。')",{status:'withdrawn'});
  assert.equal(run('sceneCtx.pendingGift===null&&original.count===1'),true);
});

test('收场可补核已演接手，收场新写的台词不能作为证据',async()=>{
  const {reply,run}=fixture();
  run(`original.name='笋尖糟鹅';original.crafted=false;original.cook=true;
    Game.recordSceneActivity=()=>{};Game._sceneResolve=()=>{};finalize=()=>{};`);
  await reply(open,"Game.giftItem(0,'这份给你。')");
  run(`sceneCtx.lines.push({who:'me',text:'笋尖糟鹅也合你的口味。'},{who:'me',text:'（结束对话）'});`);
  await reply({scene:{state:'resolve',who:'谢美人',parts:[{type:'say',who:'谢美人',
    text:'（她伸手把食盒接过去）既这么说，老奴就领了。'}]}},
  closeCall,{status:'accepted',answerLine:'L5'});
  assert.equal(run('state.inventory.length'),2);
  run("sceneCtx.lines.push({who:'npc',name:'谢美人',text:'她伸手把食盒接过去。'})");
  await reply({scene:{state:'resolve',who:'谢美人'}},closeCall,{status:'accepted',answerLine:'L5'});
  assert.equal(run('state.inventory.length===1&&state.inventory[0]===sameTitle'),true);
  assert.match(run('messages.join(" ")'),/赠礼 · .*收下「笋尖糟鹅」/);
});
test('截图对照：春韶已收松子酥，合口味绕过同旬基础分限制',async()=>{
 const check=async(food,amount)=>{
 const {run,reply}=fixture();
 run(`state.servantIds=['春韶'];state.npcs['春韶']={name:'春韶',servant:{status:'当差'},giftFavorTurn:5};
 state.relationships['春韶']={type:'好感',value:30};
 npcTasteOf(state,'春韶').values.food=${JSON.stringify(food)};
 sceneCtx.who='春韶';sceneCtx.maid=true;sceneCtx.cast=['春韶'];
 state.inventory=[{name:'松子酥',kind:'食物',src:'市集',count:1,quality:'精巧'}];`);
 await reply({itemOutcome:'gifted',giftReception:'polite',scene:{state:'ongoing',who:'春韶',parts:[{type:'say',who:'春韶',text:'奴婢收下了，也不知这家做的是什么风味。'}]}},"Game.giftItem(0,'这个松子酥赏给你。')",{status:'accepted'});
 assert.equal(run('state.inventory.length'),0);
 assert.equal(run("relNumOf('春韶')"),30+amount);
 assert.equal(run("sceneCtx.gifts[0].delta"),amount);
 };
 await check('酥脆',3);
 await check('甜口',1);
});
