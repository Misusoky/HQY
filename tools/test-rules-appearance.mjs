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

test('不用新版梳妆入口重造旧档。单件、双件、同款两件和异源同名实物按当初份数退还，旬首和当前进度互不影响',()=>{
  for(const mode of ['one','two','stack','loose','mixed']){
    const {run,json}=appearance();
    run(`const source='${mode}',jade=itemFlags({name:'家传玉佩',count:1,src:'母家',note:'母亲旧物',pawnable:false}),
      other={...jade,src:'宫中',note:'旧年所赠'},card={name:'绢帕',count:1,note:'亲手所绣'};
      const pair=source==='loose'?[other,jade]:[jade,other];
      const two=['two','loose'].includes(source),single=source==='one';
      const layered=source==='mixed'?[item,paint]:two?pair:[jade,jade];
      const expected=[...layered.slice(0,single?1:2),...(two?[]:[other]),card];
      state.inventory=two?[card]:[other,card];
      const first=hold(layered[0]),last={...hold(layered[1],'makeup'),index:1};
      state.dressLayers={top:'haitang',hair:'guiyan',makeup:'chunxing',
        ...single?{ornament:first}:{ornaments:{hair:first,makeup:last}}};
      const checkpoint=cloneGameData(state);
      const describe=it=>[it.name,it.src,it.note];
      const what=s=>s.inventory.flatMap(it=>Array.from({length:it.count},()=>describe(it)));
      const release=s=>{releaseFittingItems(s);releaseFittingItems(s);return what(s)}`);
    assert.deepEqual(json('release(state)'),json('expected.map(describe)'),mode);
    assert.deepEqual(json('release(checkpoint)'),json('expected.map(describe)'),mode);
    assert.deepEqual(json('state.dressLayers'),{top:'haitang',hair:'guiyan',makeup:'chunxing'});
    run('old();old()');
    assert.deepEqual(json('what(state)'),json('expected.map(describe)'),mode);
    assert.equal(run('acquiredThisTurn.length'),0);
  }
});

test('旧发饰仍由本人佩戴才沿用原件和知情人。重复序号、他人库存与失物不冒认赠者或从别处取回',()=>{
  for(const change of ['', 'state.npcs[Object.keys(state.npcs).find(id=>npcLifeEligible(id))].inventory=[{...item}]','state.keepsakeBook.records[0].owner="lost"',
    'state.dressLayers.hair="wanji"','state.keepsakeBook.records.push({...state.keepsakeBook.records[0]})']){
    const {run}=appearance();
    run(`give();state.dressLayers={hair:'guiyan',ornament:hold(item)};${change};old();old()`);
    if(!change){
      assert.equal(run('state.dressLayers.hairPiece'),run('item.pieceId'));
      assert.equal(run("Keepsakes.context(state,['皇帝']).穿戴[0].知情[0].缘由"),'赐花');
      assert.equal(run("Keepsakes.context(state,['别宫内侍']).穿戴[0].知情.length"),0);
    }else{
      assert.equal(run("Keepsakes.context(state,['皇帝'])"),undefined,change);
      assert.equal(run('state.dressLayers.hairPiece'),undefined,change);
      if(!change.includes('hair='))assert.equal(run('state.inventory.length'),0,change);
    }
  }
});

test('读档清走名册外没有身份的临时称谓，不因此让已登记为本人的原件消失',()=>{
  const {run}=appearance();
  run(`give();state.dressLayers={hair:'guiyan',ornament:hold(item)};
    state.npcs.方嫔={inventory:[{...item}]};old();old()`);
  assert.equal(run("state.npcs.方嫔"),undefined);
  assert.equal(run("state.inventory.filter(x=>x.pieceId===item.pieceId).length"),1);
  assert.equal(run("Keepsakes.context(state,['皇帝']).穿戴[0].知情[0].缘由"),'赐花');
});

