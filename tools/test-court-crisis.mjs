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
