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
    Game.quoteBubble=()=>{};const notices=[];Game.bubble=(who,name,text)=>notices.push(text);
    const say=(text,name='方嫔')=>sceneCtx.lines.push({who:'npc',name,text});
    const act=(text,name)=>say('（'+text+'）',name);
    const player=(text,listener=sceneCtx.who)=>sceneCtx.lines.push({who:'me',listener,text});
    const receive=(quote,amount=3,npc='方嫔')=>({npc,kind:'silver',payer:npc,handed:true,effective:true,direction:'receive',amount,stage:'done',source:'act',target:'player',quote});
    const pay=(npc,amount,basisQuote,quote,target=npc,carrier='',gift=true,source='act')=>({kind:'silver',npc,payer:'player',authorized:true,handed:true,target,carrier,amount,gift,stage:carrier?'working':'done',source,quote,basisQuote});
    const gift=(quote,item='桂花糕',npc='方嫔',answerLine)=>({npc,item,kind:'gift',handed:true,asset:'item',stage:answerLine?'done':'working',source:'act',target:'player',quote,answerLine});
    const promise=(item='桂花糕',line='L1')=>({npc:'方嫔',item,kind:'gift',stage:'promised',asset:'item',effective:true,wait:1,line,source:'say',target:'player'});
    // 这里测复核后的结算器。独立复核、缺项、切档与原提案隔离另在 test-dialogue-audit 中覆盖。

    const audit=(dialogueFacts=[],patch={},taskUpdates=[])=>{
      const p={dialogueFacts,statePatch:patch,taskUpdates,changes:[]};
      reviewedDialoguePayloads.add(p);
      sceneCtx.dialogueAction=true;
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
  run("player('（双手接过）多谢。');audit([gift(q,'桂花糕','方嫔','L2')]);audit([f]);");
  assert.equal(run('state.inventory[0].count'),1);
  assert.match(run("dialogueFactPrompt(state,sceneCtx)"),/已收下/);
  assert.match(run("state.npcs.方嫔.memories[0].text"),/桂花糕/);
  assert.equal(run("JSON.parse(localStorage.getItem(SV.auto)).state.inventory[0].count"),1);
  run("reload();act(q);player('我收下了。');audit([gift(q,'桂花糕','方嫔','L2')])");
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
  run("say('我收回桂花糕。','沈美人');player('我收下桂花糕。');audit([gift(a,'桂花糕','方嫔','L5')])");
  assert.equal(run("state.inventory.length===1&&state.inventory[0].src==='方嫔赠'"),true);
});
test('新旧礼约到期保留待签收，刷新和反复点击只收一次；谢绝不发',()=>{
  for(const accept of [true,false]){
    const run=fixture();
    run(`say('我下旬送你桂花糕。');audit([promise()]);advance();reload();dialogueGiftArrivalTick();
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
  run("say('我下旬送你桂花糕。');audit([promise()]);act('把桂花糕递给你。');player('这盒我收下。');audit([gift('把桂花糕递给你。','桂花糕','方嫔','L3')]);audit();advance()");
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
  run("player('（付给方嫔三两银）');act(q);audit([{...pay('方嫔',3,'（付给方嫔三两银）',q,'方嫔','',false),line:'L3'}]);audit([f])");
  assert.equal(run('money()'),'[17,12]');
});
test('银两承诺沿同一待办，到期重核，失败不扣；已撤回不能被旧证词重新排期',()=>{
  for(const end of ['normal','poor','cancel','exit','hostile']){
    const run=fixture();
    run(`const q='我下旬交给你三两银。',f={...receive(q),source:'say',stage:'promised',wait:1,handed:false};say(q);audit([f]);audit([f]);`);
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
  run(`const q='今日晋你为贵妃。',f={npc:'方嫔',kind:'rank',rank:'贵妃',decreed:true,quote:q,source:'say',stage:'done',target:'player'};
    say(q);audit([f]);say(q,'皇帝');audit([{...f,npc:'皇帝'}]);`);
  assert.equal(run('state.protagonist.rank'),'妃');
  run(`const a='我愿意接下主事。',o={...f,kind:'office',action:'lead',quote:a,effective:true,basis:'L3'};
    player('这次宴席请你任主事。');say(a);audit([o]);`);
  assert.equal(run('state.feastOffice'),undefined);
  run(`state.time.month=7;state.feastOffice={job:{serial:xunSerial(state.time),name:'七夕',host:FEAST_ME,refused:[],lead:'',second:''}};o.serial=feastJob().serial;audit([o]);audit([o]);`);
  assert.equal(run('feastJob().lead'),'方嫔');
  assert.equal(run('state.pending.filter(feastDutyPending).length'),1);
});

function silverFixture(){
  const run=fixture();
  run(`state.npcs.晚晴={name:'晚晴',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    state.servantIds=['晚晴'];state.relationships.晚晴={type:'好感',value:20};sceneCtx.who='晚晴';
    const q='双手接过三两银子。',offer={npc:'晚晴',payer:'player',carrier:'晚晴',target:'方嫔',amount:3,stage:'working',kind:'silver',authorized:true,handed:true,source:'act',quote:q,gift:true,basisQuote:'（将三两银子递给晚晴）替我送给方嫔。'};
    const hand=()=>{player('（将三两银子递给晚晴）替我送给方嫔。');act(q,'晚晴');audit([offer])};
    const report=(status,narrative,target='方嫔',amount=3)=>Game.finishProxyGift(state.pending[0],{
      status,narrative,quote:narrative,id:state.pending[0]?.id,carrier:'晚晴',target,amount},{quiet:true});
    const settleParcel=(story,status,from='晚晴')=>{
      const row=state.pending[0];if(!row)return;
      audit([{...offer,npc:from,source:'say',quote:story,basisQuote:undefined,deliveryId:row.id,outcome:status,stage:status==='received'?'done':'returned'}]);
    };`);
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
  run("reload();sceneCtx.who='晚晴';hand();advance()");
  assert.equal(run('money()'),'[17,9]');
  assert.equal(run("report('received','晚晴已收下三两银，稍后给方嫔。','晚晴')"),false);
  assert.equal(run("report('received','沈美人已收下三两银。','沈美人')"),false);
  assert.equal(run("report('received','方嫔亲手收下五两银。','方嫔',5)"),false);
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
  run(`hand();say('方嫔没有收下，三两银子原数带回了。','晚晴');settleParcel('方嫔没有收下，三两银子原数带回了。','returned');audit([offer]);reload();sceneCtx.who='晚晴';hand()`);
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
    player('（递给方嫔三两银子）赏你了。');act('收下三两银子。');audit([pay('方嫔',3,'（递给方嫔三两银子）赏你了。','收下三两银子。')],patch);applyPatch(patch,new Set(['方嫔']));audit();`);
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
    report('returned','三两银原数带回。');reload()`);
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run('state.pending.length'),0);
});
test('真实帝命通过晋位条件，银料随原册命发一次',()=>{
  const run=fixture();
  run(`state.turn=5;state.time.month=2;state.time.xun='下旬';state.protagonist.rank='从九品官女子';
    state.protagonist.attributes.忌惮=99;state.rankProg={break:1,breakTurn:5,merit:1};state.relationships.皇帝.value=0;
    const title=promotionResult(rankLadder(state)),q='朕今日晋你为'+title+'。';
    const f={kind:'rank',npc:'皇帝',target:'player',source:'say',stage:'done',decreed:true,quote:q,rank:title};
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
  run(`act('取出三两银交给晚晴，托她送给方嫔。','沈美人');act(q,'晚晴');audit([{...f,basisQuote:undefined,payerLine:'L2',line:'L3'}]);reload()`);
  assert.equal(run("state.npcs.沈美人.silver"),9);
  assert.equal(run("money()"),'[20,9]');
  assert.equal(run("report('returned','方嫔谢绝了，原来的三两银子带回来了。')"),true);
  assert.equal(run("state.npcs.沈美人.silver"),12);
  assert.equal(run("money()"),'[20,9]');
});
test('经手人省略数额，交接双方与原话相符才扣。收礼人本人回话可核销',()=>{
  const run=silverFixture();
  run(`player('请将这三两银子转交给方嫔。');act('接过银袋。','晚晴');audit([{...offer,quote:'接过银袋。',basisQuote:'请将这三两银子转交给方嫔。'}]);
    reload();advance();say('我已收下晚晴送来的三两银子。');settleParcel('我已收下晚晴送来的三两银子。','received','方嫔');audit();`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("money()"),'[17,12]');
  assert.equal(run("relNumOf('方嫔')"),51);
});
test('非目录小物保留出处，不接受模型自行指定价格、效果、数量或剧情凭证',()=>{
  const run=fixture();
  run(`const q='将竹编小鹿递给你。';act(q);player('（接过小鹿）');
    audit([{...gift(q,'竹编小鹿','方嫔','L2'),keepsake:true,count:9,usable:true,pawnable:true}]);
    if(state.inventory.length)throw Error('越额入库');
    audit([{...gift(q,'竹编小鹿','方嫔','L2'),keepsake:true,count:1,usable:true,pawnable:true}]);
    act('把出宫腰牌递给你。');player('（接过）');audit([gift('把出宫腰牌递给你。','出宫腰牌','方嫔','L4')]);`);
  assert.equal(run('state.inventory.length'),1);
  assert.ok(run("state.inventory[0].name==='竹编小鹿'&&state.inventory[0].count===1&&!state.inventory[0].usable&&!state.inventory[0].pawnable"));
});
test('一般委办引用本人原话，有期限、进展和撤回记录，不由收尾代言',()=>{
  const run=fixture();
  run(`const q='我下旬帮你查清今日的值守名册。';
    const f={npc:'方嫔',kind:'matter',scope:'ordinary',wait:1,effective:true,stage:'promised',target:'player',source:'say',quote:q,topic:'核对值守名册',next:'查当日值守'};
    say(q,'沈美人');audit([f]);`);
  assert.equal(run('state.pending.length'),0);
  run("player('请查名册');say(q);audit([{...f,basis:'L2'}]);audit([{...f,basis:'L2'}]);reload()");
  assert.equal(run('state.pending[0].work.due'),5);
  run(`const progress='我已经在查当日的值守了。';say(progress);audit([{...f,id:'T1',stage:'working',quote:progress}]);`);
  assert.equal(run('state.pending[0].work.due'),5);
  run(`const stop='此事作罢，先前的话我收回。';say(stop);audit([{...f,id:'T1',stage:'withdrawn',quote:stop}]);audit([f])`);
  assert.equal(run('state.pending.length'),0);
  assert.match(run('state.npcs.方嫔.memories.at(-1).text'),/已撤回/);
});
test('未收下的未来来礼可以由本人撤回。到期不再派送',()=>{
  const run=fixture();
  run("say('我下旬送你桂花糕。');audit([promise()]);say('桂花糕我不送了。');audit([{...promise('桂花糕','L2'),stage:'withdrawn'}]);advance()");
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
  run(`reset();player('（付给方嫔三两银）');act('收下三两银子。');audit([pay('方嫔',3,'（付给方嫔三两银）','收下三两银子。','方嫔','',false)]);`);
  assert.equal(run('money()'),'[17,12]');
  run("act('把三两银子退给你。');const refund={kind:'silver',stage:'returned',paymentLine:'L1',payer:'player',target:'方嫔',handed:true,amount:3,line:'L3'};audit([refund]);audit([refund]);reload();act('把三两银子退给你。');audit([refund])");
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run("relNumOf('方嫔')"),50);
});

// 宫务里能直接问话的在册宫人，人物谱可能尚未解锁。合成回包走生产解析、分段、记行、核验与自动存档。
function household(){
  const run=silverFixture();
  run(`
    state.npcs.方嫔.rank=rankWithGrade('嫔');
    state.npcs.晚晴.known=false;
    state.npcs.晚晴.servant.status='在册';
    state.npcs.霁月={name:'霁月',known:false,rank:'宫女',servant:{role:'maid',status:'在册'}};
    state.servantIds.push('霁月');
    state.relationships.霁月={type:'好感',value:30};
    const ask=()=>{sceneCtx={who:'晚晴',cast:['晚晴'],maid:true,standalone:true,lines:[]}};
    const part=(type,text,who='晚晴')=>({type,text,who});
    const checkReply=(p,checked)=>{
      // 场景回包中的嵌套提案一概不当成复核决定。由用例提供模拟复核结果。
      for(const key of DIALOGUE_PROPOSAL_FIELDS)delete p[key];
      for(const field of ['dialogueFacts','taskUpdates','dialogueGifts'])if(Array.isArray(checked[field]))p[field]=checked[field];
      reviewedDialoguePayloads.add(p);
      sceneCtx.dialogueAction=true;
    };
    const duty=(topic,line='L2',basis='L1',wait=1)=>({op:'add',stage:'promised',topic,line,basis,wait,
      actor:'npc',npc:'晚晴',effective:true,scope:'ordinary',next:'核实后当面回话'});
    const paid=(amount,line='L2',basis='L1',fresh=false)=>({kind:'silver',payer:'player',target:'晚晴',amount,
      gift:true,authorized:true,handed:true,stage:'done',line,basis,fresh});
    const delivery=(outcome,line='L2',row=state.pending[0])=>({...row.proxyGift,deliveryId:row.id,
      outcome,stage:outcome==='received'?'done':'returned',line});
    const turnTalk=(choice,parts,extra={})=>{
      Game.recordLine('me',choice);
      const p=parsePayload(JSON.stringify({scene:{state:'ongoing',who:'晚晴',parts},...extra}),'talk');
      Game.sayParts(Game.sceneParts(p.scene));
      checkReply(p,extra);
      Game.dialogueTaskResult(p,dialogueTaskEntries(state,sceneCtx),choice,sceneCtx);
      return p;
    };
    const closeTalk=(extra={})=>{
      const p=parsePayload(JSON.stringify({scene:{state:'resolve',who:'晚晴'},changes:[],statePatch:{},...extra}),'close');
      checkReply(p,extra);
      Game.dialogueTaskResult(p,dialogueTaskEntries(state,sceneCtx),'',sceneCtx,{review:Game.sceneItemReviewRows(sceneCtx)});
      applyPatch(p.statePatch);
      return p;
    };
    const stored=()=>JSON.parse(localStorage.getItem(SV.auto)).state;
    ask();
  `);
  return run;
}

test('宫务中未入人物谱的在册宫人收赏，实际动作不必重复玩家已交代的金额',()=>{
  const run=household();
  run(`turnTalk('这五两银子赏你了，收着吧。',[part('act','双手接过赏银，放进自己的荷包。'),part('say','奴婢谢赏。')]);
    closeTalk({dialogueFacts:[pay('晚晴',5,'这五两银子赏你了，收着吧。','双手接过赏银，放进自己的荷包。')],statePatch:{'protagonist.silver':20,'relationships.晚晴.value':20}});`);
  assert.equal(run('state.protagonist.silver'),15);
  assert.equal(run('state.npcs.晚晴.silver'),5);
  assert.equal(run('servantAffinity("晚晴")'),22);
  assert.equal(run('state.npcs.晚晴.known'),false);
  assert.equal(run('stored().dialogueReceipts.length'),1);
  assert.equal(run('stored().relationships.晚晴.value'),22);
  assert.match(run('state.npcs.晚晴.memories.at(-1).text'),/5两/);
});

test('在册宫人经手，完整金额分散在前文与动作，出资及收受不得串账',()=>{
  const run=household();
  run(`turnTalk('这里有七两银子，请替我转交给霁月。',[part('say','是全交给她么？')]);
    turnTalk('全数给她。（递过去）',[part('act','接过银袋，逐一清点齐全，系紧袋口。'),part('say','奴婢这便送去。')]);
    closeTalk({dialogueFacts:[pay('晚晴',7,'这里有七两银子，请替我转交给霁月。','接过银袋，逐一清点齐全，系紧袋口。','霁月','晚晴')]});closeTalk();`);
  assert.equal(run('state.protagonist.silver'),13);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('stored().pending[0].proxyGift.target'),'霁月');
  assert.equal(run('stored().pending[0].proxyGift.amount'),7);
  assert.equal(run('servantAffinity("晚晴")+servantAffinity("霁月")'),50);
  run('reload();advance()');
  assert.equal(run("report('received','霁月当面收下七两银子。','霁月',7)"),true);
  assert.equal(run('state.npcs.霁月.silver'),7);
  assert.equal(run('servantAffinity("晚晴")'),20);
  assert.ok(run('servantAffinity("霁月")>30'));
});

