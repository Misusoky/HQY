import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){},querySelectorAll:()=>[]},
    window:{addEventListener(){}},location:{search:'',hostname:'dev.hongqiangyin-preview.pages.dev'},navigator:{},
    localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const key of ['content','rules','wardrobe','storage','model','fit-portraits','dressing','ui','game']){
    const file='js/'+key+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`
    const Fitting={dressingEnabled:true};
    const maid=(name,job,extra={})=>({name,rank:'宫女',servant:{role:'maid',job,...extra}});
    state={turn:3,protagonist:{name:'沈宁',attributes:{},familyBackstory:'身世不进梳妆请求'},
      npcs:{甲:maid('秋棠','贴身'),乙:maid('流萤','针线',{extraJobs:['贴身']}),
        丙:maid('小莲','闲差'),丁:maid('晚香','贴身',{status:'已遣出'}),戊:{...maid('凉月','贴身'),dead:true},
        己:maid('德安','贴身',{role:'eunuch'})},servantIds:['甲','乙','丙','丁','戊','己'],
      dressLayers:{top:'haitang',skirt:'brocade',hair:'guiyan',makeup:'chunxing'},
      inventory:[{name:'白玉兰簪',count:2,src:'家中所赠',note:'贴身之物，不典不卖',pawnable:false,traits:['温润']},
        {name:'白玉兰簪',count:1,src:'旧物',note:'另一件'},{name:'曲水银叶簪',count:1,kind:'首饰',note:'飞花令诗会彩头'},
        {name:'桃花胭脂',count:1,kind:'妆品',src:'市集'}].map(itemFlags)};
    let saves=0;
    const save=()=>{saves++;return true},fail=()=>false,original=JSON.stringify(state);
    const wear=(item=state.inventory[0],id='甲',persist=save)=>Dressing.wear(state,'hair','tinglan',item,id,persist);
    const paint=(item=state.inventory.at(-1),persist=save)=>Dressing.wear(state,'makeup','zhuyu',item,'乙',persist);
    const takeOff=(persist=save)=>Dressing.cancel(state,'hair',persist);
    const removePaint=(persist=save)=>Dressing.cancel(state,'makeup',persist);
  `);
  return run;
}
test('新档自带可用饰品，和亲信物、材料、摆件、任务线索和已典出物品不能用',()=>{
  const run=fixture();
  assert.equal(run(`const opening=normalizeState(buildHeqinOpening());
    opening.inventory.filter(it=>dressingAllowed(it,undefined,opening)).map(it=>it.name).join()`),'宫花一匣');
  assert.ok(run("opening.inventory.some(it=>it.name==='家传玉佩'&&!dressingAllowed(it))"));
  assert.ok(run('activePersonalMaids(opening).length>0'));
  assert.equal(run(`[
    {name:'赤金缠枝簪'},{name:'御赐珠花',pawnable:false},{name:'曲水银叶簪',kind:'首饰'},
    {name:'翠羽蝶',kind:'发饰'},{name:'红梅步摇'},{name:'桂花簪',mat:true,matKind:'花',matTags:['花']},
    {name:'桃枝绢花'},{name:'桃花胭脂'},{name:'螺子黛'}
  ].every(it=>dressingAllowed(itemFlags({count:1,...it})))`),true);
  assert.equal(run(`[
    {name:'翠羽蝶',kind:'饰品'},{name:'莲藕玉镯'},{name:'白玉耳坠一对'},{name:'玉簪花',mat:true},{name:'发钗',count:-1},{name:'珠花',count:0},{name:'金簪',count:0.5},
    {name:'纸鸢',kind:'玩意儿'},{name:'玉雕摆件',kind:'摆件'},{name:'玉佩',plotId:'x'},
    {name:'玉佩',heqinRelic:true},{name:'金簪',note:'查案物证'},{name:'长命金锁',kind:'首饰',displayed:true},
    {name:'敛息佩',src:'商城购入',kind:'首饰'},{name:'银钗',durable:true},{name:'当票：玉佩'},
    {name:'香丸',hiddenFormula:true},{name:'首饰图样'},{name:'簪子',src:'任务物品'}
  ].some(it=>dressingAllowed(itemFlags({count:1,...it})))`),false);
  assert.match(run("bagPane='gift';UI.sheetItems()"),/class="item-title-row"><span class="nr-name">[^<]+<\/span><span class="itag on">可梳妆<\/span>/);
});
test('两部位各二十款普通推荐，名称、关键词和原图齐全，排除原样和已穿戴款',()=>{
  const run=fixture();
  for(const part of ['hair','makeup']){
    const result=run(`Dressing.choices('${part}','original')`);
    assert.equal(new Set(result.map(o=>o.id)).size,20);
    assert.equal(new Set(result.map(o=>o.name)).size,20);
    assert.equal(result.length,run(`Object.keys(Dressing.heads.${part}).filter(id=>!Dressing.exclusive.has(id)).length-1`));
    for(const o of result){
      assert.ok(o.name&&o.id!=='original'&&new Set(o.keywords.split('、').filter(Boolean)).size>=8,o.name);
      const other=run(`Dressing.choices('${part}','${o.id}')`);
      assert.equal(other.length,result.length-1);
      assert.ok(other.every(c=>c.id!==o.id));
      const source=part==='hair'?run(`FitPortraits.hairSource('${o.id}')`):o.id;
      const file='portraits/'+source+'.webp';
      assert.ok(existsSync('assets/appearance/'+file),file);
    }
  }
});
test('银叶、银蝶、银桂能凭纹样区分，两部位各自给出对应的发饰和妆面特征',()=>{
  const run=fixture();
  for(const [tag,hair,makeup] of [['银叶','编辫','茶棕'],['银蝶','双环','蝶翼'],['银桂','珍珠发箍','眼下双珠']]){
    for(const part of ['hair','makeup']){
      const hits=run(`Dressing.choices('${part}').filter(c=>c.keywords.includes('${tag}'))`);
      assert.equal(hits.length,1,tag);
      assert.ok(hits[0].keywords.includes(part==='hair'?hair:makeup));
    }
  }
});
test('只用在任贴身侍女，也认兼差。禁止过期引用、已离宫宫人、空位和同款',()=>{
  const run=fixture();
  assert.equal(run('activePersonalMaids().map(r=>r.id).join()'),'甲,乙');
  assert.equal(run('wear({...state.inventory[0]})'),false);
  for(const id of ['丙','丁','戊','己','不存在'])assert.equal(run(`wear(undefined,'${id}')`),false);
  for(const id of ['guiyan','wanji','original','haitang','__proto__',''])assert.equal(run(`Dressing.wear(state,'hair','${id}',state.inventory[0],'甲',save)`),false);
  assert.equal(run('saves'),0);
  assert.equal(run("wear(undefined,'乙');Dressing.active(state,'hair').maid"),'流萤');
});
test('发型与妆容各用一件，同一部位须先取消；读档后分别取下，另一项不变',()=>{
  const run=fixture();
  assert.ok(run('wear()'));
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.dressLayers.hair'),'tinglan');
  assert.equal(run('state.dressLayers.makeup'),'chunxing');
  assert.equal(run('wear()'),false);
  assert.equal(run('removePaint()'),false);
  assert.ok(run("paint()&&state.dressLayers.makeup==='zhuyu'&&state.dressLayers.hair==='tinglan'"));
  assert.equal(run("Dressing.wear(state,'makeup','dansha',state.inventory[0],'甲',save)"),false);
  assert.equal(run("Dressing.active(state,'hair').item.name"),'白玉兰簪');
  assert.equal(run("Dressing.active(state,'makeup').item.name"),'桃花胭脂');
  assert.ok(run(`state=JSON.parse(JSON.stringify(state));takeOff()`));
  assert.equal(run('state.dressLayers.hair'),'guiyan');
  assert.equal(run('state.dressLayers.makeup'),'zhuyu');
  assert.equal(run("Dressing.active(state,'makeup').maid"),'流萤');
  assert.equal(run('takeOff()'),false);
  assert.ok(run('removePaint()'));
  assert.equal(run('JSON.stringify(state)===original'),true);
  assert.equal(run('saves'),4);
  assert.equal(run('acquiredThisTurn.length'),0);
});
test('同款两件不能跨部位占用，只有一件时不能重复借用；换妆不消耗第二件发饰',()=>{
  const run=fixture();
  assert.ok(run('const ref=state.inventory[0];wear(ref)&&!paint(ref)&&!paint(state.inventory[0])'));
  assert.ok(run("state.inventory[0].count===1&&state.inventory[0].src==='家中所赠'&&!wear()"));
  assert.ok(run("paint()&&removePaint()&&state.inventory[0].count===1&&state.dressLayers.hair==='tinglan'"));
  assert.ok(run('paint()&&removePaint()&&takeOff()&&JSON.stringify(state)===original'));
  assert.ok(run('const one=state.inventory.at(-1);paint(one)&&!paint(one)&&!wear(one)&&removePaint()&&JSON.stringify(state)===original'));
  // 旧版允许同一叠物品借给两个部位。直接读入当时已扣空的库存，不用新入口伪造借用。
  run(`const [stack]=state.inventory.splice(0,1), entry=(part,before)=>({part,before,item:{...stack,count:1},index:0});
    Object.assign(state.dressLayers,{hair:'tinglan',makeup:'zhuyu',ornaments:{
      hair:entry('hair','guiyan'),makeup:entry('makeup','chunxing')}});`);
  assert.ok(run("state.inventory.every(it=>it.src!=='家中所赠')"));
  assert.ok(run("removePaint()&&state.inventory[0].count===1&&state.dressLayers.hair==='tinglan'"));
  assert.ok(run('takeOff()&&!takeOff()&&!removePaint()&&JSON.stringify(state)===original'));
});
test('两件独立饰品任意顺序佩戴和归还，库存件数和位置不变',()=>{
  const run=fixture();
  for(const wear of ['wear(state.inventory[1])&&paint()','paint()&&wear(state.inventory[1])']){
    for(const cancel of ['takeOff()&&removePaint()','removePaint()&&takeOff()']){
      assert.ok(run(wear));
      assert.ok(run(cancel));
      assert.ok(run('JSON.stringify(state)===original'));
    }
  }
});
test('单件旧档只在原部位生效，另一部位可立即梳妆，旧记录不重扣也不重退',()=>{
  const run=fixture();
  for(const part of ['hair','makeup']){
    const hair=part==='hair';
    assert.ok(run(hair?'wear()':'paint()'));
    run(`state.dressLayers.ornament=state.dressLayers.ornaments.${part};
      delete state.dressLayers.ornaments;state=JSON.parse(JSON.stringify(state))`);
    assert.ok(run(`Dressing.active(state,'${part}')&&!Dressing.active(state,'${hair?'makeup':'hair'}')`));
    assert.ok(run(hair?'!wear()&&paint()':'!paint()&&wear()'));
    assert.ok(run("!state.dressLayers.ornament&&state.inventory[0].count===1&&state.inventory.length===3"));
    assert.ok(run(hair?'removePaint()&&takeOff()':'takeOff()&&removePaint()'));
    assert.ok(run('!takeOff()&&!removePaint()&&JSON.stringify(state)===original'));
  }
});
test('只有一件时从所有行囊用途移出，撤差后仍可取消。新到同名异物不能吞掉原物',()=>{
  const run=fixture();
  run(`Dressing.wear(state,'hair','zhuyu',state.inventory[2],'甲',save);state.servantIds=[];state.inventory.push({name:'曲水银叶簪',count:3,note:'后购'})`);
  assert.ok(run("state.inventory.every(x=>x.note!=='飞花令诗会彩头')"));
  assert.ok(run('takeOff()'));
  assert.equal(run("state.inventory.slice(2).map(it=>(it.note||it.name)+it.count).join()"),'飞花令诗会彩头1,桃花胭脂1,后购3');
});
test('梳妆和归还落盘失败都不改当前搭配、行囊引用或件数',()=>{
  const run=fixture();
  assert.ok(run("const ref=state.inventory[0];delete state.dressLayers;!wear(ref,'甲',fail)&&ref===state.inventory[0]&&!Object.hasOwn(state,'dressLayers')"));
  assert.ok(run("wear(ref);const active=JSON.stringify(state),row=state.inventory[0];!takeOff(fail)&&state.inventory[0]===row&&JSON.stringify(state)===active"));
  assert.ok(run('!paint(undefined,fail)&&JSON.stringify(state)===active'));
  assert.ok(run('paint();const both=JSON.stringify(state);!removePaint(fail)&&!takeOff(fail)&&JSON.stringify(state)===both&&removePaint()'));
  assert.ok(run('takeOff()&&state.inventory[0].count===2'));
});
test('独立梳妆请求只带选中饰品、当值人名、单部位候选，接口不能指定多款或附带剧情结算',async()=>{
  const run=fixture();
  run(`let req,reply;
    callModel=async(_,opts)=>{req=opts;return reply};
    const match=raw=>{reply=raw;return requestDressing('流萤','妆容',state.inventory.at(-1),Dressing.choices('makeup','original',state.inventory.at(-1)),{})};`);
  assert.equal(await run(`match('{"id":"tinglan"}')`),'tinglan');
  assert.equal(await run(`match('{"id":"diemeng"}')`),'diemeng');
  assert.match(run('req.messages[1].content'),/蝶梦.*紫晶.*蝶翼眼线/);
  assert.doesNotMatch(run('req.messages[1].content'),/银蝶飞仙髻|双环高髻/);
  assert.equal(run("req.modelLane"),'other');
  assert.equal(run("req.expect"),'dressing');
  const sent=run("JSON.stringify(familyBackstoryContext(req.messages,state,req.expect))");
  assert.match(sent,/流萤.*妆容.*桃花胭脂.*汀兰/);
  assert.doesNotMatch(sent,/秋棠|沈宁|白玉兰簪|身世不进|另一件|飞花令|玉兰髻|pawnable/);
  for(const reply of ['[]','{"id":"original"}','{"id":"wanji"}','{"id":"__proto__"}','{"id":["tinglan","shuying"]}',
    '{"id":"yuepo","statePatch":{"inventory.add":[]}}','{"id":"yuepo"}{"id":"shuying"}','请试试汀兰']){
    await assert.rejects(run('match('+JSON.stringify(reply)+')'),e=>e.invalidJson===true);
  }
  assert.ok(run("JSON.stringify(state)===original"));
});

