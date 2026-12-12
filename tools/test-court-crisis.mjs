import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(), saves=new Map();
  const doc={querySelector(id){
    if(!els.has(id)){const cl=new Set();els.set(id,{style:{},classList:{add:x=>cl.add(x),remove:x=>cl.delete(x),contains:x=>cl.has(x)},focus(){}});}
    return els.get(id);
  },addEventListener(){},documentElement:{dataset:{}}};
  const ctx=vm.createContext({document:doc,window:{addEventListener(){}},location:{search:''},
    localStorage:{getItem:k=>saves.get(k)??null,setItem:(k,v)=>saves.set(k,v)},navigator:{},queueMicrotask(){},setTimeout(){},clearTimeout(){}});
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx);
  const run=src=>vm.runInContext(src,ctx);
  run(`state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';state.turn=9;
    var rival=palaceConsortIds(state).find(id=>!/皇后/.test(state.npcs[id].rank));
    state.npcs[rival].known=true;state.npcs[rival].rank='正三品妃';state.npcs[rival].fear=45;
    state.relationships[rival]={type:'仇恨',value:-71};
    var emperor=emperorRelKeyIn(state);state.relationships[emperor].value=50;
    state.protagonist.attributes['体质']=60;state.energy=100;
    var tick=(turn)=>{state.turn=turn;state.energy=100;courtCrisisTick()};
    UI.updateStatusbar=()=>{};UI.renderSheet=()=>{};UI.actResult=(title,text)=>{state.localResult=text;};`);
  return run;
}

test('重案只由真实强敌启动；独立提示进入本旬简报，不泄露幕后',()=>{
  const run=fixture();
  run("state.relationships[rival].value=-1;courtCrisisTick()");
  assert.equal(run("!!courtCrisisActive()"),false);
  run("state.relationships[rival].value=-71;tick(10);courtCrisisTick()");
  assert.equal(run("courtCrisisActive().kind"),'charge');
  assert.equal(run("npcLifeReadyNews().filter(x=>x.kind==='暗流/重案征兆').length"),1);
  assert.equal(run("courtCrisisAftermath().includes(rival)"),false);
  assert.match(run("UI.sheetCourtCrisis()"),/验原信/);
  assert.match(run("UI.questLedgerHtml()"),/一封无主的信/);
  run("tick(11)");
  assert.match(run("UI.sheetCourtCrisis()"),/私通外廷/);
});

test('两份不同证据走真实界面结案，不复扣、不转给模型',()=>{
  const run=fixture();
  run("courtCrisisTick();Game.courtCrisisAction('answer')");
  assert.ok(run("courtCrisisActive()"));
  run("Game.courtCrisisAction('check0');Game.courtCrisisAction('check0');");
  assert.equal(run("state.energy"),94);
  assert.match(run("UI.sheetCourtCrisis()"),/取证 1 \/ 2/);
  run("Game.courtCrisisAction('check1');Game.courtCrisisAction('answer');Game.courtCrisisAction('answer')");
  assert.equal(run("state.energy"),86);
  assert.equal(run("loadCurrent().state.courtCrisis.last.result"),'win');
  assert.equal(run("state.npcs[rival].fear"),37);
  assert.equal(run("courtDetained()"),false);
  assert.match(run("state.localResult"),/指控撤回/);
  run("tick(25);Game.courtCrisisAction('check0');Game.courtCrisisAction('check1');Game.courtCrisisAction('answer');tick(35)");
  assert.equal(run("!!courtCrisisActive()"),false);
});

test('不处置重罪构陷会真实禁足停召，两旬后解禁，不误扣第二次',()=>{
  const run=fixture();
  run("courtCrisisTick();tick(10);tick(11);courtCrisisTick()");
  assert.equal(run("state.relationships[emperor].value"),38);
  assert.equal(run("courtDetained()"),true);
  assert.equal(run("nightSummonAllowed()"),false);
  assert.match(run("UI.nightIntentHtml()"),/禁足期间已撤牌/);
  run("var requested=0;Game.round1=()=>{requested++};Game.visitNpc(rival);Game.inviteNpc(rival);Game.setNightIntent('strive')");
  assert.equal(run("requested"),0);
  assert.equal(run("state.xunIntent==null"),true);
  run("tick(12)");
  assert.equal(run("nightSummonAllowed()"),false);
  run("tick(13)");
  assert.equal(run("nightSummonAllowed()"),true);
  assert.equal(run("state.relationships[emperor].value"),38);
});

test('暗算后气血和精力真实扣除；避毒珠会挡住，气血不会无故回满',()=>{
  const run=fixture();
  run("state.relationships[emperor].value=80;courtCrisisTick();tick(10);tick(11)");
  assert.equal(run("state.protagonist.attributes['体质']"),44);
  assert.equal(run("state.energy"),75);
  run("tick(12)");
  assert.equal(run("state.energy"),75);
  run("tick(13)");
  assert.equal(run("state.energy"),100);
  assert.equal(run("state.protagonist.attributes['体质']"),44);
  const ward=fixture();
  ward("state.relationships[emperor].value=80; state.inventory.push({name:'避毒珠',count:1,durable:true});courtCrisisTick();tick(10);tick(11)");
  assert.equal(ward("state.courtCrisis.last.result"),'ward');
  assert.equal(ward("state.protagonist.attributes['体质']"),60);
});