test('宫人承领一般差事，约期和行动拆成多句，收尾漏报也有待办',()=>{
  const run=household();
  run(`turnTalk('你去库房核对上月领用的灯油，回来向我回话。',[
    part('act','屈膝领命。'),part('say','奴婢这就去。下旬回来复命。')],{taskUpdates:[duty('核对库房灯油','L3')]});
    closeTalk({statePatch:{log:'宫人已经承下差事。'}});`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('stored().pending[0].work.due'),5);
  assert.equal(run('state.pending[0].dialogueTask.npc'),'晚晴');
  assert.match(run('pendText(state.pending[0])'),/灯油/);
  assert.match(run('state.npcs.晚晴.memories.at(-1).text'),/灯油/);
});

test('即使字段齐全，宫人承办和普通复命也不受人物谱或物件代递限制',()=>{
  const run=household();
  run(`const reply='奴婢定去查清账册，三月下旬回来复命。';
    turnTalk('去查账。',[part('say',reply)],{taskUpdates:[{npc:'晚晴',actor:'npc',op:'add',
      stage:'promised',basis:'L1',scope:'ordinary',effective:true,wait:2,speaker:'晚晴',source:'say',quote:reply,topic:'查账册',next:'查明后复命'}]});`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),6);
});

test('离线回包从请求到收场写档，收场只补记一次，继续按钮前可读回',async()=>{
  const run=household();
  run(`
    state.energy=90;sceneCtx.round=1;sceneCtx.lastOptions=[];
    Game.chatBusy=Game.scrollChatEnd=Game.renderSceneOpts=Game.sceneMeta=Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;UI.renderTurnCard=()=>{};
    const input=[],errors=[];
    Game.handleCallErr=e=>errors.push(e.stack);
    storyInk=()=>null;
    const reviews=[];
    callModel=(msg,opts)=>{
      if(opts.expect==='dialogueReview'){
        reviews.push(JSON.parse(opts.messages.at(-1).content));
        return Promise.resolve(JSON.stringify({dialogueFacts:[],dialogueGifts:[],payments:[],itemTransfers:[],
          taskUpdates:[{...duty('铺子何时开门'),op:'accept',decision:'accepted',nonSilver:true}]}));
      }
      input.push(msg);return Promise.resolve(JSON.stringify(offline.shift()));
    };
    const task='等我问过铺子的人，三月下旬给你个准信。';
    const offline=[
      {scene:{who:'晚晴',state:'ongoing',parts:[part('say',task)]}},
      {narrative:'',changes:[],scene:{state:'resolve',who:'晚晴'},
        statePatch:{log:'已经有人去打听了。',taskUpdates:{op:'add',topic:'铺子何时开门',actor:'npc',npc:'晚晴',
          next:'等回话',line:'L2',basis:'L1'}}}
    ];
    const send=(choice,end=false)=>{
      if(!end)Game.recordLine('me',choice);
      Game.requestScene('合成回包离线核验',choice,undefined,undefined,undefined,end);
    };
    send('铺子什么时候开门？');
  `);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run('errors.join()'),'');
  assert.equal(run('state.pending.length'),0);
  run("send('（结束对话）',true)");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run('errors.join()'),'');
  assert.equal(run('input.length'),2);
  assert.equal(run('reviews.length'),1);
  assert.match(run('reviews[0].rows.map(r=>r.line+r.text).join("")'),/L1铺子什么时候开门.*L2/);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('stored().pending[0].work.due'),5);
  assert.equal(run('stored().taskUpdates'),undefined);
  assert.match(run('stored().npcs.晚晴.memories.at(-1).text'),/铺子/);
});