test('内测旧档退还单双件饰品，保留发妆、来源和数量，重复迁移不增物',()=>{
  for(const steps of ['wear();state.dressLayers.ornament=state.dressLayers.ornaments.hair;delete state.dressLayers.ornaments',
    'wear(state.inventory[1]);paint()','paint();wear(state.inventory[1])',`wear();const held=state.dressLayers.ornaments.hair;
      state.inventory.shift();state.dressLayers.ornaments.makeup={...held,part:'makeup',before:'chunxing'};
      state.dressLayers.makeup='zhuyu'`]){
    const run=fixture();
    run(`const bag=JSON.stringify(state.inventory);${steps};
      const style=[state.dressLayers.hair,state.dressLayers.makeup].join();
      const checkpoint=JSON.parse(JSON.stringify(state));
      releaseFittingItems(state);`);
    assert.ok(run('Dressing.active(state,"hair")'),'未开放直换的版本保留借用记录');
    run('Fitting.freeLooks=true;releaseFittingItems(state);releaseFittingItems(state);releaseFittingItems(checkpoint)');
    assert.ok(run(`[state,checkpoint].every(s=>JSON.stringify(s.inventory)===bag&&!s.dressLayers.ornament&&!s.dressLayers.ornaments&&
      [s.dressLayers.hair,s.dressLayers.makeup].join()===style)`),steps);
  }
});

