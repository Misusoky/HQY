import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const dialog=new EventTarget(),quote={};
  const get=id=>id==='#cityPurchaseConfirm'?dialog:id==='#cityPurchaseQuote'?quote:({classList:{add(){},remove(){},toggle(){}}});
  const c=vm.createContext({AbortController,document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
  const run=code=>vm.runInContext(code,c);
  run("state={time:{era:'元朔',year:1,month:3,xun:'上旬'},turn:4,inventory:[],protagonist:{name:'林绮',silver:999},npcs:{}};phase='FOCUS_SELECT'; syncActionState=()=>{};logXunAction=()=>{};ensureXunBook=()=>{}; toast=()=>{}; UI.showBusy=UI.hideBusy=UI.updateStatusbar=UI.renderSheet=UI.openSheet=()=>{};");
  c.confirm=()=>{dialog.returnValue='buy';dialog.dispatchEvent(new Event('close'))};
  run("UI.openNativePopup=confirm");
  return {run,c,dialog,quote};
}
test('常用料仍有机会；偏向只提高概率，重复放同一味不会刷概率',()=>{
  const {run}=fixture();
  assert.equal(run("rollCraftEffect('香',['檀香末'],()=>.44)"),'guest');
  assert.equal(run("rollCraftEffect('香',['雪茶香芯'],()=>.44)"),'quiet');
  assert.equal(run("rollCraftEffect('香',['松脂香饼'],()=>.74)"),'guest');
  assert.equal(run("rollCraftEffect('香',['雪茶香芯'],()=>.98)"),'');
  assert.equal(run("rollCraftEffect('香',['雪茶香芯','雪茶香芯'],()=>.53)"),'guest');
  assert.equal(run("rollCraftEffect('药',['暖云根'],()=>.6)"),'recovery');
  assert.equal(run("rollCraftEffect('药',['暖云根'],()=>.99)"),'');
  assert.equal(run("rollCraftEffect('绣',['素绢'],()=>.001)"),'');
  assert.ok(run("rollAllowanceMaterials(6).length>=5"));
});
test('每月抽 15 种安全净材料，另外保留 5 种模型吃食和玩意，换月轮换而非重开重抽',()=>{
  const {run,c}=fixture();
  c.novel=[
    {name:'荷叶茶饼',kind:'食物',tier:'寻常'},
    {name:'雪梨羹',kind:'食物',tier:'寻常'},
    {name:'双鱼竹签',kind:'玩意儿',tier:'寻常'},
    {name:'木雕雀',kind:'玩意儿',tier:'精巧'},
    {name:'青瓷兔',kind:'玩意儿',tier:'珍罕'}
  ];
  run("var basket=marketNormalize(novel,'1-3','林绮')");
  assert.equal(run('basket.length'),20);
  assert.equal(run("basket.filter(r=>r.origin==='material').length"),15);
  assert.equal(run("basket.filter(r=>r.origin==='generated').length"),5);
  assert.equal(run("new Set(basket.map(x=>x.name)).size"),20);
  assert.equal(run("basket.filter(x=>x.mat&&x.matKind==='绣').length"),5);
  assert.equal(run("basket.filter(r=>r.origin==='material').some(x=>HIDDEN_FORMULAS.some(f=>f.material===x.name))"),false);
  assert.equal(run("JSON.stringify(marketMaterials('1-3','林绮'))===JSON.stringify(marketMaterials('1-3','林绮'))"),true);
  assert.notEqual(run("JSON.stringify(marketMaterials('1-3','林绮').map(x=>x.name))"),run("JSON.stringify(marketMaterials('1-4','林绮').map(x=>x.name))"));
  assert.equal(run("marketNovelties([{name:'青竹香末',kind:'玩意儿'}],'1-3').some(x=>x.name==='青竹香末')"),false);
  assert.equal(run("marketFallback('1-3').filter(r=>r.origin==='standby').length"),5);
  assert.equal(run("marketFallback('1-3').filter(r=>r.kind==='食物').every(r=>r.usable)"),true);
});
test('一月只发一次模型请求，旧货库存不返还，食品归位，长列表分组并保留详情返回位置',async()=>{
  const {run}=fixture();
  run("var pendingResolve,requests=0; callModel=(msg,opts)=>{requests++;return new Promise(r=>pendingResolve=r)}; const ghost=marketMaterials(marketKey(),'林绮')[0];state.market={ym:marketKey(),items:[{...ghost,stock:0}]};var generation=Game.openMarket(); Game.openMarket()");
  assert.equal(run('requests'),1);
  run("pendingResolve(JSON.stringify({items:[{name:'江南饼子',kind:'食物',tier:'寻常'}]}))");
  await run('generation');
  assert.equal(run('state.market.items.length'),20);
  assert.equal(run('state.market.items[0].stock'),0);
  await run("Game.openMarket()");
  assert.equal(run('requests'),1);
  const markup=run('UI.sheetMarket()');
  assert.match(markup,/手作原料 · 15 样/); assert.match(markup,/吃食与小玩意 · 5 样/);
  assert.match(markup,/data-split="采买"/);
  assert.match(markup,/data-pane="手作原料" onclick="UI.paneTo/);
  assert.match(markup,/data-pane="吃食杂物" onclick="UI.paneTo/);
  run("UI._paneSel.采买='吃食杂物'");
  assert.match(run("UI.sheetMarket()"),/class="sheet-pane on" data-pane="吃食杂物"/);
  assert.equal(run("itemFlags({src:'市集',name:'江南饼子',kind:'食物'}).bag"),'food');
  assert.equal(run("itemFlags({src:'市集',name:'手工香饼',kind:'玩意儿'}).mat"),undefined);
});
test('淡入和墨色不延迟游戏状态；减少动态效果时立即切换，且不建立遮挡层',()=>{
  const {run}=fixture();
  run("var scenes=[]; UI.sceneBackdrop=()=>({view:0,img:'',bounds:[0,0,20,20]}); UI.sceneMotionOverlay=(_old,kind)=>scenes.push(kind); UI.withSceneMotion('ink',()=>{state.turn++;return 24;})");
  assert.equal(run('state.turn'),5);
  assert.equal(run('scenes.join()'),'ink');
  run("var frame=0; UI.sceneBackdrop=()=>({view:frame,img:''}); UI.withSceneMotion('fade',()=>++frame); UI.withSceneMotion('fade',()=>frame)");
  assert.equal(run('scenes.join()'),'ink,fade');
  run('UI.sceneBackdrop=()=>null;UI.withSceneMotion("ink",()=>state.turn++);');
  assert.equal(run('state.turn'),6);
  assert.equal(run('scenes.join()'),'ink,fade');
  const css=readFileSync('css/game.css','utf8');
  assert.match(css,/\.scene-motion\{[^}]*pointer-events:none/);
  assert.match(css,/prefers-reduced-motion:reduce[^}]*\.scene-motion/);
  assert.match(css,/\.sheet-body\{[^}]*overflow-y:auto/);
});

test('东市西市真正独立，成交不耗精力，不能跨摊买、透支或重开刷库存',async()=>{
  const {run}=fixture();
  run("state.energy=18; state.outsidePalace='pass'; Game._place='eastMarket';");
  assert.match(readFileSync('index.html','utf8'),/cityGo\('eastMarket'\)[^]*cityGo\('westMarket'\)/);
  assert.match(run("UI.sheetCityStall('eastMarket',0)"),/桂花糕[^]*甜口/);
  assert.doesNotMatch(run("UI.sheetCityStall('eastMarket',0)"),/梅子汤/);
  await run("Game.buyCityMarket('westMarket','梅子汤');");
  await run("Game.buyCityMarket('eastMarket','梅子汤');");
  assert.equal(run('state.protagonist.silver'),999);
  for(let i=0;i<4;i++)await run("Game.buyCityMarket('eastMarket','桂花糕');");
  assert.equal(run('state.inventory[0].count'),3);
  assert.equal(run('state.inventory[0].bag'),'food');
  assert.equal(run("npcTasteFoodMatches(state.inventory[0],'甜口')"),true);
  assert.equal(run('state.protagonist.silver'),981);
  assert.equal(run('state.energy'),18);
  assert.match(run("UI.sheetCityStall('eastMarket',0)"),/桂花糕[^]*售罄/);
  await run("state=JSON.parse(JSON.stringify(state)); Game.buyCityMarket('eastMarket','桂花糕');");
  assert.equal(run('state.inventory[0].count'),3);
  await run("state.time.month++; Game.buyCityMarket('eastMarket','桂花糕');");
  await run("Game.buyCityMarket('eastMarket','秋水绫');");
  assert.equal(run('state.inventory[0].count'),4);
  assert.equal(run("state.inventory.find(x=>x.name==='秋水绫').matKind"),'绣');
  await run("Game._place='westMarket'; state.protagonist.silver=1; Game.buyCityMarket('westMarket','杏仁酪');");
  assert.equal(run('state.protagonist.silver'),1);
  await run("state.protagonist.silver=80; Game.buyCityMarket('westMarket','杏仁酪');");
  await run("delete state.outsidePalace; Game.buyCityMarket('westMarket','梅子汤');");
  assert.equal(run('state.protagonist.silver'),70);
  assert.equal(run("state.inventory.find(x=>x.name==='杏仁酪').quality"),'精巧');
  assert.equal(run("Object.hasOwn(compactState(state),'cityMarket')"),false);
});
test('逛铺子先选店，标签不掺杂货品；购入后保留铺子及滚动位置',async()=>{
  const {run}=fixture();
  run("state.outsidePalace='pass'; Game._place='eastMarket';");
  const menu=run("UI.sheetCityMarket('eastMarket')");
  assert.match(menu,/糕饼铺[^]*布庄与杂货铺/);
  assert.doesNotMatch(menu,/桂花糕|竹雕小猫/);
  assert.doesNotMatch(run("UI.sheetCityStall('eastMarket',0)"),/竹雕小猫/);
  assert.match(run("UI.sheetCityStall('eastMarket',1)"),/竹雕小猫/);
  assert.match(run("UI.sheetCityStall('eastMarket',0)"),/返回东市/);
  await run("let refreshed; UI.refreshCityStall=(...args)=>refreshed=args.join(); Game.buyCityMarket('eastMarket','秋水绫');");
  assert.equal(run('refreshed'),'eastMarket,1');
});
test('厨房与宫市都能给成品加统一口味标签；黑暗料理、材料和无标签同名物不匹配',()=>{
  const {run,c}=fixture();
  c.raw='{"name":"玉露小盏","quality":"寻常","tasteTags":["清甜","任意","茶香","清甜"],"traits":["清润"]}';
  assert.equal(run("cookParse(raw,{materials:[]}).tasteTags.join('/')"),'甜口/茶香');
  assert.equal(run("cookParse(raw.replace('清润','焦糊'),{materials:[]}).tasteTags.length"),0);
  assert.equal(run("npcTasteFoodMatches({name:'甜口糕',cook:true},'甜口')"),false);
  assert.equal(run("npcTasteFoodMatches({name:'无关',cook:true,traits:['咸香']},'咸鲜')"),true);
  assert.equal(run("npcTasteFoodMatches({kind:'食物',mat:true,tasteTags:['甜口']},'甜口')"),false);
  run("state.market={ym:marketKey(),items:marketNovelties([{name:'葱花小饼',kind:'食物',tier:'精巧',tasteTags:['咸鲜']}],marketKey())}; Game.buyMarketItem(0);");
  assert.equal(run("state.inventory[0].quality"),'精巧');
  assert.equal(run("npcTasteFoodMatches(state.inventory[0],'咸鲜')"),true);
});

test('听书按年月锁次，存档后不重领，资源不足不扣',()=>{
  const {run}=fixture();
  run("state.protagonist.attributes={才华:60};state.protagonist.silver=7;state.energy=14;state.outsidePalace='pass';Game._place='teahouse';");
  assert.equal(run("Game.settleTeahouse(marketKey())"),null);
  run("state.energy=15;state.protagonist.silver=4;");
  assert.equal(run("Game.settleTeahouse(marketKey())"),null);
  run("state.protagonist.silver=7;let cost,month;Game.round1=(_m,_f,c,o)=>{cost=c;month=o.teaMonth};UI.closeSheet=()=>{};Game.outing('teahouse');");
  assert.equal(run('cost'),15);
  assert.equal(run("Game.settleTeahouse(month)"),1);
  assert.equal(run("state.protagonist.silver+'|'+wisdomOf(state)+'|'+state.lastTeahouseMonth"),'2|61|1-3');
  run("state=JSON.parse(JSON.stringify(state));state.energy=50;state.protagonist.silver=20;");
  assert.equal(run("Game.settleTeahouse(marketKey())"),null);
  assert.equal(run("Game.teahouseBlock(marketKey())"),'本月已听书');
  run("state.time.month++;");
  assert.equal(run("Game.settleTeahouse(month)"),null);
  assert.equal(run("Game.settleTeahouse(marketKey())"),1);
  assert.equal(run("state.protagonist.silver+'|'+wisdomOf(state)"),'15|62');
});

test('种子铺先确认品名和银两，取消、换月、换档和写入失败均不成交',async()=>{
  const {run,c,dialog,quote}=fixture();
  vm.runInContext(readFileSync('js/courtyard-planting.js','utf8'),c);
  run(`state.outsidePalace='pass';Game._place='eastMarket';UI.openNativePopup=()=>{};
    persistCurrent=()=>true;const buy=()=>CourtyardPlanting.buySeed('eastMarket','jasmine');`);
  for(const [decision,change] of [['cancel',''],['buy','state.time.month++'],['buy','state=JSON.parse(JSON.stringify(state))'],
    ['buy','runEpoch++'],['buy','persistCurrent=()=>false']]){
    const pending=run('buy()');
    assert.match(quote.textContent,/6 两.*茉莉种子/);
    assert.equal(run('state.protagonist.silver'),999);
    run(change);
    dialog.returnValue=decision;dialog.dispatchEvent(new Event('close'));
    await pending;
    assert.equal(run('state.protagonist.silver'),999);
    assert.equal(run('state.courtyardPlanting'),undefined);
  }
  await run('persistCurrent=()=>true;UI.openNativePopup=confirm;buy()');
  assert.equal(run('state.protagonist.silver'),993);
  assert.equal(run('state.courtyardPlanting.seeds.jasmine'),1);
  assert.equal(run('state.courtyardPlanting.market.sold.jasmine'),1);
});
