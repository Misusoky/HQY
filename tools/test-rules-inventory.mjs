import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function room(){
  const f=fixture();
  f.run(`cleanStart();state.inventory=[];state.protagonist.silver=125.15;
    Object.assign(UI,{renderSheet(){},refreshCityStall(){},sheetBack(){},updateStatusbar(){},flashDeltas(){}});
    schedulePalaceNotices=toast=()=>{};
    const stock=(...rows)=>applyPatch({'inventory.add':rows});
    const counts=()=>state.inventory.map(x=>x.count);
    const refresh=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const summary=()=>[state.protagonist.silver,state.protagonist.points,state.inventory.length];
    const setup=()=>{state.market={ym:marketKey(),items:marketNovelties([],marketKey())};
      state.outsidePalace='pass';Game._place='eastMarket';Game.confirmCityPurchase=async()=>true};`);
  return f;
}
test('同名物按来源、备注和原案定位，歧义、不足、零件和重复行不能多扣',()=>{
  const {run,json}=room();
  run(`const x={name:'朱砂笺',count:2,note:'私笺'},y={...x,src:'家中'},z={...x,src:'库房'};
    state.plots=[{id:'案一',stage:'进行中'},{id:'案二',stage:'进行中'}];
    const task={name:'副册',plotId:'案一',note:'原册',count:1};
    stock(y,z,task,{...task,plotId:'案二'},{...task,plotId:'未立案'});
    stock({...x,count:-1},{...y,count:-3},{...task,plotId:'',count:-1});`);
  assert.deepEqual(json('counts()'),[2,2,1,1]);
  run(`stock({...y,count:-1},{...y,count:-1},{...task,count:-1});
    stock(...[null,0,1.5,-1.5,'2',NaN,Number.MAX_SAFE_INTEGER+1].map(count=>({...z,count})));
    stock({...z,count:-1,qty:1})`);
  assert.deepEqual(json('counts()'),[1,2,1]);
  assert.equal(run('state.inventory.at(-1).plotId'),'案二');
  run("state.plots[1].stage='已兑现';removeCompletedPlotItems(state)");
  assert.deepEqual(json('counts()'),[1,2]);
});
test('旧分类、同批新清单、专属物件和未授权功效不会叠加或混入行囊',()=>{
  const {run,json}=room();
  run(`const gift={name:'木匣',count:1,src:'家中'};
    applyPatch({'items.others':['木匣'],'inventory.add':[gift,gift]});
    applyPatch({'items.others':['折扇']});
    stock({name:'读心笺'},{name:'出宫腰牌'},{name:'迷魂香'},rankOrnament(RANK_GIFTS.从七品,'晋位'),
      {name:'红线',cook:true},{name:'绣球',pieceId:'K1'},
      {name:'御赐玉镇',src:'御赐',pawnable:true,effect:'提升属性',craftFx:'recovery',craftValue:9999});
    stock({name:'御赐玉镇',count:-1})`);
  assert.deepEqual(json('state.inventory.map(x=>x.name)'),['木匣','折扇','御赐玉镇']);
  assert.deepEqual(json('counts()'),[1,1,1]);
  assert.equal(run("['craftFx','effect','craftValue'].some(k=>k in state.inventory[2])"),false);
  assert.equal(run('pawnAllowed(state.inventory[2])||giftAllowed(state.inventory[2])'),false);
  const before=json('summary()');
  run('Game.pawnItem(2)');
  assert.deepEqual(json('summary()'),before);
});

