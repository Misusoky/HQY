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
  for(const f of ['content','rules','social-visits','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx);
  const run=src=>vm.runInContext(src,ctx);
  run(`state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';state.turn=9;
    // 退场用例另造一位已故的王贵妃。随机开局撞名时不能把仍在位的对手覆盖掉。
    var rival=palaceConsortIds(state).find(id=>id!=='王贵妃'&&!/皇后/.test(state.npcs[id].rank));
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

test('宫人受买后候命，没有关联暗流就不扣钱也不扣材料',()=>{
  const run=fixture();
  run(`var maid=servantRows()[0]; state.servantMeta={};
    setServantAffinity(maid.id,0); stewardLoyaltyBonus=()=>0; state.factions=[]; servantMoleOwner=()=>rival; Math.random=()=>0;
    state.inventory=[{name:'丝线',count:2,mat:true}]; state.protagonist.silver=20;
    for(let i=9;i<=23;i++){state.turn=i;servantTick();}`);
  assert.equal(run("maid.sv.mole.who===rival"),true);
  assert.equal(run("state.inventory[0].count"),2);
  assert.equal(run("state.protagonist.silver"),20);
});
test('同一案的内应真能夺走已取证物，找回副本才能重新呈证',()=>{
  const run=fixture();
  run("var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;setServantAffinity(maid.id,6);maid.sv.mole={who:rival,since:6};courtCrisisTick();Game.courtCrisisAction('check0');tick(10)");
  assert.match(run("UI.sheetCourtCrisis()"),/原信不见了/);
  assert.match(run("UI.sheetCourtCrisis()"),/寻回证物/);
  assert.equal(run("courtCrisisActive().evidence.length"),0);
  run("Game.courtCrisisAction('check0');Game.courtCrisisAction('check1');Game.courtCrisisAction('answer')");
  assert.equal(run("state.courtCrisis.last.result"),'win');
  assert.equal(run("maid.sv.mole.known"),true);
});
test('未查证时内应栽赃；藏锋匣挡一次并保住已找到的证物',()=>{
  const planted=fixture();
  planted("var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;setServantAffinity(maid.id,6);maid.sv.mole={who:rival,since:6};courtCrisisTick();tick(10)");
  assert.equal(planted("courtCrisisActive().insiderMove"),'planted');
  assert.match(planted("UI.sheetCourtCrisis()"),/问经手人/);
  const guarded=fixture();
  guarded("var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;setServantAffinity(maid.id,6);maid.sv.mole={who:rival,since:6};state.inventory=[{name:'藏锋匣',count:1,durable:true}];courtCrisisTick();Game.courtCrisisAction('check0');tick(10);courtCrisisTick()");
  assert.equal(guarded("courtCrisisActive().evidence.length"),1);
  assert.equal(guarded("guardOn('藏锋匣')"),false);
});
test('暗害内应须关联到主谋；耳报铃当场拦下，不再扣避毒珠',()=>{
  const run=fixture();
  run("var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;setServantAffinity(maid.id,6);maid.sv.mole={who:rival,since:6};state.relationships[emperor].value=80;courtCrisisTick();tick(10)");
  assert.equal(run("state.protagonist.attributes.体质"),54);
  const blocked=fixture();
  blocked("var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;setServantAffinity(maid.id,6);maid.sv.mole={who:rival,since:6};state.inventory=[{name:'耳报铃',count:1,durable:true},{name:'避毒珠',count:1,durable:true}];state.relationships[emperor].value=80;courtCrisisTick();tick(10);tick(11)");
  assert.equal(blocked("state.courtCrisis.last.result"),'intercepted');
  assert.equal(blocked("guardOn('耳报铃')"),false);
  assert.equal(blocked("guardOn('避毒珠')"),true);
  assert.equal(blocked("state.protagonist.attributes.体质"),60);
});
test('内测专用入口在通用设置，查看不落档，正式和试玩均不显示',()=>{
  const run=fixture();
  run("location.hostname='dev.hongqiangyin-preview.pages.dev';courtCrisisTick();var before=JSON.stringify(state);var testLedger=UI.sheetPreviewLedger()");
  assert.match(run("UI.paneGeneral()"),/查看暗流账/);
  assert.match(run("testLedger"),/幕后信息 · 只读/);
  assert.ok(run("testLedger.includes(rival)"));
  assert.equal(run("JSON.stringify(state)===before"),true);
  run("location.hostname='hongqiangyin-preview.pages.dev'");
  assert.doesNotMatch(run("UI.paneGeneral()"),/查看暗流账/);
  assert.equal(run("UI.sheetPreviewLedger()"),'');
  run("location.hostname='misusoky.github.io'");
  assert.doesNotMatch(run("UI.paneGeneral()"),/查看暗流账/);
  assert.equal(run("UI.sheetPreviewLedger()"),'');
});

test('查真实动向只买本人报告，空案亦扣忠诚，同旬和重看不重扣',()=>{
  const run=fixture();
  run(`var one=servantRows()[0],two=servantRows()[1];
    state.protagonist.silver=20;
    state.fastPace=false;
    stewardLoyaltyBonus=()=>0;setServantAffinity(one.id,8);
    one.sv.mole={who:rival,since:7};
    servantMovementNote(one,'偷证物','取走本案原信。');
    servantMovementNote(two,'栽赃','这是另一个人的内情。');
    var loyalty=servantAffinity(one.id),loyalty2=servantAffinity(two.id);
    Game.servantInvestigateMovements(one.id);Game.servantInvestigateMovements(one.id);Game.servantReadMovements(one.id)`);
  assert.equal(run("state.protagonist.silver"),15);
  assert.equal(run("servantAffinity(one.id)"),run("loyalty-3"));
  assert.equal(run("one.sv.mole.known"),true);
  assert.match(run("state.localResult"),/查实曾被收买.*取走本案原信/s);
  assert.doesNotMatch(run("state.localResult"),/另一个人/);
  run("Game.servantInvestigateMovements(two.id)");
  assert.match(run("state.localResult"),/未见被收买/);
  assert.equal(run("servantAffinity(two.id)"),run("loyalty2-3"));
  assert.equal(run("loadCurrent().state.npcs[one.id].servant.movementReport.bought"),true);
  assert.equal(run("compactState(state).servantMeta"),undefined);
});

test('完整暗账逐人显示已有旧事实和新续写正文，日期入账，不用内部代号',()=>{
  const run=fixture();
  run(`location.hostname='dev.hongqiangyin-preview.pages.dev';
    state.npcs[rival].lifeArc={fixed:'crabapple',topic:'心愿',goal:'想保住先前约好的一场会面',facts:['她私下找人问起旧日的花枝。']};
    npcLifeApplyStep(rival,{topic:'心愿',goal:'想保住先前约好的一场会面',fact:'她将答应过的花枝送到，应下了那场会面。',observed:'有人亲眼见她送花。',next:'等会面那天',wait:1},'crabapple');`);
  const view=run("UI.sheetPreviewLedger()");
  assert.match(view,/她私下找人问起旧日的花枝/);
  assert.match(view,/她将答应过的花枝送到/);
  assert.match(view,/有人亲眼见她送花/);
  assert.match(view,/等会面那天/);
  assert.doesNotMatch(view,/crabapple|cancelled/);
  assert.ok(run("state.npcs[rival].lifeArc.ledger.some(row=>row.date&&row.turn===state.turn)"));
});

test('只收买真正离心的宫人：高好感和掌事加成能挡住，9 与 10 不混',()=>{
  const run=fixture();
  run(`var maid=servantRows()[0];stewardLoyaltyBonus=()=>0;Math.random=()=>0;servantMoleOwner=()=>rival;
    setServantAffinity(maid.id,60);servantTick();`);
  assert.equal(run("!!maid.sv.mole"),false);
  run("setServantAffinity(maid.id,10)");
  assert.equal(run("servantBribeEligible(maid.id)"),false);
  run("setServantAffinity(maid.id,9)");
  assert.equal(run("servantBribeEligible(maid.id)"),true);
  assert.equal(run("servantBribeEligible(maid.id,state,5)"),false);
  run("state.turn=10;servantTick()");
  assert.equal(run("maid.sv.mole.who"),run("rival"));
});

test('旧档忠心宫女或已故主谋不再动手，报告把已故妃嫔清楚标出来',()=>{
  const run=fixture();
  run(`var maid=servantRows()[0];stewardLoyaltyBonus=()=>10;var deceased='王贵妃';
    state.npcs[deceased]={name:deceased,rank:'正二品贵妃',dead:true};
    npcLifeBook().rivalCase={stage:'cancelled',suspect:deceased,witnesses:[]};
    maid.sv.mole={who:deceased,since:7,known:true};setServantAffinity(maid.id,60);
    location.hostname='dev.hongqiangyin-preview.pages.dev';state.protagonist.silver=20;`);
  assert.equal(run("servantMoleActive(maid.id)"),false);
  assert.match(run("UI.sheetPreviewLedger()"),/王贵妃（已故）/);
  assert.match(run("UI.sheetServantDetail(maid.id)"),/王贵妃（已故）.*已断线/);
  run("Game.servantInvestigateMovements(maid.id)");
  assert.match(run("state.localResult"),/现已断线/);
  assert.match(run("state.localResult"),/王贵妃（已故）/);
  run("maid.sv.mole={who:rival,since:7};servantTick()");
  assert.equal(run("maid.sv.mole.endedReason"),'不再离心');
  run("setServantAffinity(maid.id,0)");
  assert.equal(run("courtInsiderFor(rival)"),null);
});