test('自然小病扣真实气血、每旬只结一次；冷却与结束不返还气血',()=>{
  const run=fixture();
  run("tickPlayerIllness(state,false,()=>.001);tickPlayerIllness(state,false,()=>0)");
  assert.equal(run("state.protagonist.attributes.体质"),57);
  assert.equal(run("npcLifeReadyNews().filter(x=>x.kind==='身子近况').length"),1);
  assert.match(run("courtCrisisAftermath()"),/不得重复扣除/);
  assert.equal(run("compactState(state).playerIllness"),undefined);
  run("state.turn=10;tickPlayerIllness(state,false,()=>0)");
  assert.equal(run("state.protagonist.attributes.体质"),57);
  assert.equal(run("!!state.playerIllness.active"),false);
  run("state.turn=15;tickPlayerIllness(state,false,()=>.9)");
  assert.equal(run("state.protagonist.attributes.体质"),57);
});

test('精力用尽提高小病概率；连旬透支且虚弱能触发独立劳伤',()=>{
  const normal=fixture();
  normal("tickPlayerIllness(state,false,()=>.05)");
  assert.equal(normal("state.protagonist.attributes.体质"),60);
  const tired=fixture();
  tired("tickPlayerIllness(state,true,()=>.05)");
  assert.equal(tired("state.protagonist.attributes.体质"),57);
  const strain=fixture();
  strain("state.protagonist.constitutionBase=60;state.protagonist.attributes.体质=38;tickPlayerIllness(state,true,()=>.9);state.turn++;tickPlayerIllness(state,true,()=>.9)");
  assert.equal(strain("state.protagonist.attributes.体质"),33);
  assert.equal(strain("state.protagonist.health"),'劳伤静养');
});

test('已经中招可以请医止损但不能返还气血；冷却后须有新缘由才再起案',()=>{
  const run=fixture();
  run("state.relationships[emperor].value=80;tick(10);tick(11);tickPlayerIllness(state,true,()=>0)");
  assert.equal(run("state.protagonist.attributes.体质"),54);
  assert.match(run("UI.sheetCourtCrisis()"),/请太医稳住病势/);
  run("Game.courtCrisisAction('tend');Game.courtCrisisAction('tend');tick(12)");
  assert.equal(run("state.protagonist.attributes.体质"),54);
  assert.equal(run("state.energy"),88);
  run("state.courtCrisis.completedKinds.charge=true;tick(19);tick(21)");
  assert.equal(run("!!courtCrisisActive()"),false);
  run("state.protagonist.rank='从二品贤妃';tick(22)");
  assert.equal(run("courtCrisisActive().kind"),'harm');
});

test('药食暗算每次只消耗一个启用的挡险物；收存与第二件不误扣',()=>{
  const run=fixture();
  run("state.inventory=[{name:'避毒珠',count:1,equipped:false},{name:'避毒珠',count:2,equipped:true},{name:'玉髓杯',count:1}];state.relationships[emperor].value=80;tick(10);tick(11);courtCrisisTick()");
  assert.equal(run("state.courtCrisis.last.result"),'ward');
  assert.equal(run("state.protagonist.attributes.体质"),60);
  assert.equal(run("state.inventory.map(x=>x.count).join(',')"),'1,1,1');
  run("state.inventory[1].equipped=false;state.inventory[2].equipped=false");
  assert.equal(run("guardSpend('避毒珠')"),false);
});

test('宫人真实受买、能偷普通材料；耳报铃只拦一次并揭出当事人',()=>{
  const run=fixture();
  run(`var maid=servantRows()[0]; state.servantMeta={};
    setServantAffinity(maid.id,0); state.factions=[]; servantMoleOwner=()=>rival; Math.random=()=>0;
    state.inventory=[{name:'丝线',count:2,mat:true},{name:'御赐信物',count:1}];
    servantTick(); servantTick();`);
  assert.equal(run("maid.sv.mole.who===rival"),true);
  assert.equal(run("state.inventory[0].count"),2);
  run("state.turn=11;servantTick();servantTick()");
  assert.equal(run("state.inventory[0].count"),1);
  assert.match(run("npcLifeReadyNews().find(x=>x.kind==='身边异动/失窃').text"),/丝线少了一份/);
  run("state.turn=17;state.inventory.push({name:'耳报铃',count:1,durable:true});servantTick();servantTick()");
  assert.equal(run("state.inventory[0].count"),1);
  assert.equal(run("guardOn('耳报铃')"),false);
  assert.equal(run("maid.sv.mole.known"),true);
});

test('试玩专用入口在通用设置，查看不落档，正式站入口和内容都不显示',()=>{
  const run=fixture();
  run("location.hostname='hongqiangyin-preview.pages.dev';courtCrisisTick();var before=JSON.stringify(state);var testLedger=UI.sheetPreviewLedger()");
  assert.match(run("UI.paneGeneral()"),/查看暗流账/);
  assert.match(run("testLedger"),/幕后信息 · 只读/);
  assert.ok(run("testLedger.includes(rival)"));
  assert.equal(run("JSON.stringify(state)===before"),true);
  run("location.hostname='misusoky.github.io'");
  assert.doesNotMatch(run("UI.paneGeneral()"),/查看暗流账/);
  assert.equal(run("UI.sheetPreviewLedger()"),'');
});
