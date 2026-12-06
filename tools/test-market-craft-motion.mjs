import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const get=()=>({classList:{add(){},remove(){},toggle(){}}});
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
  const run=code=>vm.runInContext(code,c);
  run("state={time:{era:'元朔',year:1,month:3,xun:'上旬'},turn:4,inventory:[],protagonist:{name:'林绮',silver:999},npcs:{}};phase='FOCUS_SELECT'; syncActionState=()=>{};logXunAction=()=>{};ensureXunBook=()=>{}; toast=()=>{}; UI.showBusy=UI.hideBusy=UI.updateStatusbar=UI.renderSheet=UI.openSheet=()=>{};");
  return {run,c};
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
  assert.match(markup,/marketJump/);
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