test('嵌套提案或单独的旁白不得签收，实际本人动作与结构化实付才能共同核实',()=>{
  const run=household();
  run(`Game.recordLine('me','（把六两银子交给她）这份是给你的。');
    Game.sayParts(Game.sceneParts({parts:[part('narr','晚晴双手收下银钱，屈膝行礼。')]}));
    const f={kind:'silver',npc:'晚晴',payer:'player',target:'晚晴',amount:'六两',gift:true,stage:'done',basis:'L1',line:'L2'};
    closeTalk({scene:{state:'resolve',dialogueFacts:f}});closeTalk({statePatch:{dialogueFacts:[f]}})`);
  assert.equal(run('state.protagonist.silver'),20);
  run("act('收下银钱。','晚晴');closeTalk({dialogueFacts:[paid(6,'L3')]})");
  assert.equal(run('state.protagonist.silver'),14);
  assert.equal(run('state.npcs.晚晴.silver'),6);
  assert.equal(run('state.dialogueReceipts.length'),1);
  assert.equal(run('servantAffinity("晚晴")'),21);
});

test('对话提议、与本人无关的动作、否认、取消、改数、过目及不具资格都不能出账',()=>{
  for(const code of [
    "turnTalk('我改日赏你四两。',[part('act','双手收下银子。')])",
    "turnTalk('赏你四两。',[part('act','把茶碗收下。')])",
    "turnTalk('赏你四两。',[part('act','接过银钱看看。'),part('say','奴婢不能收。')])",
    "turnTalk('赏你四两。',[part('act','收下六两。')])",
    "turnTalk('赏你四两。',[part('quote','我已收下银钱。','霁月')])",
    "turnTalk('赏你四两。',[part('act','霁月把银钱收下。','霁月')])",
    "turnTalk('赏你四两。',[part('narr','晚晴听说霁月早已收下银钱。')])",
    "turnTalk('赏你四两。',[part('say','奴婢尚未收下。')])",
    "turnTalk('赏你四两。',[part('say','那便等候。')]);turnTalk('先别收了。',[part('act','收下银钱。')])",
    "turnTalk('这是三两还是四两？',[part('act','收下银钱。')])",
    "turnTalk('请替我将这四两转交给不在册的人。',[part('act','收下银子。')])",
    "state.npcs.晚晴.servant.status='已遣出';turnTalk('赏你四两。',[part('act','收下银钱。')])",
    "state.servantIds=[];turnTalk('赏你四两。',[part('act','收下银钱。')])",
    "state.relationships.晚晴.type='仇恨';turnTalk('赏你四两。',[part('act','收下银钱。')])"
  ]){
    const run=household();
    run(code+";closeTalk()");
    assert.equal(run('state.protagonist.silver'),20,code);
    assert.equal(run('state.pending.length'),0,code);
    assert.equal(run('relNumOf("晚晴")'),20,code);
  }
});