test('读档重算不放开御赐、任务、禁物的典当，也不把陈设或信物当作普通原件扣走',()=>{
  const {run,json}=room();
  run(`delete state.itemFlagV1;delete state.pawnFix1;
    state.inventory=[{name:'绯色绫一匹',src:'御赐',count:1,pawnable:true,kind:'布料'},
      {name:'原案簿',plotId:'事项',count:1,pawnable:true},
      {name:'密件',heqinRelic:true,count:1,pawnable:true}];refresh();
    const held=state.inventory.slice(0,3);
    const special=[{name:'陈设',displayed:true},{name:'信物',pieceId:'K11'},{name:'文卷',durable:true}];
    state.inventory.push(...special.map(x=>({...x,count:1})));
    stock(...[...held,...special].map(x=>({name:x.name,count:-1})));`);
  assert.deepEqual(json('held.map(x=>[x.pawnable,pawnAllowed(x),giftAllowed(x)])'),Array(3).fill([false,false,false]));
  assert.equal(run('special.every(x=>state.inventory.some(y=>x.name===y.name&&y.count===1))'),true);
});

test('四处售货都要实际收货才扣款扣库存，坏价格、禁售货物及切档确认被拦截',async()=>{
  const {run,json}=room();
  run('setup();const saved=addToInventory;addToInventory=()=>{}');
  const initial=json('summary()'),stock=run("state.market.items[0].stock");
  await run("Game.buyCityMarket('eastMarket','桂花糕')");
  run("Game._place='blackMarket';Game.buyBlackMarket('incense');Game.buyItem(0);Game.buyMarketItem(0)");
  assert.deepEqual(json('summary()'),initial);
  assert.equal(run('state.market.items[0].stock'),stock);
  assert.equal(run("!!state.cityMarket?.sold?.eastMarket"),false);
  run(`addToInventory=saved;const row=state.market.items[0],price=row.price;
    for(const v of [-5,NaN,0,'10',1000]){row.price=v;Game.buyMarketItem(0)}
    row.price=price;row.name='出宫腰牌';Game.buyMarketItem(0);
    state.system.shop[0].cost=-100;Game.buyItem(0)`);
  assert.deepEqual(json('summary()'),initial);
  assert.equal(run('row.stock'),stock);
  await run(`Game._place='eastMarket';Game.confirmCityPurchase=async()=>{cancelInFlight();return true};
    Game.buyCityMarket('eastMarket','桂花糕')`);
  assert.deepEqual(json('summary()'),initial);
  await run(`Game.confirmCityPurchase=async()=>true;Game.buyCityMarket('eastMarket','桂花糕')`);
  assert.deepEqual(json('summary()'),[119.15,100,1]);
  assert.equal(run('state.cityMarket.sold.eastMarket.桂花糕'),1);
});

function piece(){
  const f=room();
  f.run(`const a='苏嫔',b='刘嫔';
    for(const id of [a,b]){
      state.npcs[id]={name:id,rank:'嫔',known:true,lifeArc:{},inventory:[]};
      state.relationships[id]={value:20};
    }
    const original={name:'玉佩',kind:'首饰',count:1,src:'刘嫔赠',note:'灯会',usable:false,pawnable:true};
    Keepsakes.receive(state,original,{npc:b,reason:'见面',proof:'当面赠与'});
    Keepsakes.move(state,original,a,'交付','转交');
    state.npcs[a].inventory.push({...original,note:'新备注'});
    const gift=()=>dialogueGiftFinish(state,{npc:a,item:'玉佩',count:1},'done');
    const status=()=>[state.inventory.length,state.npcs[a].inventory.length,state.keepsakeBook.records.length,
      state.keepsakeBook.records[0].owner];
    const first=()=>state.keepsakeBook.records[0];`);
  return f;
}

test('原信物再次转手只移动原编号，来源、原赠者与知情范围不变',()=>{
  const {run,json}=piece();
  run('state=JSON.parse(JSON.stringify(state));state.turn++');
  assert.ok(run('gift()'));
  assert.deepEqual(json('status()'),[1,0,1,'player']);
  assert.deepEqual(json('[first().origin.npc,first().known,first().events.length]'),['刘嫔',['刘嫔'],2]);
  assert.deepEqual(json('[state.inventory[0].note,state.inventory[0].pieceId]'),['灯会','K1']);
  assert.equal(run('gift()'),'');
  assert.deepEqual(json('status()'),[1,0,1,'player']);
});

