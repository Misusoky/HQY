// 离线合成存档和已展示的对白。这里不启动浏览器、不请求模型。
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const data=new Map();
  const ctx=vm.createContext({console,window:{addEventListener(){}},setTimeout(){},clearTimeout(){},navigator:{},location:{search:''},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){return {classList:{add(){},remove(){}}}}},
    localStorage:{getItem:key=>data.get(key)||null,setItem:(key,val)=>data.set(key,val)}});
  for(const file of ['content','rules','wardrobe','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
  const run=s=>vm.runInContext(s,ctx);
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{emperor:{name:'周景明'}},emperor:{},
      protagonist:{name:'闻人令仪',rank:'妃',silver:20,attributes:{忌惮:65},skills:{}},
      npcs:{方嫔:{name:'方嫔',rank:'嫔',known:true,silver:9},沈美人:{name:'沈美人',rank:'美人',known:true},皇帝:{name:'皇帝',rank:'天子'}},
      relationships:{皇帝:{type:'宠爱',value:52},方嫔:{type:'好感',value:50}},
      inventory:[],pending:[],chronicle:[],plots:[],npcLife:{turn:4,news:[]},factions:[]};
    const reset=()=>{sceneCtx={who:'方嫔',cast:['方嫔','沈美人'],lines:[],standalone:true}};
    reset();phase='EVENT_CHOICE';
    UI.updateStatusbar=UI.flashDeltas=UI.sheetBack=schedulePalaceNotices=toast=logXunAction=()=>{};
    const notices=[];Game.bubble=(who,name,text)=>notices.push(text);
    const say=(text,name='方嫔')=>sceneCtx.lines.push({who:'npc',name,text});
    const act=(text,name)=>say('（'+text+'）',name);
    const player=text=>sceneCtx.lines.push({who:'me',text});
    const receive=(quote,amount=3,npc='方嫔')=>({npc,kind:'silver',direction:'receive',amount,stage:'done',source:'act',target:'player',quote});
    const gift=(quote,item='桂花糕',npc='方嫔')=>({npc,item,kind:'gift',stage:'done',source:'act',target:'player',quote});
    const audit=(dialogueFacts=[],patch={},taskUpdates=[])=>{
      const p={dialogueFacts,statePatch:patch,taskUpdates,changes:[]};
      Game.dialogueTaskResult(p,dialogueTaskEntries(state,sceneCtx),'',sceneCtx,{review:Game.sceneItemReviewRows(sceneCtx)});
      return p;
    };
    const reload=()=>{state=JSON.parse(JSON.stringify(state));state.pending=normalizePending(state.pending,state.turn);reset()};
    const advance=()=>{state.turn++;dialogueGiftArrivalTick();dialogueEffectTick(state)};
    const money=()=>JSON.stringify([state.protagonist.silver,state.npcs.方嫔.silver]);
  `);
  return run;
}
test('来礼先记双方，礼物未答复不入囊。实际接过后跨轮、收尾、读档不重发',()=>{
  const run=fixture();
  run(`const q='把桂花糕递给你。';act(q);const f=gift(q);
    const patch={'inventory.add':[{name:'桂花糕',count:8}]};audit([f],patch)`);
  assert.equal(run('state.inventory.length+patch["inventory.add"].length'),0);
  assert.equal(run("sceneCtx.incoming[0].npc==='方嫔'&&sceneCtx.incoming[0].target==='player'"),true);
  run("player('（双手接过）多谢。');audit();audit([f]);");
  assert.equal(run('state.inventory[0].count'),1);
  assert.match(run("dialogueFactPrompt(state,sceneCtx)"),/已收下/);
  assert.match(run("state.npcs.方嫔.memories[0].text"),/桂花糕/);
  assert.equal(run("JSON.parse(localStorage.getItem(SV.auto)).state.inventory[0].count"),1);
  run("reload();act(q);player('我收下了。');audit([f])");
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.dialogueReceipts.length'),1);
});
test('玩家拒收、条件句、转述、单方声称、拒绝后再问及未交付不算入囊',()=>{
  for(const text of ['这份心意我不能收。','若是如此，我就收下。','你说我已经收下？','我还没接过来。','（看了看）']){
    const run=fixture();
    run(`const q='把桂花糕递给你。';act(q);player(${JSON.stringify(text)});say('你既收下我就放心了。');audit([gift(q)]);`);
    assert.equal(run('state.inventory.length'),0,text);
  }
  const run=fixture();
  run(`say('这盒桂花糕送给你。');player('我收下了。');audit();
    sceneCtx.lines.push({who:'quote',name:'方嫔',text:'（递给你桂花糕）'},{who:'npc',name:'方嫔',rumor:true,text:'（递给你桂花糕）'});
    player('接过桂花糕。');audit([gift('递给你桂花糕')]);`);
  assert.equal(run('state.inventory.length'),0);
});
test('物品与人绑定，多个待收不笼统签收，别人撤不了原礼',()=>{
  const run=fixture();
  run(`const a='把桂花糕递给你。',b='把玫瑰酥递给你。';act(a);act(b,'沈美人');player('收下了。');
    audit([gift(a),gift(b,'玫瑰酥','沈美人')]);`);
  assert.equal(run('state.inventory.length'),0);
  run("say('我收回桂花糕。','沈美人');player('我收下桂花糕。');audit()");
  assert.equal(run("state.inventory.length===1&&state.inventory[0].src==='方嫔赠'"),true);
});
test('新旧礼约到期保留待签收，刷新和反复点击只收一次；谢绝不发',()=>{
  for(const accept of [true,false]){
    const run=fixture();
    run(`say('我下旬送你桂花糕。');audit();advance();reload();dialogueGiftArrivalTick();
      const key=pendingKey(state.pending[0]);phase='FOCUS_SELECT';`);
    assert.equal(run('state.inventory.length'),0);
    assert.match(run('UI.sheetPendingDetail(key)'),/收下.*谢绝/s);
    run(`Game.answerIncomingGift(key,${accept});Game.answerIncomingGift(key,true);reload();advance()`);
    assert.equal(run('state.inventory.length'),Number(accept));
    assert.equal(run('state.pending.length'),0);
  }
});
test('同场早于到期交付，从原礼约办结。再复核、到期及补丁都不能发第二件',()=>{
  const run=fixture();
  run("say('我下旬送你桂花糕。');audit();act('把桂花糕递给你。');player('这盒我收下。');audit();audit();advance()");
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.inventory[0].count'),1);
});
test('银两两边核账；凭空、错人、报大数、复述、越权改档均无效',()=>{
  const run=fixture();
  run(`const q='将三两银递给你。';act(q);
    const patch={protagonist:{silver:400,rank:'皇后'},'protagonist.silver':800,'protagonist.rank':'妃',dialogueReceipts:[]};
    audit([receive(q,30),receive(q,3,'沈美人')],patch);applyPatch(patch);`);
  assert.equal(run('money()'),'[20,9]');
  run('audit([receive(q)]);audit([receive(q)]);reload();act(q);audit([receive(q)])');
  assert.equal(run('money()'),'[23,6]');
  run("act('递给你七两银。');audit([receive('递给你七两银。',7)])");
  assert.equal(run('money()'),'[23,6]');
});
test('主控付款必须由本人明确付出且收款人接手，余额不足不动账',()=>{
  const run=fixture();
  run(`const q='接过你给的三两银子。',f={...receive(q),payer:'player',target:'方嫔',direction:'pay'};act(q);audit([f]);`);
  assert.equal(run('money()'),'[20,9]');
  run("player('（付给方嫔三两银）');act(q);audit([f]);audit([f])");
  assert.equal(run('money()'),'[17,12]');
});
test('银两承诺沿同一待办，到期重核，失败不扣；已撤回不能被旧证词重新排期',()=>{
  for(const end of ['normal','poor','cancel','exit','hostile']){
    const run=fixture();
    run(`const q='我下旬交给你三两银。',f={...receive(q),source:'say',stage:'promised'};say(q);audit([f]);audit([f]);`);
    assert.equal(run('state.pending.length'),1);
    assert.equal(run('state.pending[0].work.due'),5);
    if(end==='cancel')run(`say('我不再交给你三两银。');audit([{...f,stage:'withdrawn',quote:'我不再交给你三两银。'}]);audit([f]);`);
    run('reload()');
    if(end==='poor')run('state.npcs.方嫔.silver=1');
    if(end==='exit')run('state.npcs.方嫔.dead=true');
    if(end==='hostile')run("state.relationships.方嫔.type='仇恨'");
    run('advance();dialogueEffectTick(state);advance()');
    assert.equal(run('state.protagonist.silver'),end==='normal'?23:20,end);
    assert.equal(run('state.pending.length'),0,end);
  }
});
test('日常册命须本人有权并通过原有位阶闸门；宫权仅在已获主办的席面用原资格派差',()=>{
  const run=fixture();
  run(`const q='今日晋你为贵妃。',f={npc:'方嫔',kind:'rank',rank:'贵妃',quote:q,source:'say',stage:'done',target:'player'};
    say(q);audit([f]);say(q,'皇帝');audit([{...f,npc:'皇帝'}]);`);
  assert.equal(run('state.protagonist.rank'),'妃');
  run(`const a='我愿意接下主事。',o={...f,kind:'office',action:'lead',quote:a};
    player('这次宴席请你任主事。');say(a);audit([o]);`);
  assert.equal(run('state.feastOffice'),undefined);
  run(`state.time.month=7;state.feastOffice={job:{serial:xunSerial(state.time),name:'七夕',host:FEAST_ME,refused:[],lead:'',second:''}};audit([o]);audit([o]);`);
  assert.equal(run('feastJob().lead'),'方嫔');
  assert.equal(run('state.pending.filter(feastDutyPending).length'),1);
});

function silverFixture(){
  const run=fixture();
  run(`state.npcs.晚晴={name:'晚晴',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    state.servantIds=['晚晴'];state.relationships.晚晴={type:'好感',value:20};sceneCtx.who='晚晴';
    const q='双手接过三两银子。',offer={npc:'晚晴',payer:'player',carrier:'晚晴',target:'方嫔',amount:3,stage:'working',kind:'silver',source:'act',quote:q};
    const hand=()=>{player('（将三两银子递给晚晴）替我送给方嫔。');act(q,'晚晴');audit([offer])};
    const report=(status,narrative)=>Game.finishProxyGift(state.pending[0],{status,narrative},{quiet:true});`);
  return run;
}
test('在途银不是宫人私银，跨档复命只给最终收受人银两和一次好感',()=>{
  const run=silverFixture();
  run('hand();audit([offer]);');
  assert.equal(run('money()'),'[17,9]');
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('relNumOf("晚晴")'),20);
  assert.equal(run('state.npcs.晚晴.silver'),undefined);
  assert.equal(run("relNumOf('方嫔')"),50);
  run("reload();hand();advance()");
  assert.equal(run('money()'),'[17,9]');
  assert.equal(run("report('received','晚晴已收下三两银，稍后给方嫔。')"),false);
  assert.equal(run("report('received','沈美人已收下三两银。')"),false);
  assert.equal(run("report('received','方嫔亲手收下五两银。')"),false);
  assert.equal(run("report('received','方嫔亲手收下三两银。')"),true);
  assert.equal(run("report('received','方嫔亲手收下三两银。')"),false);
  assert.equal(run("money()"),'[17,12]');
  assert.equal(run("relNumOf('晚晴')"),20);
  assert.equal(run("relNumOf('方嫔')"),51);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.inventory.length"),0);
  assert.match(run("dialogueFactPrompt(state,{who:'方嫔'})"),/主控出银3两，托晚晴转交方嫔，已收下/);
});
test('收场和当面复命不会重扣或重复返还，不给退回的礼加好感',()=>{
  const run=silverFixture();
  run(`hand();say('方嫔没有收下，三两银子原数带回了。','晚晴');audit();audit([offer]);reload();hand()`);
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.dialogueReceipts.at(-1).stage'),'returned');
  assert.equal(run("relNumOf('方嫔')"),50);
  assert.equal(run("relNumOf('晚晴')"),20);
  assert.equal(run("state.inventory.length"),0);
});
test('本人交银且受礼人收下才加好感，补丁的好感、银两、旧式道具不能重写本次交付',()=>{
  const run=fixture();
  run(`const patch={relationships:{方嫔:{value:90}},'relationships.方嫔.value':88,protagonist:{silver:0},'items.others':['桂花糕']};
    player('（递给方嫔三两银子）赏你了。');act('收下三两银子。');audit([],patch);applyPatch(patch,new Set(['方嫔']));audit();`);
  assert.equal(run('money()'),'[17,12]');
  assert.equal(run("relNumOf('方嫔')"),51);
  assert.equal(run("state.inventory.length"),0);
});
test('代送缺钱、仅口头答应、给付方向不符、未指明目标均不扣款',()=>{
  for(const setup of [
    "state.protagonist.silver=2;hand()",
    "player('转交三两银子给方嫔。');say('我这就替您去办。','晚晴');audit([offer])",
    "player('把三两银子交给沈美人。');act(q,'晚晴');audit([offer])",
    "player('替我转交三两银。');act(q,'晚晴');audit([offer])",
    "player('转交三两银子给方嫔。');act(q,'晚晴');audit([{...offer,payer:'方嫔'}])"
  ]){
    const run=silverFixture();run(setup);
    assert.equal(run('state.protagonist.silver'),setup.startsWith('state.')?2:20,setup);
    assert.equal(run('state.pending.length'),0,setup);
  }
});
test('到期无法交付原银退回，不因离宫、反复复命或读档另扣',()=>{
  const run=silverFixture();
  run(`hand();reload();advance();state.npcs.方嫔.dead=true;const original=state.pending[0];
    Game.finishProxyGift(original,{status:'returned',narrative:'人已不在。'},{finalReply:true,quiet:true});
    Game.finishProxyGift(original,{status:'returned',narrative:'三两银原数带回。'},{finalReply:true,quiet:true});reload()`);
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run('state.pending.length'),0);
});
test('真实帝命通过晋位条件，银料随原册命发一次',()=>{
  const run=fixture();
  run(`state.turn=5;state.time.month=2;state.time.xun='下旬';state.protagonist.rank='从九品官女子';
    state.protagonist.attributes.忌惮=99;state.rankProg={break:1,breakTurn:5,merit:1};state.relationships.皇帝.value=0;
    const title=promotionResult(rankLadder(state)),q='朕今日晋你为'+title+'。';
    const f={kind:'rank',npc:'皇帝',target:'player',source:'say',stage:'done',quote:q,rank:title};
    say(q,'皇帝');audit([f]);audit([f]);`);
  assert.equal(run('rankTitleOf(state.protagonist.rank)'),run('title'));
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('state.protagonist.silver'),run('20+monthlySalaryFor(title)'));
});

test('第三人亲自出银，只有当场确证交接才从她账上扣，退回也不走主控私银',()=>{
  const run=silverFixture();
  run(`state.npcs.沈美人.silver=12;
    const f={...offer,payer:'沈美人'};act(q,'晚晴');audit([f]);`);
  assert.equal(run('state.pending.length'),0);
  run(`act('取出三两银交给晚晴，托她送给方嫔。','沈美人');act(q,'晚晴');audit([f]);reload()`);
  assert.equal(run("state.npcs.沈美人.silver"),9);
  assert.equal(run("money()"),'[20,9]');
  assert.equal(run("report('returned','方嫔谢绝了，原来的三两银子带回来了。')"),true);
  assert.equal(run("state.npcs.沈美人.silver"),12);
  assert.equal(run("money()"),'[20,9]');
});
test('经手人省略数额，交接双方与原话相符才扣。收礼人本人回话可核销',()=>{
  const run=silverFixture();
  run(`player('请将这三两银子转交给方嫔。');act('接过银袋。','晚晴');audit([{...offer,quote:'接过银袋。'}]);
    reload();advance();say('我已收下晚晴送来的三两银子。');audit();audit();`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("money()"),'[17,12]');
  assert.equal(run("relNumOf('方嫔')"),51);
});
test('非目录小物保留出处，不接受模型自行指定价格、效果、数量或剧情凭证',()=>{
  const run=fixture();
  run(`const q='将竹编小鹿递给你。';act(q);player('（接过小鹿）');
    audit([{...gift(q,'竹编小鹿'),count:9,usable:true,pawnable:true}]);
    act('把出宫腰牌递给你。');player('（接过）');audit([gift('把出宫腰牌递给你。','出宫腰牌')]);`);
  assert.equal(run('state.inventory.length'),1);
  assert.ok(run("state.inventory[0].name==='竹编小鹿'&&state.inventory[0].count===1&&!state.inventory[0].usable&&!state.inventory[0].pawnable"));
});
test('一般委办引用本人原话，有期限、进展和撤回记录，不由收尾代言',()=>{
  const run=fixture();
  run(`const q='我下旬帮你查清今日的值守名册。';
    const f={npc:'方嫔',kind:'matter',stage:'promised',target:'player',source:'say',quote:q,topic:'核对值守名册',next:'查当日值守'};
    say(q,'沈美人');audit([f]);`);
  assert.equal(run('state.pending.length'),0);
  run("say(q);audit([f]);audit([f]);reload()");
  assert.equal(run('state.pending[0].work.due'),5);
  run(`const progress='我已经在查当日的值守了。';say(progress);audit([{...f,id:'T1',stage:'working',quote:progress}]);`);
  assert.equal(run('state.pending[0].work.due'),5);
  run(`const stop='此事作罢，先前的话我收回。';say(stop);audit([{...f,id:'T1',stage:'withdrawn',quote:stop}]);audit([f])`);
  assert.equal(run('state.pending.length'),0);
  assert.match(run('state.npcs.方嫔.memories.at(-1).text'),/未成/);
});
test('未收下的未来来礼可以由本人撤回。到期不再派送',()=>{
  const run=fixture();
  run("say('我下旬送你桂花糕。');audit();say('桂花糕我不送了。');audit();advance()");
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.inventory.length'),0);
  assert.equal(run('state.dialogueReceipts.at(-1).stage'),'withdrawn');
});
test('多步剧情补丁不动对白账。付银与关系回写不会在同一轮覆盖',()=>{
  const run=fixture();
  run(`player('（赏你三两银子）');act('接过三两银子。');audit();
    const retained=JSON.stringify(state.dialogueReceipts);
    applyPatch({dialogueReceipts:[],dialogueTaskSeq:0,'dialogueReceipts.0.amount':99,
      palaceOffice:{name:'份例核查'},'world.residence':'伪造',schemes:[{id:'x'}]})`);
  assert.equal(run('JSON.stringify(state.dialogueReceipts)'),run('retained'));
  assert.ok(run('!state.palaceOffice&&!state.world.residence&&!state.schemes?.length'));
});
test('当面付款退还按原路返账，没有付款凭证不能退款；看一眼不算收礼',()=>{
  const run=fixture();
  run(`act('退还给你三两银。');audit();reset();player('（给你三两银子）');act('接过三两银子看看。');audit()`);
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run("relNumOf('方嫔')"),50);
  run(`reset();player('（付给方嫔三两银）');act('收下三两银子。');audit();`);
  assert.equal(run('money()'),'[17,12]');
  run("act('把三两银子退给你。');audit();audit();reload();act('把三两银子退给你。');audit()");
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run("relNumOf('方嫔')"),50);
});