test('经手人复命可承接已扣款的唯一原单，错人、改数、代为签收或含混回话不能退款或销账',()=>{
  const run=household();
  run(`hand();reload();advance();
    const row=state.pending[0];
    const hear=(narrative,status='received')=>Game.finishProxyGift(row,{status,narrative},{finalReply:true,quiet:true});`);
  for(const msg of ['方嫔亲手收下了四两银钱。','沈美人亲手收下银子。','奴婢替方嫔收下银钱。','方嫔明日才会收下银子。','银子还在奴婢手上。']){
    assert.equal(run('hear('+JSON.stringify(msg)+')'),false,msg);
  }
  assert.equal(run('money()'),'[17,9]');
  assert.equal(run("report('received','方嫔已经把这笔银钱收好了。')"),true);
  assert.equal(run('money()'),'[17,12]');
  assert.equal(run("hear('方嫔已经把这笔银钱收好了。')"),false);
  assert.equal(run("relNumOf('方嫔')"),51);
  assert.match(run('state.npcs.方嫔.memories.at(-1).text'),/3两/);
});

test('原银带回只返一次，问旧账不重复付银。',()=>{
  const run=household();
  run(`hand();reload();advance();ask();
    turnTalk('先前那笔钱送到了吗？',[part('say','方嫔没有收，原银已带回。')],{dialogueFacts:[delivery('returned')]});
    closeTalk();reload();ask();
    turnTalk('上回交给你转给方嫔的三两银，已经退回了吧？',[part('say','是，银子已退回。')]);closeTalk();`);
  assert.equal(run('money()'),'[20,9]');
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.dialogueReceipts.length'),2);
  assert.equal(run("relNumOf('方嫔')"),50);
});

test('委办分句承诺在读档后按原期限听回话，结案和人物记忆只记一次',()=>{
  const run=household();
  run(`state.energy=90;turnTalk('替我去打听库门的轮值，三月中旬来报。',[part('say','遵命。')],{taskUpdates:[duty('库门轮值')]});
    closeTalk();state=normalizeState(stored());`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),5);
  run(`sceneCtx=null;advance();
    const work=state.pending[0];
    const request={key:pendingKey(work),text:pendText(work),finalReply:true,cost:0,order:dialogueWorkOrder(work)};
    const outcome='库房已经核过轮值簿，今夜轮到西班守门。';
    const answer={pendingOutcome:{...request.order,status:'done',success:true,completionEvidence:outcome,note:outcome},narrative:outcome,changes:[]};
    Game.applyPendingOutcome(request,answer);Game.applyPendingOutcome(request,answer);`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.npcs.晚晴.memories.filter(x=>x.text.includes("西班守门")).length'),1);
  assert.equal(run('state.dialogueTaskClosed.length'),1);
});

test('拒办、转述、设想与收尾自编事实不能变成委办',()=>{
  for(const response of ['我若得空，下旬来回话。','我办不到，这事作罢。','我再想想吧。','听说她应下了。','下旬再议吧。','让我去查吗？']){
    const run=household();
    run(`turnTalk('去查库门轮值。',[part('say',${JSON.stringify(response)})]);
      closeTalk({narrative:'宫人应下了。',taskUpdates:[{op:'add',actor:'npc',npc:'晚晴',speaker:'晚晴',topic:'查库门轮值',next:'去办',line:'L9'}]})`);
    assert.equal(run('state.pending.length'),0,response);
  }
});

