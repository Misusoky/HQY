import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function yard(){
  const f=fixture();
  f.run(`cleanStart();state.turn=8;state.time={year:3,month:12,xun:'上旬'};
    state.energy=30;state.protagonist.silver=17.1;
    const g=CourtyardPlanting,notices=[],jobs=[],coin={name:'旧物',count:1,src:'旧赠'};
    const bag=state.inventory=[coin];
    Game._place='courtyard';UI.refreshCityStall=UI.renderSheet=UI.updateStatusbar=schedulePalaceNotices=()=>{};
    document.querySelector=()=>null;toast=t=>notices.push(t);
    let saveMode=true;persistCurrent=()=>{if(saveMode==='throw')throw Error('quota');return saveMode};
    const restore=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const rows=()=>g.garden(state);
    const buy=()=>g.buySeed('eastMarket','jasmine');
    const ask=()=>{Game._place='eastMarket';state.outsidePalace='pass';
      Game.confirmCityPurchase=()=>new Promise(resolve=>jobs.push(resolve))};
    const next=()=>{state.turn++;return g.tick(state,state.turn-1)};
    const seed=()=>{g.sendRequest('bean');next();g.act('sow',0,'bean')};
    const ripe=()=>{seed();g.act('tend',0);next();g.act('tend',0)};
    const stock=()=>[bag===state.inventory,state.inventory[0]===coin,state.inventory.map(x=>x.count),rows().plots[0]?.progress??null,state.energy];
    const sale=()=>[jobs.length,state.protagonist.silver,rows().seeds.jasmine||0,rows().market?.sold?.jasmine||0];`);
  return f;
}
test('领种、种植、照料或采收写档失败，原地恢复原作物、行囊引用与精力',()=>{
  const {run,json}=yard();
  run("saveMode=false;g.sendRequest('bean')");
  assert.equal(run('state.courtyardPlanting'),undefined);
  run("saveMode=true;g.sendRequest('bean');next();saveMode=false;g.act('sow',0,'bean')");
  assert.equal(run('rows().seeds.bean'),1);
  run("saveMode=true;g.act('sow',0,'bean');saveMode=false;g.act('tend',0)");
  assert.deepEqual(json('stock()'),[true,true,[1],0,30]);
  run("saveMode=true;g.act('tend',0);next();g.act('tend',0);saveMode=false;g.act('harvest',0)");
  assert.deepEqual(json('stock()'),[true,true,[1],2,10]);
  run("saveMode=true;g.act('harvest',0);g.act('harvest',0)");
  assert.deepEqual(json('stock()'),[true,true,[1,2],null,10]);
});
test('旧堆叠采收失败时只退回新增数量，存储异常可见，恢复后只领两份',()=>{
  const {run,json}=yard();
  run("ripe();g.act('harvest',0);const previous=bag[1];state.energy=30;ripe();saveMode='throw'");
  assert.throws(()=>run("g.act('harvest',0)"),/quota/);
  assert.deepEqual(json('stock()'),[true,true,[1,2],2,10]);
  run("saveMode=true;g.act('harvest',0)");
  assert.equal(run('bag[1]===previous'),true);
  assert.deepEqual(json('stock()'),[true,true,[1,4],null,10]);
});
test('两市确认只接受当前原档、本人、原地和本旬。双击、撤销、余额不足均不扣银占货',async()=>{
  for(const edit of ['state.turn++','state.time.month=1','state.protagonist={...state.protagonist}','Game._place="westMarket"',
    'state.outsidePalace=null','phase="RESOLVING"','state.protagonist.silver=1','saveMode=false','restore()','runEpoch++','']){
    const {run,json}=yard();
    const req=run('ask();buy()');
    run('buy();'+edit+';jobs[0]('+!!edit+')');
    await req;
    assert.deepEqual(json('sale()'),[1,edit==='state.protagonist.silver=1'?1:17.1,0,0],edit);
    assert.equal(run('state.inventory.length'),1);
  }
});
test('同月跨旬和读档仍限两份，换年才补货，分银准确，拒绝错月与异常金额',async()=>{
  const {run,json}=yard();
  run('ask()');
  for(let i=0;i<2;i++){
    const buy=run('buy()');run('jobs.at(-1)(true)');await buy;
    run('restore();state.turn++;state.time.xun="下旬"');
  }
  await run('buy()');
  assert.deepEqual(json('sale()'),[2,5.1,2,2]);
  run('state.protagonist.silver=28;state.time={year:4,month:1,xun:"上旬"}');
  assert.equal(run('g.buy(state,"eastMarket","jasmine","3-12").ok'),false);
  const again=run('buy()');run('jobs.at(-1)(true)');await again;
  assert.deepEqual(json('sale()'),[3,22,3,1]);
  for(const bad of ['Infinity','-1','NaN','6.333']){
    assert.equal(run('state.protagonist.silver='+bad+';g.buy(state,"eastMarket","jasmine",marketKey()).ok'),false);
  }
  assert.equal(run('rows().market.sold.jasmine'),1);
  assert.equal(run('state.protagonist.silver=20;state.courtyardPlanting.market.sold.jasmine=-2;g.buy(state,"eastMarket","jasmine",marketKey()).ok'),false);
});
test('破损及已交旧单不补送或堵住领种，快进仍按实际可玩旬照料一次',()=>{
  for(const request of ['{id:"jasmine",arrival:9}','{id:"bean",arrival:"9"}','{id:"bean",arrival:8}','{id:"bad",arrival:9}']){
    const {run,json}=yard();
    run(`state.time.fastMonth=true;state.courtyardPlanting={checked:8,request:${request},seeds:{bean:1}};
      g.sendRequest('gourd');const once=next(),again=g.tick(state,8);restore();
      g.act('sow',0,'bean');g.act('tend',0);g.act('tend',0)`);
    assert.deepEqual(json('[once.length,again.length,rows().seeds.gourd,rows().seeds.bean,rows().plots[0].progress,state.energy]'),[1,0,1,0,1,20]);
  }
});
