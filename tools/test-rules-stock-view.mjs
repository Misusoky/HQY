import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function bag(){
  const f=fixture();
  f.run(`cleanStart();state.inventory=[];state.protagonist.points=500;
    const detail=i=>UI.sheetItemDetail(i);
    const stock=(name,more={})=>itemFlags({name,count:1,src:'商城购入',...more});
    const notes=[];
    toast=x=>notes.push(x);schedulePalaceNotices=()=>{};
    Object.assign(UI,{markHtml:x=>x,flashDeltas(){},updateStatusbar(){},sheetBack(){},renderSheet(){},actResult(){}});
    $('#shiftEmpPersona').closest=()=>null;
    const input=()=>{$('#shiftEmpPersona').value='歌舞散后常独坐良久。'};
    const emperor=state.world.emperor,persona=emperor.persona;
    const shift=()=>{state.inventory=[stock('移性符',{count:2})];Game.useItem(0);input()};
    const gameState=()=>[state.energy,state.protagonist.silver,state.protagonist.points,state.inventory,state.world.emperor];
    const read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const own=(name,more={})=>state.inventory.push(itemFlags({name,count:1,pawnable:true,...more}));`);
  const button=(build,match)=>{
    const handler=[...f.run(build).matchAll(/onclick="([^"]+)"/g)].map(m=>m[1]).find(x=>x.includes(match));
    assert.ok(handler,build+' 缺少 '+match);
    return ()=>f.run(handler);
  };
  return {...f,button};
}

test('物品详情按画面中的原件典卖。双击、换物、同名不同来源、关闭和读档不卖掉下一件',()=>{
  for(const change of ['','state.inventory[0]={...state.inventory[0]}',"state.inventory[0].src='宫中所赐'",
    "state.inventory[0].count++","state.turn++","detail(1)",'UI.closeSheet()','read()']){
    const {run,json,button}=bag();
    run("own('绣帕',{src:'母亲'});own('绣帕',{src:'自制'})");
    const sell=button('detail(0)','Game.pawnItem');
    if(change)run(change);
    const initial=json('gameState()');
    sell();sell();
    if(change)assert.deepEqual(json('gameState()'),initial,change);
    else{
      assert.equal(run('state.inventory.length'),1);
      assert.equal(run("state.inventory[0].src"),'自制');
      assert.equal(run("soldNotes.length"),1);
      assert.equal(run('state.protagonist.silver'),initial[1]+run("pawnPrice({name:'绣帕'})"));
    }
  }
});

test('旧陈设与启用按钮不能让同位置另一件作品上墙，或反复切换效用',()=>{
  const {run,button}=bag();
  run(`own('秋山',{src:'墨妙斋',workType:'画',crafted:true});
    own('夏雨',{src:'墨妙斋',workType:'画',crafted:true});`);
  const first=button("UI.sheetRoomDisplay('画作')","Game.toggleDisplay(0)");
  first();first();
  assert.equal(run("state.inventory[0].displayed"),true);
  const next=button('detail(1)','Game.toggleDisplay');
  next();next();
  assert.equal(run('state.inventory[0].displayed'),undefined);
  assert.equal(run('state.inventory[1].displayed'),true);
  assert.doesNotMatch(run('detail(1)'),/Game\.pawnItem/);
  assert.match(run('detail(1)'),/先收起陈设/);
  run("own('香扣',{durable:true,equipped:true})");
  const off=button('detail(2)','Game.toggleEquip');
  off();off();
  assert.equal(run("state.inventory[2].equipped"),false);
  const on=button('detail(2)','Game.toggleEquip');
  run("state.inventory[2]={...state.inventory[2]}");
  on();assert.equal(run('state.inventory[2].equipped'),false);
  assert.equal(run("displayKind({...state.inventory[0],pawned:true})"),'');
});