test('在册宫人先展示再递出同一件东西，主控现实接过才记收礼和库存',()=>{
  const run=household();
  run(`turnTalk('你带来了什么？',[part('act','从篮中取出桂花糕。'),part('say','这份桂花糕是送给您的。'),part('act','双手递到你面前。')]);`);
  assert.equal(run('state.inventory.length'),0);
  run(`turnTalk('（双手接过）多谢。',[part('say','您喜欢就好。')]);
    closeTalk({dialogueFacts:[gift('双手递到你面前。','桂花糕','晚晴','L5')],statePatch:{'inventory.add':[{name:'桂花糕',count:4}]}});closeTalk();`);
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.dialogueReceipts[0].sender'),'晚晴');
  assert.equal(run('state.dialogueReceipts[0].stage'),'done');
  assert.equal(run('stored().inventory[0].count'),1);
});

test('主控无法替人允赠，拒绝、含糊邀约、借看和有主物品都不发放',()=>{
  for(const reply of ['我不能送给你。','改日有空再议吧。','这只是给你看看的。','我替旁人送去。']){
    const run=household();
    run(`turnTalk('请把桂花糕送给我。',[part('say',${JSON.stringify(reply)})]);
      Game.recordLine('me','（接过桂花糕）');closeTalk({dialogueFacts:[{line:'L2',basis:'L1',item:'桂花糕',
        kind:'gift',npc:'晚晴',target:'player',stage:'done'}]})`);
    assert.equal(run('state.inventory.length+state.pending.length'),0,reply);
  }
});

test('同一事项只有一个出资人，实物和银两不能凭伪造的行号或补丁冒领',()=>{
  const run=household();
  run(`turnTalk('我只来听一句回话。',[part('say','奴婢明白了。')]);
    const fact={kind:'silver',npc:'晚晴',source:'act',payer:'player',target:'晚晴',stage:'done',amount:4};
    const result=closeTalk({statePatch:{'protagonist.silver':16,'npcs.晚晴.silver':4,
      dialogueFacts:[{...fact,line:'L2'},{...fact,line:'L1'},{...fact,line:'L3'}],
      'inventory.add':[{name:'桂花糕',count:6}]}});`);
  assert.equal(run('result.dialogueFacts'),undefined);
  assert.equal(run('state.protagonist.silver'),20);
  assert.equal(run('state.npcs.晚晴.silver'),undefined);
  assert.equal(run('state.inventory.length'),0);
});

test('按在途银两真实去向结算，不能把同一笔代理任务再拆成普通委办',()=>{
  const run=household();
  run(`const q2='恭敬地接过银袋。';
    const t={actor:'npc',op:'add',npc:'晚晴',source:'act',speaker:'晚晴',quote:q2,topic:'转交银子',next:'等回话'};
    turnTalk('请把这三两银子转交给方嫔。',[part('act',q2)],{taskUpdates:[t],dialogueFacts:[pay('晚晴',3,'请把这三两银子转交给方嫔。',q2,'方嫔','晚晴')]});
    closeTalk({taskUpdates:[t],statePatch:{pending:{add:[{title:'代递银钱',next:'等经手人复命'}]}}});`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].proxyGift.amount'),3);
});

test('收场重放不复活当面撤回的原差事，也不影响其他承办人的事项',()=>{
  const run=household();
  run(`state.pending.push({t:'核验库房名册',id:'other',work:{due:8},dialogueTask:{npc:'霁月',actor:'npc'}});
    turnTalk('请你去库房核验名册，回来禀报。',[part('say','奴婢领命，下旬回话。')],{taskUpdates:[duty('核验库房名册')]});
    turnTalk('那件事作罢，不用去了。',[part('say','奴婢明白。')],{taskUpdates:[{id:'T1',op:'done',stage:'withdrawn',line:'L3',result:'failed',source:'player'}]});closeTalk();closeTalk();`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].id'),'other');
  assert.equal(run('state.dialogueTaskClosed.length'),1);
  assert.equal(run('stored().pending.length'),1);
});

test('同一经手人手中多笔款项按真实去向核销，不能模糊退回或重复扣款',()=>{
  const run=household();
  run(`hand();
    turnTalk('另把四两赏银转给霁月。',[part('act','接过银子，谨慎收好。')],{dialogueFacts:[pay('晚晴',4,'另把四两赏银转给霁月。','接过银子，谨慎收好。','霁月','晚晴')]});closeTalk();`);
  assert.equal(run('state.pending.length'),2);
  assert.equal(run('state.protagonist.silver'),13);
  run(`reload();advance();ask();turnTalk('回话吧。',[part('act','将原银退还给你。')]);`);
  assert.equal(run('state.pending.length'),2);
  run(`turnTalk('哪一笔？',[part('act','将三两原银退还给你。')],{dialogueFacts:[delivery('returned','L4')]});closeTalk();`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.protagonist.silver'),16);
  assert.equal(run('state.pending[0].proxyGift.amount'),4);
  run(`turnTalk('另一笔呢？',[part('say','霁月已经收下银钱。')],{dialogueFacts:[delivery('received','L6')]});closeTalk();`);
  assert.equal(run('state.protagonist.silver'),16);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.npcs.霁月.silver'),4);
  assert.equal(run('servantAffinity("霁月")'),31);
});

test('读档不复放旧提案，履约和后续询问共用同一在途账',()=>{
  const run=household();
  run(`state.energy=88;hand();
    const save=stored();save.dialogueFacts=[offer];save.taskUpdates=[{op:'add',npc:'晚晴'}];
    state=normalizeState(save);ask();turnTalk('方嫔可曾收下三两银钱？',[part('say','方嫔尚未收下三两银子。')]);closeTalk();`);
  assert.equal(run('state.dialogueFacts||state.taskUpdates'),undefined);
  assert.equal(run('money()'),'[17,9]');
  assert.equal(run('state.pending.length'),1);
  run(`advance();turnTalk('有回话么？',[part('say','方嫔当面把原银收下了。')],{dialogueFacts:[delivery('received','L4')]});closeTalk();`);
  assert.equal(run('money()'),'[17,12]');
  run(`state=normalizeState(stored());ask();turnTalk('那三两银子已经交给方嫔了么？',[part('say','方嫔已收下三两银子。')]);closeTalk();`);
  assert.equal(run('money()'),'[17,12]');
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("relNumOf('方嫔')"),51);
});

test('模型可从分散的交接凭据核实持有，单有行号、错误金额和口头致谢均不算签收',()=>{
  for(const [text,change,balance] of [
    ['将那包银钱系在腰间。',{},16],
    ['将那包银钱系在腰间。',{amount:8,authorized:false},20],
    ['将那包银钱系在腰间。',{amount:8,amountLine:'L7'},20],
    ['将那包银钱系在腰间。',{line:'L3'},20],
    ['将那包银钱系在腰间。',{basis:0},20],
    ['只是看了看银钱。',{handed:false},20],
    ['躬身道谢。',{stage:'promised',handed:false},20]
  ]){
    const run=household();
    run(`Game.recordLine('me','这四两银子赏你。');act(${JSON.stringify(text)},'晚晴');
      const proof={kind:'silver',authorized:true,handed:true,npc:'晚晴',line:'L2',basis:'L1',payer:'player',target:'晚晴',amount:4,gift:true,stage:'done',
        ...${JSON.stringify(change)}};
      closeTalk({dialogueFacts:[proof]});closeTalk();`);
    assert.equal(run('state.protagonist.silver'),balance,text);
  }
});