test('下架发妆只恢复相应栏位，保留同名上衣、仍可用的另一个部位与旧首饰',()=>{
  const run=fixture();
  run('Fitting.freeLooks=true');
  for(const [key,ids] of [['hair',['wanji','shuanghuan','yunji']],['makeup',['xingxia','haitang','dianjiang']]]){
    for(const id of ids){
      assert.ok(run(`(()=>{
        const s={dressLayers:{top:'haitang',hair:'tinglan',makeup:'guiyan',${key}:'${id}'},inventory:[]};
        releaseFittingItems(s);
        const parts=s.dressLayers;
        return !Object.hasOwn(Dressing.heads.${key},'${id}')&&parts.top==='haitang'&&parts.${key}==='original'&&
          (${key==='hair'?"parts.makeup==='guiyan'":"parts.hair==='tinglan'"});
      })()`),id);
    }
  }
  assert.ok(run(`state.dressLayers={top:'haitang',hair:'wanji',makeup:'haitang',
    ornament:{part:'hair',item:{name:'杏花木簪',count:1},index:0,before:'tinglan'}};
    releaseFittingItems(state);releaseFittingItems(state);
    state.dressLayers.hair==='original'&&state.dressLayers.makeup==='original'&&state.inventory[0].count===1&&
    state.inventory[0].name==='杏花木簪'&&dressingAllowed(state.inventory[0])&&
    Dressing.choices('hair','original',state.inventory[0]).length===20`));
});