test('商城与宫市按原报价和当前库存单次结算，重开的页面可以正常再购',()=>{
  const {run,button,json}=bag();
  run(`refreshShop(state);const idx=state.system.shop.findIndex(x=>x.name==='玉容散');
    const price=state.system.shop[idx].cost;state.market={ym:marketKey(),version:MARKET_VERSION,
      items:[{name:'冰糖葫芦',kind:'食物',stock:2,price:4,tier:'寻常'}]};`);
  const shop=button("UI.sheetShopDetail(idx)",'Game.buyItem');
  shop();shop();
  assert.deepEqual(json("[state.protagonist.points,state.inventory[0].count]"),[500-run('price'),1]);
  const more=button("UI.sheetShopDetail(idx)",'Game.buyItem');
  more();
  assert.deepEqual(json("[state.protagonist.points,state.inventory[0].count]"),[500-run('price')*2,2]);
  const use=button("UI.sheetShopDetail(idx)",'Game.useItem');
  run('state.inventory.unshift(stock("驻颜膏"))');use();
  assert.equal(run("state.protagonist.attributes.外貌"),65);
  const quote=button("UI.sheetMarketDetail(0)",'Game.buyMarketItem');
  run('state.market.items[0].price=8');
  quote();
  assert.equal(run('state.protagonist.silver'),30);
  const buy=button('UI.sheetMarketDetail(0)','Game.buyMarketItem');
  buy();buy();
  assert.deepEqual(json("[state.protagonist.silver,state.market.items[0].stock]"),[22,1]);
  const stale=button('UI.sheetMarketDetail(0)','Game.buyMarketItem');
  run('state.time.month++');stale();
  assert.equal(run('state.protagonist.silver'),22);
});

test('移性符按原帝设和原符确认，空白可继续改写，取消、再点与旧确认不重复消耗',()=>{
  const {run}=bag();
  run("shift();$('#shiftEmpPersona').value=' ';Game.confirmShiftCharm()");
  assert.equal(run("state.inventory[0].count"),2);
  assert.equal(run("!!Game._shiftItem"),true);
  run('Game.closeShiftCharm();input();Game.confirmShiftCharm()');
  assert.equal(run("emperor.persona===persona&&state.inventory[0].count===2"),true);
  run("shift();Game.confirmShiftCharm();Game.confirmShiftCharm()");
  assert.equal(run("state.inventory[0].count"),1);
  assert.equal(run('emperor.persona'),'歌舞散后常独坐良久。');
  assert.equal(run('Game._shiftItem'),null);
});

test('移性符和即效道具不能取用旧窗口、已典卖的物件、同名线索、手作、信物及不属于本档的物件',()=>{
  for(const change of ['read()','cancelInFlight()','state.turn++','state.inventory[0]={...state.inventory[0]}',
    "state.inventory[0].count=1","state.inventory[0].plotId='原案'","state.inventory[0].pawned=true",
    "emperor.dead=true","emperor.persona='另一次改写'","state.world.emperor={...emperor}"]){
    const {run,json}=bag();
    run('shift();'+change);
    const before=json('gameState()');
    run('Game.confirmShiftCharm()');
    assert.deepEqual(json('gameState()'),before,change);
  }
  const {run}=bag();
  for(const flag of ['mat','crafted','pawned','pieceId','plotId','heqinRelic','keepsake','hiddenFormula','displayed']){
    run(`state.inventory=[stock('玉容散',{${flag}:true})];Game.useInstant(0)`);
    assert.equal(run('state.protagonist.attributes.外貌'),65,flag);
    assert.equal(run('state.inventory[0].count'),1,flag);
  }
});

test('益气丸补到同一气血上限，缺失根基的旧人物不会白耗药，满额不扣',()=>{
  for(const [base,expected] of [[0,63],[undefined,63],[60,60],[130,63],[58,58]]){
    const {run}=bag();
    run(`state.protagonist.constitutionBase=${base};state.protagonist.attributes.体质=58;
      state.inventory=[stock('益气丸',{count:2})];Game.useInstant(0);Game.useInstant(0)`);
    assert.equal(run('state.protagonist.attributes.体质'),expected);
    assert.equal(run('state.inventory[0].count'),expected===58?2:1);
    assert.equal(run('state.itemUseTurn===state.turn'),expected!==58);
  }
});