test('口头赏银与同轮实际递银重复数额只结算一笔，明确追加或不同数额须分开',()=>{
  const run=household();
  run(`turnTalk('晚晴，你这几日办事得力，赏你五两银子。（亲手取出五两银子递给晚晴）收下吧。',[part('act','晚晴先是一怔，双手接过银子，指尖在银边停了停'),part('say','娘娘抬举奴婢，不打紧的差事，倒叫娘娘破费了。'),part('act','她把银子收进袖里，抬眼道'),part('say','娘娘这几日夜里睡得可好？奴婢瞧灯油添得勤。')],{dialogueFacts:[pay('晚晴',5,'晚晴，你这几日办事得力，赏你五两银子。（亲手取出五两银子递给晚晴）收下吧。','她把银子收进袖里，抬眼道')]});closeTalk();closeTalk();`);
  assert.equal(run('state.protagonist.silver'),15);
  assert.equal(run('servantAffinity("晚晴")'),22);
  assert.equal(run('state.dialogueReceipts.length'),1);
  for(const words of ['赏你三两银子。（另取三两银子递给晚晴）','赏你三两银子。（取出五两银子递给晚晴）']){
    const other=household();
    other(`turnTalk(${JSON.stringify(words)},[part('act','双手接过银子。')]);closeTalk();`);
    assert.equal(other('state.protagonist.silver'),20);
  }
});
test('代交前已实际接手，附带未来拒收退回条件并不取消当次交付；当面退还分散在动作与答话也要核销原单',()=>{
  const run=household();
  run(`turnTalk('晚晴，这里有三两银子，烦你代我送给方嫔。（亲手将三两银子交给晚晴）她若不收，就原数带回来。',[part('act','双手接过银锭，拢入袖中。'),part('say','娘娘放心，奴婢这就去。方嫔那里若推辞，奴婢原数捧回来便是。')],{dialogueFacts:[pay('晚晴',3,'晚晴，这里有三两银子，烦你代我送给方嫔。（亲手将三两银子交给晚晴）她若不收，就原数带回来。','双手接过银锭，拢入袖中。','方嫔','晚晴')]});`);
  assert.equal(run('state.protagonist.silver'),17);
  assert.equal(run('state.pending.length'),1);
  run(`turnTalk('（唤她折回来）且慢，今天先不送了。把你刚才收下的三两银子原数退还给我吧。',[part('act','回身掀帘，将三枚银锭原样捧出，托在掌心，垂首递到你面前'),part('say','娘娘既改了主意，奴婢原样奉还，一枚也没少。')],{dialogueFacts:[delivery('returned','L5')]});closeTalk();closeTalk();`);
  assert.equal(run('state.protagonist.silver'),20);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.dialogueReceipts.at(-1).stage'),'returned');
  assert.equal(run('relNumOf("方嫔")'),50);
});
test('代递原单的当面返还按归还语义结算，拒绝归还、计划归还、短款与转交他人不核销',()=>{
  for(const [reply,expected,change] of [
    ['回身从袖中取出那三两银子，双手捧还',20],
    ['从袖中取出三两银子，当面递还',20],
    ['将三两银子悉数奉还',20],
    ['说改日把三两银子交还',17],
    ['只拿出三两银子看了看',17],
    ['立在原地，不肯归还三两银子',17],
    ['将二两银子双手捧还',17,{amount:2}],
    ['将三两银子交还方嫔',17,{target:'晚晴'}],
  ]){
    const run=household();
    run(`turnTalk('请将这三两银子转交给方嫔。',[part('act','双手接过银子。')],{dialogueFacts:[pay('晚晴',3,'请将这三两银子转交给方嫔。','双手接过银子。','方嫔','晚晴')]});`);
    assert.equal(run('state.protagonist.silver'),17);
    run(`turnTalk('先不送了，把原来的三两银子还给我。',[part('act',${JSON.stringify(reply)})],
      {dialogueFacts:[{...delivery('returned','L4'),...${JSON.stringify(change??(expected===20?{}:{stage:'working',outcome:'pending'}))}}]});closeTalk();closeTalk();`);
    assert.equal(run('state.protagonist.silver'),expected,reply);
  }
});

test('专门玩法中已经结算的求助只供剧情承接，不再生成普通待办或再次兑现',()=>{
  const run=fixture();
  run(`const aidQuote='我替你递句话。', request='为「冒领宫物」一事向你求助。';
    player('娘娘近日安好？');say('多劳挂念。');
    sceneCtx.lines.push({who:'me',text:request,layoutHelp:'case-1'},{who:'npc',name:'方嫔',text:aidQuote,layoutHelp:'case-1'});
    const task={op:'add',actor:'npc',stage:'promised',effective:true,scope:'ordinary',basis:'L3',npc:'方嫔',speaker:'方嫔',source:'say',quote:aidQuote,topic:'请方嫔为冒领宫物一事递话',next:'下月有回音'};
    audit([],{},[task]);`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("Game.sceneItemReviewRows(sceneCtx).some(r=>r.text===aidQuote)"),false);
  assert.match(run('Game.sceneContextBlock({review:true})'),/已结算求助/);
  run(`player('请娘娘替我查一查这个月的茶叶份例。');say('这件差事我这就去办，下旬回话。');
    audit([],{},[{...task,basis:'L3',quote:'这件差事我这就去办，下旬回话。',topic:'查茶叶份例',next:'核对茶叶份例'}]);`);
  assert.equal(run('state.pending.length'),1);
  assert.match(run('state.pending[0].t'),/茶叶份例/);
});