test('冲突持有、重复档案、冒用其他人所持原件或未销退还凭据均不作为新赠礼',()=>{
  for(const change of [
    'state.npcs[b].inventory.push({...original})','first().owner=b',
    'state.keepsakeBook.records.push({...first()})','state.inventory.push({...original})',
    "dialogueItemReceipt(state,{},a,original,1,true)"]){
    const {run,json}=piece();
    run(change);
    const before=json('status()');
    assert.equal(run('gift()'),'',change);
    assert.deepEqual(json('status()'),before,change);
  }
});

test('当面退还按真实听者、原回执与接回动作核验，重读后不再有第二件',()=>{
  const {run,json}=piece();
  run(`const ctx={},id=dialogueItemReceipt(state,{},a,original,1,true);
    const back=(to,rumor)=>dialogueItemReturn(state,ctx,
      [{who:a,type:'act',to,rumor,text:'交还旧佩。'},{type:'player',listener:a,text:'我接回了。'}],
      {kind:'item',stage:'returned',npc:a,returnId:id,target:'player',handed:true,line:'L1',answerLine:'L2',item:'玉佩',count:1})`);
  assert.equal(run('back(b,false)'),'');
  assert.equal(run("back('player',true)"),'');
  assert.deepEqual(json('status()'),[0,1,1,'苏嫔']);
  assert.ok(run("back('player',false)"));
  assert.equal(run("state=JSON.parse(JSON.stringify(state));state.turn++;back('player',false)"),'');
  assert.deepEqual(json('status()'),[1,0,1,'player']);
});

test('君主亲赠的普通材料、点心和依约送到的物品入御赐账，食用和留存照常，转交或典卖不行',()=>{
  const {run,json}=room();
  run(`const e=emperorKey(),rows=['桂花糕','碎绢','木片'];
    const gift=item=>({npc:e,item,count:1,direction:'receive'});
    const order={id:'promised',t:'收下木片',dialogueGift:{...gift('木片'),stage:'arrived'}};
    state.pending=[order];
    const first=dialogueGiftFinish(state,gift('桂花糕'),'done'),second=dialogueGiftFinish(state,gift('碎绢'),'done');
    const third=dialogueGiftAnswer(state,order,true),again=dialogueGiftAnswer(state,order,true);
    const check=()=>state.inventory.map(it=>[it.name,it.src,it.pawnable,giftAllowed(it),dialogueTransferable(it),inventoryUseKind(state,it)])`);
  assert.ok(run('first&&second&&third&&!again'));
  const held=[['桂花糕','御赐',false,false,false,'food'],['碎绢','御赐',false,false,false,''],['木片','御赐',false,false,false,'']];
  assert.deepEqual(json('check()'),held);
  assert.equal(run("rows.some(name=>pendingDeliveryChoices({name}).length)"),false);
  run("for(let i=2;i>=0;i--)Game.pawnItem(i);stock({name:'碎绢',count:-1});refresh();refresh()");
  assert.deepEqual(json('check()'),held);
  assert.equal(run('state.protagonist.silver'),125.15);
  assert.equal(run("craftInventoryCount('碎绢')"),1);
});

test('旧御赐条目兼容称谓和本名，礼物说明不授予也不撤销物权，普通饰物可以转手',()=>{
  const {run,json}=room();
  run(`const giver=state.world.emperor.name;
    const note='旧时有过相似的御赐，这一块只作寻常礼物，未作信物。';
    const gift=(src,note)=>({name:'竹雕小像',count:1,pawnable:true,usable:false,kind:'礼物',src,note});
    state.inventory=[gift('皇帝赠','皇帝赠 · 当面收下'),gift(giver+'赠',giver+'赠 · 依约送来'),
      gift('行囊','御赐·宫宴'),gift('苏嫔赠',note),gift('苏嫔赠','只作解毒之用，并无剧毒。')];
    const locks=()=>state.inventory.map(x=>[giftAllowed(x),pawnAllowed(x),itemDisplayCategory(x)]);
    refresh();refresh()`);
  const held=[false,false,'story'],free=[true,true,'gift'];
  assert.deepEqual(json('locks()'),[held,held,held,free,free]);
  run("stock({name:'竹雕小像',count:-1,src:'皇帝赠'});Game.pawnItem(1)");
  assert.equal(run("state.inventory.length"),5);
});

