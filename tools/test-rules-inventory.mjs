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