test('旧档重复求助待办按承办人、案由和援助收据清理，其他差事保留',()=>{
  const run=fixture();
  run(`const title=RESPONSE_CASES.allotment.title;
    state.schemes=[{id:'case-1',firedTurn:4,response:{kind:'allotment',aid:[{id:'方嫔',points:5,role:'帮忙递话',speech:'我替你递句话。'}]}}];
    const item=(id,npc,t,quote)=>({id,t,createdTurn:4,dialogueTask:{actor:'npc',npc},work:{note:quote,next:'等回话',due:6}});
    state.pending=[item('repeat','方嫔','请方嫔为'+title+'一事递话','我替你递句话。'),
      item('other-case','方嫔','请方嫔为另一件事递话','我替你递句话。'),
      item('other-npc','沈美人','请沈美人为'+title+'一事递话','我替你递句话。'),
      item('new-action','方嫔','请方嫔查'+title+'的领物簿','我会查明白。')];
    pruneSettledResponseAidTasks(state);`);
  assert.equal(run('state.pending.length'),3);
  assert.equal(run("state.pending.some(x=>x.id==='repeat')"),false);
  assert.equal(run("settledResponseAidTask(state,'方嫔',title+'递话','我会去递话。')"),true);
  assert.equal(run("settledResponseAidTask(state,'方嫔',title+'查领物簿','我会去查。')"),false);
});
test('外宫宫人收下赏银，金额分档增加好感，收场不重扣，拒收不扣款',()=>{
  for(const [amount,gain] of [[1,1],[5,2],[20,5],[50,8]]){
    const run=fixture();
    run(`state.protagonist.silver=100;state.npcs.刘公公={name:'刘公公',rank:'太监总管',known:true};
      sceneCtx.who='刘公公';player('（递给刘公公${amount}两银子）公公辛苦，收着。');act('双手接过银子，收进袖中。','刘公公');say('奴才谢娘娘赏赐。','刘公公');audit([pay('刘公公',${amount},'（递给刘公公${amount}两银子）公公辛苦，收着。','双手接过银子，收进袖中。')]);audit()`);
    assert.equal(run('state.protagonist.silver'),100-amount);
    assert.equal(run('relNumOf("刘公公")'),gain);
    assert.equal(run('state.dialogueReceipts.length'),1);
  }
  const run=fixture();
  run(`state.npcs.刘公公={name:'刘公公',rank:'太监总管',known:true};sceneCtx.who='刘公公';
    player('赏你五两银子。');act('将银子原路推回。','刘公公');say('奴才不收。','刘公公');audit()`);
  assert.equal(run('state.protagonist.silver'),20);
  assert.equal(run('relNumOf("刘公公")'),null);
});
test('拜访宫人闲谈至少增好感一次，已增不叠加，离开无对话及负向反馈不加',()=>{
  const run=fixture();
  run(`state.npcs.刘公公={name:'刘公公',rank:'太监总管',known:true};sceneCtx.who=sceneCtx.visitId='刘公公';
   player('近日当值可辛苦？');say('劳娘娘惦记，奴才忙得过来。','刘公公');
   const close={changes:[],dialogueFacts:[{kind:'rapport',action:'staff',independent:true,result:'cordial',
     stage:'done',effective:true,basis:'L1',line:'L2'}]};reviewedDialoguePayloads.add(close);
   const bindClose=()=>bindDialogueEvidence(close,Game.sceneItemReviewRows(sceneCtx));bindClose();const snap=statSnapshot()`);
  assert.equal(run("settleStaffRapport({staffRapport:'neutral'},sceneCtx,snap)"),0);
  assert.equal(run("settleStaffRapport({},sceneCtx,snap)"),0);
  assert.equal(run('settleStaffRapport(close,sceneCtx,snap)'),1);
  assert.equal(run('relNumOf("刘公公")'),1);
  assert.equal(run('settleStaffRapport(close,sceneCtx,snap)'),0);
  run('state.turn++;sceneCtx.lines=[];player("（结束对话）")');
  assert.equal(run('settleStaffRapport(close,sceneCtx,statSnapshot())'),0);
  run('sceneCtx.lines=[];player("近日当值可辛苦？");say("劳娘娘惦记。","刘公公");close.dialogueFacts[0].quote="劳娘娘惦记。";bindClose();const b=statSnapshot();relSetNum("刘公公",3)');
  assert.equal(run('settleStaffRapport(close,sceneCtx,b)'),0);
  run('state.turn++;const c=statSnapshot();relSetNum("刘公公",2)');
  assert.equal(run('settleStaffRapport(close,sceneCtx,c)'),0);
});
test('赏银按模型给出的完成事实落账，未确认及错误受礼人不改变数值',()=>{
  const run=fixture();
  run(`state.protagonist.silver=278;state.npcs.沈拓={name:'沈拓',rank:'侍卫总领',known:true};sceneCtx.who='沈拓';
    const words='你们值守辛苦了。（递给他十两银子）拿去请兄弟们吃酒吧。';Game.recordLine('me',words);
    act('沈拓双手接过银锭，掂了掂，眉头几不可察地动了一下','沈拓');say('银子卑职收下，改日会按例记档。','沈拓');
    const f=pay('沈拓',10,words,'银子卑职收下，改日会按例记档。','沈拓','',true,'say');audit();`);
  assert.equal(run('state.protagonist.silver'),278);
  run("audit([{...f,target:'兄弟们'}]);audit([{...f,stage:'refused'}]);audit([{...f,amount:100,authorized:false}]);audit([{...f,amount:300}]);");
  assert.equal(run('state.protagonist.silver'),278);
  run('audit([f]);audit([f])');
  assert.equal(run('state.protagonist.silver'),268);
  assert.equal(run('state.npcs.沈拓.silver'),10);
  assert.equal(run('relNumOf("沈拓")'),2);
});
test('模型对半两、小数与间接表达的确认进入同一账务机制',()=>{
  for(const [text,amount,gain] of [['半两',.5,1],['3.75两',3.75,1],['三点五两',3.5,1],['七两半',7.5,2],['23.5两',23.5,5]]){
    const run=fixture();
    run(`state.protagonist.silver=100;state.npcs.刘公公={name:'刘公公',rank:'太监总管',known:true};sceneCtx.who='刘公公';
      const choice='（递给刘公公${text}银子）赏你吃茶。';player(choice);say('娘娘盛情，奴才却之不恭。','刘公公');
      const f=pay('刘公公',${amount},choice,'娘娘盛情，奴才却之不恭。','刘公公','',true,'say');audit([f]);audit([f]);`);
    assert.equal(run('state.protagonist.silver'),100-amount,text);
    assert.equal(run('relNumOf("刘公公")'),gain,text);
  }
  const run=silverFixture();
  run(`player('（将三点五两银子递给晚晴）替我转交给方嫔。');act('双手接过银子。','晚晴');audit([pay('晚晴',3.5,'（将三点五两银子递给晚晴）替我转交给方嫔。','双手接过银子。','方嫔','晚晴')]);reload();advance()`);
  assert.equal(run('state.protagonist.silver'),16.5);
  assert.equal(run('state.pending[0].proxyGift.amount'),3.5);
  assert.equal(run("report('returned','方嫔未收下，三点五两银子原数退回。','方嫔',3.5)"),true);
  assert.equal(run('state.protagonist.silver'),20);
  assert.equal(run('moveDialogueSilver(state,"player","",0.001)'),false);
});