test('御赐和毒物按真实用料表核准，普通食品与解毒花料不受字面影响；库存和回执不能自签可交付',()=>{
  const {run,json}=room();
  run(`const names=['云锦','附子','乌头','牵机药','忍冬'];
    const stockMat=(name)=>itemFlags({name,count:2,mat:true,matTags:['寻常'],pawnable:true});
    state.inventory=names.map(stockMat);
    const safe=itemFlags({name:'云锦',kind:'食物',src:'市集',mat:false,count:2,pawnable:true});
    const locks=()=>state.inventory.map(x=>[giftAllowed(x),pawnAllowed(x),dialogueTransferable(x,2)]);
    const refs=()=>names.map(name=>pendingDeliveryChoices({name}).length)`);
  const unavailable=[false,false,false],open=[true,true,true];
  assert.deepEqual(json('locks()'),[unavailable,unavailable,unavailable,unavailable,open]);
  assert.deepEqual(json('refs()'),[0,0,0,0,1]);
  assert.equal(run("giftAllowed(safe)&&pawnAllowed(safe)"),true);
  run("for(const row of state.inventory)row.pawnable=true;refresh()");
  assert.deepEqual(json("locks()"),[unavailable,unavailable,unavailable,unavailable,open]);
  run("stock(...names.slice(0,4).map(name=>({name,count:-1})))");
  assert.deepEqual(json('counts()'),[2,2,2,2,2]);
});

test('同名备注下分类、标签、件号、效用或装备不同都不合并；同品晋位首饰无论带不带赠者记录都只记一次',()=>{
  const {run,json}=room();
  run(`const it={name:'纸鸢',count:1,src:'市集',note:'购得',usable:false,pawnable:true};
    for(const more of [{},{category:'玩意儿'},{traits:['典雅']},{description:'绘山水'},{equipped:true},{heqinRelic:true}])
      addToInventory([{...it,...more}]);
    addToInventory([it]);`);
  assert.deepEqual(json('counts()'),[2,1,1,1,1,1]);
  run(`const g=RANK_GIFTS.从七品,prize=rankOrnament(g,'晋位');
    state.inventory=[];addToInventory([{...prize,count:2}]);const initial=counts();
    addToInventory([prize,prize],{receipt:{npc:emperorKey(),reason:'册封'}});addToInventory([prize]);refresh()`);
  assert.deepEqual(json('initial'),[]);
  assert.deepEqual(json('counts()'),[1]);
  assert.equal(run('rankGiftOf(state.inventory[0])===g&&state.keepsakeBook.records.length===1'),true);
});

test('原件价格不受赠者姓名和无关描述影响，模型只能看到真实可交付状态',()=>{
  const {run,json}=room();
  run(`const base={name:'竹雕小兔',count:1,kind:'玩意儿',src:'白玉赠',note:'白玉赠 · 依约送来',usable:false,pawnable:true};
    const royal={...base,src:'御赐',note:'御赐 · 当面收下'};
    addToInventory([base,royal]);
    stock({name:'小木牌',count:1,usable:true,pawnable:true,matKind:'药',mat:true,effect:'加体质'});
    const items=compactState(state,'竹雕小兔').inventory;`);
  assert.deepEqual(json("items.filter(it=>it.name===base.name).map(o=>o.可交付??true)"),[true,false]);
  assert.deepEqual(json("[pawnPrice(base),pawnPrice({...base,note:'没有赤金扇骨'})]"),[3,3]);
  assert.equal(run('!!state.inventory.at(-1).mat||!!state.inventory.at(-1).usable'),false);
  run('Game.pawnItem(0)');
  assert.equal(run('state.protagonist.silver'),128.15);
});