function festival(){
  const f=appearance();
  f.run(`state.time.year=1;state.time.month=12;state.time.xun='下旬';state.time.fastMonth=false;
    state.protagonist.skills={琴:100,棋:90};phase='EVENT_CHOICE';sceneCtx={banquet:festivalOf(state.time),who:'皇帝',lines:[]};
    state.energy=80;const notes=[],remove=(missing)=>{state.inventory=Dressing.ornaments.filter(x=>x.name!==missing).map(o=>stock(o.name))};
    const perform=()=>Game.festPerform('琴',null,'');
    Math.random=()=>0;toast=schedulePalaceNotices=()=>{};
    Object.assign(Game,{sayNarrative(){},renderSceneOpts(){},renderActChip(){},bubble(k,n,t){if(k==='sys')notes.push(t)}});
    Object.assign(UI,{closeSheet(){},updateStatusbar(){},flashDeltas(){}});`);
  return f;
}
test('节宴按现行发饰和妆品目录补缺。亲赐入囊一次，不能典卖或转赠，重进与读档不再发',()=>{
  for(const missing of ['茉莉妆粉','赤金双凤钗']){
    const {run,json}=festival();
    run(`const key='${missing}';remove(key);
      const great=feastOrnament(state,'great');
      perform();perform();old();perform();
      const prize=state.inventory.find(x=>x.name===key)`);
    assert.equal(run('great.name'),missing);
    assert.deepEqual(json('[state.energy,state.inventory.length,notes.length]'),[65,24,1]);
    assert.equal(run("notes[0].includes('御赐「'+key+'」×1')"),true);
    assert.deepEqual(json('[prize.count,prize.src,giftAllowed(prize),pawnAllowed(prize),dressingAllowed(prize),itemDisplayCategory(prize)]'),
      [1,'御赐',false,false,true,'gift']);
    assert.deepEqual(json("[feastOrnament(state,'fail'),feastOrnament(state,'plain')]"),[null,null]);
    assert.equal(run("feastOrnament(state,'good').tier==='珍罕'"),false);
  }
});

test('节宴不把入囊失败写成御赐，席间改掉同号曲目后不消耗，非可选曲目不能加成',()=>{
  const {run,json}=festival();
  run(`const original=addToInventory,pc={name:'三更雨',skill:'琴',id:'p1',mastery:53},
      board={name:'连珠',skill:'棋',id:'p2',mastery:60};
    state.repertoire=[pc,board];Game.festPerform('棋',board.id,'');`);
  assert.deepEqual(json('[state.energy,notes.length]'),[80,0]);
  run("Game.festPerform('琴',pc.id);state.repertoire[0]={...pc,name:'霜叶'};sceneCtx.pendingAct.send('')");
  assert.deepEqual(json('[state.energy,notes.length]'),[80,0]);
  run('addToInventory=()=>{};perform();addToInventory=original');
  assert.deepEqual(json('[state.energy,state.inventory.length,notes.length]'),[65,0,1]);
  assert.doesNotMatch(run('notes[0]+history.at(-1).log'),/御赐/);
});

test('献艺页与操作共用宴名、精力和旬号，旧档字符串次数归入整月后仍不能重进',()=>{
  for(const [change,hint] of [["state.energy=NaN",/精力不足/],
    ["sceneCtx.banquet={name:'别宴'}",/入席后/],
    ["state.lastFestPerfSerial=String(xunSerial(state.time));old()",/本旬已献过/],
    ["state.time.xun='上旬';state.time.fastMonth=true;state.lastFestPerfSerial=String(xunSerial(state.time));old()",/本旬已献过/]]){
    const {run,json}=festival();
    run(change);
    assert.match(run('UI.sheetFestPerf()'),hint,change);
    run('perform()');
    assert.deepEqual(json('[notes.length,state.inventory.length]'),[0,0],change);
  }
});

test('迷糊蝶公开资料按部位列普通发饰、妆品和款式，不暴露本档自定宫室或专属发式',()=>{
  const {run,json}=appearance();
  run(readFileSync('js/butterfly-catalog.js','utf8'));
  run(`state.world.extraPalaces=['旧档私苑宫'];state.protagonist.familyBackstory='原档不能发送的秘密';
    const guide=ButterflyCatalog.catalog();`);
  assert.equal(run("residencePalaces(state).includes('旧档私苑宫')"),true);
  assert.doesNotMatch(run("JSON.stringify(guide)"),/旧档私苑宫|原档不能发送的秘密/);
  assert.deepEqual(json('[guide.普通梳妆首饰.length,guide.普通妆品.length,guide.饰品梳妆.发型.length,guide.饰品梳妆.妆容.length]'),[20,4,20,20]);
  assert.deepEqual(json('guide.普通妆品'),json("Dressing.ornaments.filter(x=>x.part==='makeup').map(x=>x.name)"));
  assert.equal(run("guide.普通梳妆首饰.some(name=>guide.普通妆品.includes(name))"),false);
  assert.equal(run("guide.饰品梳妆.发型.some(o=>Object.values(RANK_GIFTS).some(g=>g.style===o.款式))"),false);
  for(const invalid of ['undefined','null','{}','paint',"{name:'玉佩'}"]){
    assert.equal(run("Dressing.choices('hair','original',"+invalid+").length"),0,invalid);
  }
  run("Fitting.dressingEnabled=false");
  assert.equal(run("ButterflyCatalog.catalog().饰品梳妆"),undefined);
});