test('独立模型账务复核按实际对话行号落账，结构错误不变更状态',()=>{
  const run=fixture();
  run(`state.npcs.周叙={name:'周叙',rank:'侍卫总领',known:false};sceneCtx.who='周叙';
    player('（把十两银子递给他）你们值守辛苦。');say('卑职替众人谢过娘娘。','周叙');
    const raw=JSON.stringify({payments:[{npc:'周叙',target:'周叙',carrier:'',amount:10,gift:true,status:'paid',basis:'L1',line:'L2'}]});
    const rows=Game.sceneItemReviewRows(sceneCtx),facts=parseDialogueReview(raw,['payments'],rows).dialogueFacts;audit(facts);audit(facts)`);
  assert.equal(run('state.protagonist.silver'),10);
  assert.equal(run('relNumOf("周叙")'),2);
  assert.throws(()=>run("parseDialogueReview(JSON.stringify({transfers:[{amount:100}]}),['payments'],rows)"));
});

test('同题不同承办人读档不合并，旁人不能代结，已结编号不复用',()=>{
  const run=fixture();
  run(`state.pending=['方嫔','沈美人'].map((npc,i)=>({id:'dialogue-task-4-'+i,t:'查问当值人',work:{due:6},dialogueTask:{npc,actor:'npc',scope:'ordinary'}}));
    reload();const q='方嫔已问明当值的是何人。';say(q,'沈美人');
    const done={op:'done',stage:'done',result:'success',id:'T1',line:'L1'};audit([],{},[done]);`);
  assert.equal(run('state.pending.length'),2);
  assert.equal(run('dialogueTaskEntries(state,sceneCtx).length'),1);
  run("sceneCtx.who='沈美人';say('当值之人我已查明。','沈美人');audit([],{},[{...done,id:'T2',line:'L2'}]);audit([],{},[{...done,id:'T2',line:'L2'}])");
  assert.equal(run('state.pending[0].dialogueTask.npc'),'方嫔');
  assert.equal(run('dialogueTaskEntries(state,sceneCtx).length'),0);
  assert.equal(run("sceneCtx.who='方嫔';dialogueTaskEntries(state,sceneCtx)[0].ref"),'T1');
  assert.equal(run("dialogueTaskRef(sceneCtx,{id:'new'})"),'T3');
  assert.equal(run('state.dialogueTaskClosed.length'),1);
});

test('原单改期需本人确认，撤回只认当面委托者，复核不重记',()=>{
  const run=fixture();
  run(`state.pending=[{id:'dialogue-task-4-1',t:'查问当值人',work:{due:5},dialogueTask:{npc:'方嫔',actor:'npc',scope:'ordinary'}}];
    player('把原单改到三旬后吧。');say('我改在三旬后给你准信。');
    const change={op:'update',stage:'rescheduled',actor:'npc',id:'T1',line:'L2',basis:'L1',wait:3,next:'等方嫔回话'};
    audit([],{},[{...change,wait:9}]);`);
  assert.equal(run('state.pending[0].work.due'),5);
  run('audit([],{},[change]);audit([],{},[change])');
  assert.equal(run('state.pending[0].work.due'),7);
  run(`const cancel={op:'done',stage:'withdrawn',result:'failed',id:'T1',source:'player',line:'L3'};
    sceneCtx.lines.push({who:'me',listener:'沈美人',text:'那桩差事到这里为止。'});audit([],{},[cancel]);`);
  assert.equal(run('state.pending.length'),1);
  run("sceneCtx.lines[2].listener='方嫔';audit([],{},[cancel]);audit([],{},[cancel])");
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.dialogueTaskClosed[0].stage'),'withdrawn');
  assert.equal(run('state.dialogueTaskClosed.length'),1);
});

test('同额独立授权各付一次，重复复核不扣款',()=>{
  const run=fixture();
  run(`const q='接过银钱收入袖中。',f={...pay('方嫔',1.5,'给你1.5两。',q),line:'L2',basis:'L1'};
    player('给你1.5两。');act(q);audit([f]);player('另给你1.5两。');act(q);
    const again={...f,line:'L4',basis:'L3',basisQuote:'另给你1.5两。',fresh:true};audit([f,again]);audit([again]);`);
  assert.equal(run('money()'),'[17,12]');
  assert.equal(run('state.dialogueReceipts.length'),2);
});

test('在途款未通知收件人，明确空待办不按字面补差事',()=>{
  const run=fixture();
  run(`dialogueReceipt(state,{npc:'沈美人',kind:'silver',payer:'player',carrier:'沈美人',target:'方嫔',stage:'working'},'银钱仍在途中');
    player('请你查问当值人。');say('我一定去查，下旬回话。');audit();`);
  assert.doesNotMatch(run('dialogueFactPrompt(state,sceneCtx)'),/银钱仍在途中/);
  assert.equal(run('state.pending.length'),0);
});

test('御前口头应允到期不能代下旨，持正式册命仍可按原条件结算',()=>{
  const run=fixture();
  run(`state.turn=5;state.time.month=2;state.time.xun='下旬';state.protagonist.rank='从九品官女子';
    state.protagonist.attributes.忌惮=99;state.rankProg={break:1,breakTurn:5,merit:1};state.relationships.皇帝.value=0;
    const title=promotionResult(rankLadder(state)),q='朕今日晋你为'+title+'。';
    state.pending=[{id:'dialogue-task-4-1',t:'待册命',work:{due:5},dialogueTask:{npc:'皇帝',actor:'npc',effect:{kind:'rank',rank:title}}}];
    dialogueEffectTick(state);dialogueEffectTick(state);`);
  assert.equal(run('state.protagonist.rank'),'从九品官女子');
  assert.equal(run('state.dialogueReceipts[0].stage'),'undecided');
  assert.equal(run('state.protagonist.silver'),20);
  run("say(q,'皇帝');audit([{kind:'rank',npc:'皇帝',target:'player',source:'say',stage:'done',decreed:true,quote:q,rank:title}])");
  assert.equal(run('rankTitleOf(state.protagonist.rank)'),run('title'));
});

test('一个交办行包含两件独立差事，简短答复绑定本人后分单，收场不重立',()=>{
  const run=fixture();
  run(`player('烦你核对值守名册，再问问晚膳时辰。');say('遵命。');
    const jobs=['核对值守名册','询问晚膳时辰'].map((topic,i)=>({op:'add',actor:'npc',scope:'ordinary',effective:true,stage:'promised',line:'L2',basis:'L1',part:i+1,topic,next:'等回话'}));
    audit([],{},jobs);audit([],{},jobs);`);
  assert.equal(run('state.pending.length'),2);
  assert.notEqual(run('state.pending[0].id'),run('state.pending[1].id'));
});
