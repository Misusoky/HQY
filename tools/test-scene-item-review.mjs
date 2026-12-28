import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
 const node={textContent:'',classList:{add(){},remove(){}}};
 const c=vm.createContext({console,window:{addEventListener(){}},document:{querySelector:()=>node,addEventListener(){},documentElement:{dataset:{}}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
 for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
 const run=s=>vm.runInContext(s,c);
 run(`state={turn:33,time:{year:2,month:9,xun:'上旬'},energy:100,npcs:{皇帝:{name:'皇帝',rank:'皇帝'},王贵妃:{name:'王贵妃',rank:'贵妃'}},relationships:{},
  protagonist:{rank:'皇后'},inventory:[{name:'栖鹤寒香品',category:'香',count:2}],pending:[],plots:[]};
  const item=state.inventory[0];sceneCtx={who:'皇帝',lines:[],gifts:[]};var notices=[];
  Game.bubble=(_k,_n,t)=>notices.push(t);syncActionState=()=>{};UI.updateStatusbar=()=>{};UI.flashDeltas=()=>{};logXunAction=()=>{};
  const accepted=(recipient='皇帝',line='L1',answerLine='L2',gift=false)=>({
     id:'I1',sender:'player',recipient,item:item.name,count:1,gift,line,answerLine,status:'accepted'
  });
  const audit=(p,facts=[])=>{
     const rows=Game.sceneItemReviewRows(sceneCtx);
     const items=Game.sceneItemCandidates(sceneCtx,rows).map(r=>({id:r.id,name:r.item.name}));
     const review=reviewedItems(facts,{items,offers:[],selections:[]},rows);
     p.sceneItemTransfers=review.outgoing;p.sceneItemOffers=review.offers;
     reviewedDialoguePayloads.add(p);
     return Game.settleSceneItemReview(p,sceneCtx,Game.sceneItemCandidates(sceneCtx,rows),rows);};
 `);
 return run;
}

test('普通来访中 NPC 明确带走上旬合的香，不点物品也扣一件，不能重复扣',()=>{
 const run=fixture();
 run(`sceneCtx.lines=[{who:'me',listener:sceneCtx.who,text:'这盒栖鹤寒香品是我上旬合的。'},
  {who:'npc',name:'皇帝',text:'（将栖鹤寒香品收进袖中）朕回去试试。'}];
  const payload={statePatch:{'inventory.add':[{name:item.name,count:-1},{name:item.name,count:1},{name:'别的赏物',count:1}]}};
  audit(payload,[accepted()]);audit(payload,[accepted()]);`);
 assert.equal(run('item.count'),1);
 assert.equal(run('notices.length'),1);
 assert.match(run('notices[0]'),/栖鹤寒香品.*×1/);
 assert.equal(run("payload.statePatch['inventory.add'].length"),1);
});
test('逐字材料指代可靠才补结算；收场捏造原话或指错人没有效果',()=>{
 for(const [who,part,expected] of [
  ['皇帝','把这盒香收进袖中',1],['王贵妃','把这盒香收进袖中',2],['皇帝','这香已交到宫外',2],
 ]){
  const run=fixture();
  run(`sceneCtx.lines=[{who:'me',listener:sceneCtx.who,text:'栖鹤寒香品是我上旬亲手合的。'},{who:'npc',name:'皇帝',text:'（把这盒香收进袖中）'}];
    audit({},[{...accepted(${JSON.stringify(who)}),quote:${JSON.stringify(part)}}]);`);
  assert.equal(run('item.count'),expected);
 }
});
test('只是展示、未收、日后才带、已经递回、旁白给主控、代送或同名物品不误扣',()=>{
 const cases=[
  `[{who:'npc',name:'皇帝',text:'（拿起栖鹤寒香品闻了闻）'}]`,
  `[{who:'npc',name:'皇帝',text:'这盒栖鹤寒香品朕还没收下。'}]`,
  `[{who:'npc',name:'皇帝',text:'下旬朕再带走栖鹤寒香品。'}]`,
  `[{who:'narr',text:'皇帝没有拿走栖鹤寒香品。'}]`,
  `[{who:'npc',name:'皇帝',text:'（把栖鹤寒香品收进袖中）'},{who:'npc',name:'皇帝',text:'（又递回你手上）'}]`,
  `[{who:'npc',name:'皇帝',text:'（把栖鹤寒香品收进袖中）'},{who:'npc',name:'皇帝',text:'（又把这盒香递回你手上）'}]`,
  `[{who:'narr',text:'皇帝把栖鹤寒香品递给你，你收好。'}]`,
  `[{who:'quote',name:'皇帝',text:'皇帝带走了栖鹤寒香品。'}]`,
 ];
 for(const lines of cases){
  const run=fixture();run(`sceneCtx.lines=${lines};audit({});`);
  assert.equal(run('item.count'),2,lines);
 }
 const run=fixture();
 run(`sceneCtx.pendingGift={proxy:true,item};sceneCtx.lines=[{who:'npc',name:'皇帝',text:'（拿走栖鹤寒香品）'}];audit({});`);
 assert.equal(run('item.count'),2);
 run("sceneCtx.pendingGift=null;state.inventory.push({...item,note:'同名另件'});audit({})");
 assert.equal(run('item.count'),2);
});
test('自由对白收场一次独立复核待办和物品，对证及调查不替玩家选交物',async()=>{
 for(const mode of ['visit','investigation','supplyHearing']){
  const run=fixture();
  const body=`sceneCtx.lines=[{who:'me',listener:sceneCtx.who,text:'这盒栖鹤寒香品留给陛下。'},{who:'npc',name:'皇帝',text:'（皇帝把栖鹤寒香品收进袖中）'}];
   sceneCtx.${mode}=true; var sent=[],hooks=[];
   Game.chatBusy=()=>{};storyInk=()=>null;
   Game.dialogueTaskResult=()=>hooks.push('待办');Game._sceneResolve=()=>hooks.push('结果');
   buildSettleMessages=msg=>[{role:'user',content:msg}];talkFactionPrompt=()=>'';guardExitedStory=p=>p;
   callModel=(msg,opts)=>{sent.push({msg,opts}); return Promise.resolve(JSON.stringify(opts.expect==='dialogueReview'
     ?{dialogueFacts:[],dialogueGifts:[],taskUpdates:[],itemTransfers:[accepted()]}
     :{narrative:'那人告辞。',scene:{state:'resolve',who:'皇帝'},taskUpdates:[]}));};
   Game.requestScene('收场','（结束对话）',undefined,undefined,undefined,true);`;
  run(body);await new Promise(r=>setImmediate(r));
  assert.equal(run('sent.length'),mode==='visit'?2:1);
  if(mode==='visit'){
    assert.match(run('sent[0].msg'),/全场物品复核/);
    assert.match(run('sent[0].msg'),/整场待办审查/);
  }else{
    assert.doesNotMatch(run('sent[0].msg'),/全场物品复核|整场待办审查|栖鹤寒香品/);
  }
  assert.equal(run('item.count'),mode==='visit'?1:2);
  if(mode==='visit')assert.equal(run("sent[1].opts.expect"),'dialogueReview');
  assert.equal(run('hooks.join("、")'),mode==='visit'?'待办、结果':'结果');
 }
});

test('新合的香可由明确的近期指代定位，泛说一盒香不猜物品',()=>{
 const run=fixture();
 run(`state.craft={lastItem:{turn:32,name:item.name}};
   sceneCtx.lines=[{who:'me',listener:sceneCtx.who,text:'陛下闻闻这盒香。'},{who:'npc',name:'皇帝',text:'（把这盒香收进袖中）'}];
   audit({});`);
 assert.equal(run('item.count'),2);
 run(`sceneCtx.lines[0].text='这盒是上旬亲手合的香。';audit({},[accepted()]);`);
 assert.equal(run('item.count'),1);
});

test('马贵人收香篆与许诺木片独立结算：快进赠礼 +2、拒绝虚构玩家任务、回礼只到账一次',()=>{
 const run=fixture();
 run(`state.fastPace=true;state.time.fastMonth=true;state.protagonist.attributes={体质:60};
  state.npcs['马常在']={name:'马常在',realName:'马红绡',rank:'正五品·贵人',lifeArc:{rankChanged:true},known:true};
  state.relationships['马常在']={type:'好感',value:20};
  Object.assign(item,{name:'云岫香篆',count:1});sceneCtx.who='马常在';
  sceneCtx.lines=[
   {who:'me',listener:sceneCtx.who,text:'给你拿去用的。莫嫌弃。'},
   {who:'npc',name:'马贵人',text:'（她接了香篆，在手里掂了掂）娘娘赏的，我哪敢嫌。只是白拿人的东西，我心里不踏实。回头我磨块好木片，给娘娘送去。'},
   {who:'me',listener:sceneCtx.who,text:'那本宫便等着你的木片。'},
   {who:'npc',name:'马贵人',text:'（她笑出声，把香篆揣进袖里）木片磨得糙，娘娘别嫌。'}
  ];
  const stale={id:'dialogue-gift-old',t:'香篆赠马贵人',dialogueGift:dialogueGiftRecord('马常在','give',item.name),work:{next:'备齐交物'}};
  state.pending=[stale];
  const review=Game.dialogueReviewRows(sceneCtx);
  const fp={dialogueGifts:[{direction:'receive',item:'木片',npc:'马常在',stage:'promised',asset:'item',effective:true,line:'L3',wait:1}],taskUpdates:[{op:'add',topic:'香篆赠马贵人',actor:'player',npc:'马常在',next:'已收下，无需再送',
    source:'say',speaker:'马贵人',quote:'娘娘赏的，我哪敢嫌。'}]};
  audit(fp,[accepted('马常在','L1','L2',true)]);Game.dialogueTaskResult(fp,[],'',sceneCtx,{review});audit(fp,[accepted('马常在','L1','L2',true)]);Game.dialogueTaskResult(fp,[],'',sceneCtx,{review});
 `);
 assert.equal(run('state.inventory.includes(item)'),false);
 assert.equal(run("relNumOf('马常在')"),22);
 assert.match(run('notices.join("；")'),/赠礼.*香篆.*好感 \+2/);
 assert.equal(run('state.pending.length'),1);
 assert.equal(run('state.pending[0].dialogueGift.direction'),'receive');
 assert.equal(run('state.pending[0].work.due'),34);
 run('state.turn=34;dialogueGiftArrivalTick();dialogueGiftArrivalTick()');
 assert.equal(run("state.inventory.some(i=>i.name==='木片')"),false);
 assert.match(run('dialogueGiftAnswer(state,state.pending[0],true)'),/已收下/);
 assert.equal(run("state.inventory.find(i=>i.name==='木片').count"),1);
 assert.equal(run('state.pending.length'),0);
});
test('几轮之后由同一人明确把那盒香退还，不扣物也不当礼',()=>{
 const run=fixture();
 run(`sceneCtx.lines=[{who:'me',listener:sceneCtx.who,text:'这盒栖鹤寒香品送给陛下。'},
  {who:'npc',name:'皇帝',text:'（将栖鹤寒香品收进袖中）'}, {who:'me',listener:sceneCtx.who,text:'已经晚了。'},
  {who:'npc',name:'皇帝',text:'去看看外面可有雨。'}, {who:'narr',text:'外头灯灭了。'},
  {who:'npc',name:'皇帝',text:'（又把那盒香递回你手上）'}];audit({});`);
 assert.equal(run('item.count'),2);
 assert.equal(run('notices.length'),0);
});
test('快进结算卡显示入账差额而非模型原数，保留物品份数和封顶实际值',()=>{
 const run=fixture();
 run(`state.fastPace=true;state.relationships['王贵妃']={type:'好感',value:92};
  state.protagonist.attributes={忌惮:98};state.protagonist.silver=70;state.protagonist.skills={琴:21};
  const old=statSnapshot();relSetNum('王贵妃',100);state.protagonist.attributes.忌惮=99;state.protagonist.skills.琴=25;
  const ch=settledPaceChanges(['王贵妃 好感 +4','忌惮 +2','琴 +2','银两 +2','松烟墨 +1 份'],old);`);
 assert.equal(run('ch.join("/")'),'王贵妃 好感 +8/忌惮 +1/琴 +4/松烟墨 +1 份');
});

test('旁白明示同一持有人晚些归还，最终不扣；承诺、旁人归还、指代歧义不冲账',()=>{
 for(const [text,alt,stage,expected] of [
   ['皇帝末了把那盒香递回你手上。','','retained',2],
   ['皇帝正要把那盒香递回你手上。','','accepted',1],
   ['王贵妃把那盒香递回你手上。','','accepted',1],
   ['皇帝把那盒香递回你手上。','秋桂香丸','accepted',1],
   ['皇帝把栖鹤寒香品递回你手上。','秋桂香丸','retained',2]
 ]){
   const run=fixture();
   run(`const alt=${JSON.stringify(alt)};if(alt)state.inventory.push({name:alt,category:'香',count:1});
      sceneCtx.lines=[{who:'me',listener:'皇帝',text:'这盒栖鹤寒香品送给陛下。'},{who:'npc',name:'皇帝',text:'（将栖鹤寒香品收进袖中）'},
       {who:'me',listener:sceneCtx.who,text:'外面如何？'+(alt?'另外，这有一盒'+alt+'。':'')},
       {who:'npc',name:'皇帝',text:'风比先前紧。'},{who:'me',listener:sceneCtx.who,text:'那再坐一会。'},
       {who:'npc',name:'王贵妃',text:'我去掩门。'},
       {who:'narr',text:${JSON.stringify(text)}}];
      var patch={statePatch:{'inventory.add':[{name:item.name,count:1}]}};audit(patch,${JSON.stringify(stage)}==='accepted'?[accepted()]:[]);guardDialoguePatch(patch,sceneCtx);`);
   assert.equal(run('item.count'),expected,text);
   assert.equal(run("patch.statePatch['inventory.add'].length"),0,text);
 }
});

test('归还以后若再次明确带走，仍以最后一次转手为准',()=>{
 const run=fixture();
 run(`sceneCtx.lines=[{who:'me',listener:'皇帝',text:'这盒栖鹤寒香品送给陛下。'},{who:'npc',name:'皇帝',text:'（将栖鹤寒香品收进袖中）'},
   {who:'npc',name:'皇帝',text:'（将它递回你手里）'},
   {who:'me',text:'还请陛下拿去。',listener:'皇帝'},
   {who:'npc',name:'皇帝',text:'（重新将栖鹤寒香品收进袖中）'}];audit({},[accepted('皇帝','L4','L5')]);`);
 assert.equal(run('item.count'),1);
 assert.equal(run('notices.length'),1);
});