function ornamentFixture(){
  const run=fixture();
  run(`
    state.inventory=[];state.dressLayers={};state.protagonist.silver=3000;
    state.time={year:1,month:1,xun:'上旬',era:'景和'};state.outsidePalace='pass';
    state.npcs.沈美人={name:'沈美人',rank:'美人',known:true};
    state.npcs.皇帝={name:'皇帝',rank:'天子',known:true};state.relationships={皇帝:{type:'宠爱',value:10}};
    state.npcLife={turn:3,news:[]};
    phase='FOCUS_SELECT';
    syncActionState=logXunAction=ensureXunBook=toast=UI.openSheet=UI.renderSheet=UI.updateStatusbar=UI.closeSheet=()=>{};
    const catalog=dressingOrnaments();
  `);
  return run;
}
test('东西市 20 件普通发饰、4 件妆品不预设款式。每种实购两件，逐件按部位挑选与退还',async()=>{
  const run=ornamentFixture();
  run("Game.confirmCityPurchase=async()=>true");
  assert.equal(run('new Set(catalog.map(o=>o.name)).size'),24);
  assert.equal(run("catalog.filter(o=>o.part==='hair').length"),20);
  assert.equal(run("catalog.filter(o=>o.part==='makeup').length"),4);
  assert.ok(run("catalog.every(o=>!Object.hasOwn(o,'hair')&&!Object.hasOwn(o,'makeup'))"));
  run("const showsPair=html=>html.includes('发型 · 妆容')||['hair','makeup'].some(part=>Dressing.choices(part).some(c=>html.includes(c.name)))");
  for(let i=0;i<24;i++){
    const name=run(`catalog[${i}].name`);
    assert.ok(await run(`(async()=>{
      const o=catalog[${i}],{name,city,price}=o,p=state.protagonist,was=p.silver;
      const buy=()=>Game.buyCityMarket(city,name);
      Game._place=city==='eastMarket'?'westMarket':'eastMarket';await buy();
      const list=UI.sheetCityMarket(city),stall=UI.sheetCityStall(city,2);
      if(state.inventory.length||list.includes(name)||!stall.includes(name)||!stall.includes(o.desc)||showsPair(stall))return false;
      Game._place=city;await buy();await buy();await buy();
      const it=state.inventory[0];
      if(it?.count!==2||it.kind!==(o.part==='hair'?'首饰':'妆品')||!dressingAllowed(it)||it.mat||it.usable||!giftAllowed(it)||
        itemDisplayCategory(it)!=='gift'||pawnPrice(it)>price||was-p.silver!==price*2||!UI.sheetItemDetail(0).includes(o.desc)||showsPair(UI.sheetItemDetail(0)))return false;
      const key=o.part,other=key==='hair'?'makeup':'hair';
      if(Dressing.choices(other,'original',it).length||Dressing.wear(state,other,'tinglan',it,'甲',save))return false;
      const choices=Dressing.choices(key,'original',it);
      if(choices.length!==20||JSON.stringify(choices)!==JSON.stringify(Dressing.choices(key)))return false;
      const id=choices[(${i}+(key==='hair'?4:7))%choices.length].id;
      if(Dressing.choices(key,id,it).length!==19||!Dressing.wear(state,key,id,it,'甲',save))return false;
      if(state.inventory[0]?.count!==1||Dressing.wear(state,key,id,state.inventory[0],'甲',save))return false;
      if(!Dressing.cancel(state,key,save)||state.inventory[0]?.count!==2||Dressing.cancel(state,key,save))return false;
      state.inventory=[];
      return true;
    })()`),name);
  }
  assert.ok(run(`Dressing.choices('hair','original',{name:catalog[0].name,crafted:true}).length===20`));
  await run(`state.time.month++;Game._place=catalog[0].city;Game.buyCityMarket(catalog[0].city,catalog[0].name)`);
  assert.equal(run('state.inventory.length'),1);
});
test('宫市按月轮换、跨年连续三个月覆盖全部。旧档已售旧货不变，新货售罄不可重刷',async()=>{
  const run=ornamentFixture();
  assert.equal(run("marketNormalize([{kind:'食物',name:'桃枝绢花'}],'1-1').length"),29);
  assert.ok(run("marketNovelties([{kind:'食物',name:'桃枝绢花'}],'1-1').every(r=>r.name!=='桃枝绢花')"));
  for(const [kind,perMonth,total] of [['首饰',7,20],['妆品',2,4]]){
    const rows=run(`['1-12','2-1','2-2'].map(ym=>marketOrnaments(ym).filter(o=>o.kind==='${kind}').map(o=>o.name))`);
    for(const list of rows)assert.equal(new Set(list).size,perMonth);
    assert.equal(new Set(rows.flat()).size,total);
  }
  run(`state.market={ym:'1-1',version:MARKET_VERSION,items:marketFallback('1-1').slice(0,20)};
    state.market.items[2].stock=0;const old=JSON.stringify(state.market.items);`);
  await run('Game.openMarket()');
  assert.ok(run(`state.market.items.length===29&&JSON.stringify(state.market.items.slice(0,20))===old`));
  assert.match(run('UI.sheetMarket()'),/发饰与妆品 · 9 样/);
  assert.match(run('UI.sheetMarketDetail(20)'),/乌木簪头嵌一朵蜜蜡杏花/);
  assert.doesNotMatch(run('UI.sheetMarket()+UI.sheetMarketDetail(20)'),/杏花簇髻|发型 · 妆容/);
  run('Game.buyMarketItem(20);Game.buyMarketItem(20);Game.buyMarketItem(20)');
  await run('Game.openMarket()');
  assert.ok(run(`state.market.items.length===29&&state.market.items[20].stock===0&&state.inventory[0].count===2&&
    state.inventory[0].name==='杏花木簪'&&state.protagonist.silver===2984&&dressingAllowed(state.inventory[0])`));
  assert.ok(run(`Fitting.dressingEnabled=false;marketFallback('1-1').length===20&&!UI.sheetMarket().includes('发饰与妆品')&&
    !UI.sheetCityMarket('eastMarket').includes('妆奁铺')&&!ornamentGiftGuide()&&!feastOrnament(state,'great')`));
});
test('目录首饰都能由人物依约送达。口头许诺不入囊，重复签收只送一次',()=>{
  const run=ornamentFixture();
  run(`const promiseGift=(npc,item,stage='promised')=>dialogueGiftPromises(state,{who:npc},
    [{npc,item,stage,effective:true,direction:'receive',asset:'item',line:'L1',wait:1,count:1}],
    [{type:'say',who:npc,text:'甲乙丙丁。'}]);`);
  assert.equal(run("promiseGift('沈美人','桃枝绢花','proposed').length"),0);
  for(let i=0;i<run('catalog.length');i++){
    const name=run(`catalog[${i}].name`);
    assert.equal(run(`promiseGift('沈美人',catalog[${i}].name).length`),1,name);
  }
  assert.equal(run('state.inventory.length'),0);
  run('state.pending=normalizePending(JSON.parse(JSON.stringify(state.pending)),state.turn);state.turn++;dialogueGiftArrivalTick();dialogueGiftArrivalTick()');
  assert.equal(run('state.inventory.length'),0);
  run('for(const row of state.pending.slice()){dialogueGiftAnswer(state,row,true);dialogueGiftAnswer(state,row,true)}');
  assert.ok(run(`state.inventory.length===catalog.length&&state.inventory.every(it=>it.count===1&&it.src==='沈美人赠'&&
    giftAllowed(it)&&dressingAllowed(it)&&['首饰','妆品'].includes(it.kind)&&Dressing.match(it))`));
  assert.equal(run("promiseGift('皇帝','赤金双凤钗').length"),1);
  assert.ok(run(`state.turn++;dialogueGiftArrivalTick();dialogueGiftAnswer(state,state.pending[0],true);const imperial=state.inventory.at(-1);
    imperial.src==='御赐'&&!giftAllowed(imperial)&&!imperial.pawnable&&dressingAllowed(imperial)`));
  assert.ok(run(`addToInventory([{name:'海棠绒花',src:'御赐',pawnable:true}],{fromModel:true});
    const now=state.inventory.at(-1);now.kind==='首饰'&&!now.pawnable&&dressingAllowed(now)`));
  assert.ok(run(`addToInventory([{name:'松石金铃钗',kind:'任务物品'}],{fromModel:true});
    !dressingAllowed(state.inventory.at(-1))`));
});
test('节宴得体以上赏一件可梳妆的御赐首饰，优先补缺，戴着也算已有，失手和重复献艺不发',()=>{
  const run=ornamentFixture();
  assert.ok(run(`!feastOrnament(state,'plain')&&!feastOrnament(state,'fail')`));
  assert.ok(run(`Math.random=()=>.9999;feastOrnament(state,'good').tier!=='珍罕'`));
  run(`catalog.filter(o=>o.name!=='赤金双凤钗').forEach(o=>addToInventory([{...Dressing.stock(o.name),count:1}]));
    if(!Dressing.wear(state,'hair','yuepo',state.inventory[0],'甲',save))throw Error('未戴上已有发饰');
    phase='EVENT_CHOICE';sceneCtx={banquet:true};state.energy=100;
    state.time={year:1,month:12,xun:'下旬'};state.protagonist.skills={琴:100};
    Game.sendSceneAct=Game.sayNarrative=Game.renderSceneOpts=chronicleAdd=()=>{};
    const messages=[];Game.bubble=(a,b,t)=>messages.push(t);
    Math.random=()=>0;
    Game._festPerform('琴','','');Game._festPerform('琴','','');`);
  assert.match(run('messages.join()'),/御赐「赤金双凤钗」/);
  assert.ok(run(`const prize=state.inventory.at(-1);state.inventory.length===catalog.length-1&&prize.count===1&&!giftAllowed(prize)&&
    !prize.pawnable&&dressingAllowed(prize)&&itemDisplayCategory(prize)==='gift'`));
});
