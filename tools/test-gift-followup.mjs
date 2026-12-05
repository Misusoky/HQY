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
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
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
    const messages=[],requests=[],actions=[];
    Game.chatBusy=()=>{}; Game.renderSceneOpts=()=>{}; Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false; Game.sceneMeta=()=>{}; Game.sendSceneAct=()=>{};
    Game.bubble=(who,_,msg)=>{if(who==='sys')messages.push(msg)};
    Game.sayParts=(parts)=>{for(const q of parts)sceneCtx.lines.push({who:q.type==='say'||q.type==='act'?'npc':q.type,name:q.who||sceneCtx.who,text:q.text})};
    UI.markHtml=t=>t; avatarHtml=()=>''; Game.handleCallErr=e=>{globalThis.callError=e.stack};
    syncActionState=()=>{}; UI.updateStatusbar=()=>{};logXunAction=v=>actions.push(v);
    settleAtXun=f=>f(); npcRumorTopics=()=>[];npcRumorPrompt=()=>'';npcDisclosureBrief=()=>''; npcActCue=()=>'';relCue=()=>'';
    callModel=(msg,opts)=>{requests.push({msg,opts});return Promise.resolve(JSON.stringify(globalThis.response));};
  `);
  return {ctx,run,async reply(response,code){
    ctx.response={narrative:'',scene:{state:'ongoing',who:'谢美人',parts:[]},...response};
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
  await reply(accept('act','谢美人','接了纸，折好收进袖中'),"Game.sceneRound('字你收好，本宫的话就是准信。')");
  assert.match(run('requests[1].msg'),/待收赠礼.*楷书·雪夜/);
  assert.equal(run('requests.length'),2);
  assert.equal(run('state.inventory.length===1 && state.inventory[0]===sameTitle'),true);
  assert.match(run('messages.at(-1)'),/赠礼 · 收下/);
  await reply(accept('say','谢美人','这幅字我收下了。'),"Game.sceneRound('去吧。')");
  assert.equal(run('state.inventory.length'),1);
  assert.equal(run('actions.filter(x=>x.startsWith(\'赠礼\')).length'),1);
  assert.equal(run('state.relationships.谢美人.value'),30);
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
    "Game.sceneRound('你收着吧。')");
  assert.equal(run('sceneCtx.pendingGift===null'),true);
  assert.equal(run('state.inventory.length'),2);
});

test('玩家明确撤回之后，不再承接待收赠礼',async()=>{
  const {reply,run}=fixture();
  await reply(open,"Game.giftItem(0,'这幅字给你。')");
  await reply({giftFollowup:{status:'withdrawn',quote:'本宫把这幅字收回。'}},"Game.sceneRound('本宫把这幅字收回。')");
  assert.equal(run('sceneCtx.pendingGift===null'),true);
  await reply(accept('say','谢美人','娘娘的字，我收下了。'),"Game.sceneRound('你下去吧。')");
  assert.equal(run('state.inventory.length'),2);
  assert.doesNotMatch(run('requests.at(-1).msg'),/待收赠礼/);
});

function proxyFixture(){
  const f=fixture();
  f.run(`
    state.pending=[]; state.protagonist.maids=['晚晴'];
    state.npcs.晚晴={name:'晚晴'};
    state.relationships.晚晴={type:'好感',value:17};
    sceneCtx.who='晚晴';sceneCtx.maid=true;sceneCtx.cast=['晚晴'];
    withDeltas=f=>f();longBuffAfterGains=()=>{};chronicleAdd=()=>{};
    UI.actResult=(title,_,rows)=>messages.push([title,...rows].join('｜'));
  `);
  return f;
}
const proxyReply=(status,target,text,itemOutcome='delivery_retained')=>({
  itemOutcome, proxyTransfer:{status,target,quote:text},
  scene:{state:'ongoing',who:'晚晴',parts:[{type:'act',who:'晚晴',text}]}
});
test('代送后来接手：只扣一件，存档保留待复命；确认最终签收才结算收礼人',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('pending','谢美人','她把字拿在掌心，且等吩咐。'),"Game.giftItem(0,'帮我把这幅字送给谢美人。')");
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('sceneCtx.pendingGift.target'),'谢美人');
  await reply(proxyReply('accepted','谢美人','她将这幅字收进袖中。'),"Game.sceneRound('只说本宫新写的，去吧。')");
  assert.equal(run('state.inventory.length===1&&state.inventory[0]===sameTitle'),true);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('normalizePending(JSON.parse(JSON.stringify(state.pending)),5)[0].proxyGift.target'),'谢美人');
  assert.equal(run('state.relationships.谢美人.value'),30);
  assert.equal(run('state.relationships.晚晴.value'),17);
  assert.match(run('messages.at(-1)'),/晚晴已接手.*待复命/);
  run("const back=state.pending[0];state.turn=6;");
  assert.equal(run(`Game.finishProxyGift(back,{status:'received',quote:'真的收下了',reception:'warm',narrative:'谢美人没见到，等下旬。'})`),false);
  assert.equal(run('state.relationships.谢美人.value'),30);
  assert.equal(run(`Game.finishProxyGift(back,{status:'received',quote:'谢美人收下了',reception:'warm',narrative:'《楷书·雪夜》谢美人收下了，还说很喜欢。'})`),true);
  assert.equal(run('state.relationships.谢美人.value'),31);
  assert.equal(run('state.relationships.晚晴.value'),17);
  assert.equal(run(`Game.finishProxyGift(back,{status:'received',quote:'谢美人收下了',reception:'warm',narrative:'《楷书·雪夜》谢美人收下了，还说很喜欢。'})`),false);
  assert.equal(run('state.relationships.谢美人.value'),31);
});
test('代送当场接手、拒收退还和目的地不清都不提前算好感',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('accepted','谢美人','她将这幅字收进袖中。','delivered'),"Game.giftItem(0,'劳你把这幅字转送给西偏院。')");
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('state.pending.length'),0);
  await reply(proxyReply('accepted','谢美人','她将此卷放进匣中。','delivered'),"Game.sceneRound('拿给谢美人作礼。')");
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.inventory.length'),1);
  run("const back=state.pending[0];state.turn=6;");
  assert.equal(run(`Game.finishProxyGift(back,{status:'returned',quote:'没收，奴婢把原物带回',narrative:'谢美人见了《楷书·雪夜》没收，奴婢把原物带回。'})`),true);
  assert.equal(run('state.inventory.length===2&&state.inventory.some(x=>x.src==="墨妙斋"&&x.crafted)'),true);
  assert.equal(run('state.relationships.谢美人.value'),30);
});

test('宫女当场接手可登记，但本人接手的旧消息不能当作收礼人签收',async()=>{
  const {reply,run}=proxyFixture();
  await reply(proxyReply('accepted','谢美人','晚晴把这幅字收进袖中。','delivered'),"Game.giftItem(0,'帮我把这幅字送给谢美人。')");
  assert.equal(run('state.inventory.length'),1);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.relationships.谢美人.value'),30);
  run("const back=state.pending[0];state.turn=6;");
  assert.doesNotMatch(run("UI.sheetPendingDetail('proxy-gift-5-1')"),/移出待办/);
  assert.equal(run(`Game.finishProxyGift(back,{status:'received',quote:'奴婢收下了',reception:'warm',narrative:'谢美人只看了《楷书·雪夜》，奴婢收下了。'})`),false);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.relationships.谢美人.value'),30);
});

test('再次劝礼后亲口收珠且示好：赠礼当场单独加分，不占交谈好感',async()=>{
  const {reply,run}=fixture();
  run("original.name='南海碎珠'");
  await reply(open,"Game.giftItem(0,'南海碎珠送给你。')");
  await reply(accept('say','谢美人','娘娘这样说，我再推，倒显得拿乔了。我收着，只当沾娘娘的光也好。','我收着，只当沾娘娘的光也好。'),
    "Game.sceneRound('市集上淘的，不值什么，你收着玩。')");
  assert.equal(run('state.relationships.谢美人.value'),31);
  assert.match(run('messages.at(-1)'),/赠礼 · 收下「南海碎珠」｜谢美人 好感 \+1/);
  assert.equal(run('state.inventory.length'),1);
  run(`const end={gardenRapport:'cordial',statePatch:{}};
    settleGardenRapport(end,{who:'谢美人',brief:{kind:'encounter'},lines:[{who:'me',text:'今日天色正好。'}]});
    applyPatch(end.statePatch,new Set(['谢美人']));`);
  assert.equal(run('state.relationships.谢美人.value'),32);
});
