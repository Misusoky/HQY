import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function appearance(){
  const f=fixture();
  for(const name of ['fit-portraits','dressing'])f.run(readFileSync('js/'+name+'.js','utf8'));
  f.run(`const Fitting={dressingEnabled:true,freeLooks:true};
    cleanStart();state.inventory=[];state.dressLayers={};
    const stock=(name,count=1)=>itemFlags({...Dressing.stock(name),name,count});
    const old=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const item=stock('桃枝绢花'),paint=stock('桃花胭脂');
    const give=()=>Keepsakes.receive(state,item,{npc:'皇帝',category:'首饰',reason:'赐花'});
    const hold=(it,part='hair')=>({part,item:{...it,count:1},index:0,before:'original'});
    const counts=()=>state.inventory.map(x=>[x.name,x.count]);`);
  return f;
}

test('二十四种梳妆用品分部位取候选，发饰不配妆，妆品不换发，玉佩不进入梳妆',()=>{
  const {run,json}=appearance();
  assert.deepEqual(json("['hair','makeup'].map(k=>Dressing.ornaments.filter(it=>it.part===k).length)"),[20,4]);
  assert.equal(run(`Dressing.ornaments.every(({name,part,tier,city})=>{
    const a=stock(name),b=part==='hair'?'makeup':'hair',picks=Dressing.choices(part,'original',a);
    return dressingAllowed(a,part)&&!dressingAllowed(a,b)&&picks.length===20&&
      new Set(picks.map(x=>x.name)).size===20&&picks.every(x=>x.keywords&&x.id!=='original')&&
      !Dressing.choices(b,'original',a).length&&cityMarketStalls(city).some(x=>x.goods.some(g=>g[0]===name))
  })`),true);
  assert.equal(run("dressingAllowed({name:'家传玉佩',kind:'首饰',count:1})"),false);
  assert.equal(run("Dressing.partOf({name:'宫花一匣'})"),'hair');
  assert.equal(run("Dressing.partOf({name:'曲水银叶簪'})"),'hair');
});
test('十八品阶专属发式由实物授权，普通商品、失物与错误标签均不能解锁',()=>{
  const {run}=appearance();
  assert.equal(run('Dressing.exclusive.size'),18);
  assert.equal(run(`Object.values(RANK_GIFTS).every(g=>{
    const it=rankOrnament(g,'册命');state.inventory=[it];
    const owned=Dressing.available(state,g.hair)&&Dressing.choices('hair','original',it)[0]?.id===g.hair&&
      !Dressing.choices('makeup','original',it).length;
    it.src='市集';
    return owned&&!Dressing.available(state,g.hair)&&!Dressing.ornaments.some(o=>o.name===g.name)
  })`),true);
});
test('旧版发妆借用品按原件各归还一次，重复读档与饰品残留不会复制序号',()=>{
  const {run,json}=appearance();
  run(`give();state.dressLayers={hair:'guiyan',makeup:'chunxing',ornaments:{hair:hold(item),makeup:hold(paint,'makeup')}};
    old();old();`);
  assert.deepEqual(json("counts().sort()"),[['桃枝绢花',1],['桃花胭脂',1]].sort());
  assert.deepEqual(json("['hair','makeup'].map(k=>state.dressLayers[k])"),['guiyan','chunxing']);
  assert.equal(run("state.dressLayers.ornaments"),undefined);
  run("state.dressLayers.ornament=hold(item);old();old()");
  assert.equal(run("state.inventory.filter(it=>it.pieceId===item.pieceId).length"),1);
  assert.equal(run("dressingAllowed(state.inventory.find(it=>it.pieceId),'hair')"),true);
  run("state.inventory.push({...item})");
  assert.equal(run("dressingAllowed(state.inventory.find(it=>it.pieceId),'hair')"),false);
});
test('他人持有的信物不能被旧衣装取回，凭旧引用不能识出或绑定首饰',()=>{
  const {run}=appearance();
  run(`give();state.dressLayers={hair:'guiyan',ornament:hold(item),hairPiece:item.pieceId};
    state.keepsakeBook.records[0].owner='旁人';old();old();`);
  assert.equal(run('state.inventory.length'),0);
  run("state.inventory.push(item);Keepsakes.bindHair(state,item.pieceId)");
  assert.equal(run('state.dressLayers.hairPiece'),undefined);
  assert.equal(run("Keepsakes.context(state,['皇帝'])"),undefined);
  assert.equal(run("dressingAllowed(item,'hair')"),false);
});
