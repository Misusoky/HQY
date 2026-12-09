import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
 const nodes=new Map();
 const get=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},contains(){return false}}});return nodes.get(k)};
 const c=vm.createContext({console,document:{addEventListener(){},querySelector:get,querySelectorAll(){return []},documentElement:{dataset:{}}},window:{addEventListener(){}},setTimeout(){},clearTimeout(){},navigator:{},location:{search:''},localStorage:{getItem:()=>null}});
 for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
 const run=s=>vm.runInContext(s,c);
 run(`state={turn:3,time:{year:1,month:5,xun:'上旬'},energy:100,protagonist:{name:'段清如',rank:'贵人',attributes:{才华:64,忌惮:30},skills:{书法:17,琴艺:35}},
    npcs:{王贵妃:{name:'王贵妃',rank:'贵妃',known:true,favor:50,fear:26},郑美人:{name:'郑美人',rank:'美人',known:false}},relationships:{},inventory:[],pending:[]};
  phase='FOCUS_SELECT';var messages=[];Math.random=()=>0;
  syncActionState=()=>{};logXunAction=()=>{};ensureXunBook=()=>{};chronicleAdd=t=>messages.push(t);Game.bubble=(_a,_b,t)=>messages.push(t);
  UI.updateStatusbar=UI.renderSheet=()=>{};UI.actResult=(...a)=>messages.push(a);UI.markHtml=x=>x;toast=t=>messages.push(t);`);
 return {run,get};
}

test('每门分别累计实练的 20 点；开局点数不算，同一门别名合并',()=>{
 const {run}=fixture();
 assert.equal(run("recordWisdomPractice(state,'书',17,20)"),0);
 assert.equal(run("recordWisdomPractice(state,'琴艺',35,52)"),0);
 assert.equal(run('wisdomOf(state)'),64);
 assert.equal(run("recordWisdomPractice(state,'书法',20,37)"),1);
 assert.equal(run("recordWisdomPractice(state,'琴',52,75)"),2);
 assert.equal(run('wisdomOf(state)'),67);
 assert.equal(run("recordWisdomPractice(state,'书',37,34)"),0);
 assert.equal(run("state.wisdomPractice['书']"),0);
});
test('翻阅才解锁经史子集，与谱册共用一次研读，夹页折叠在最下面',()=>{
 const {run}=fixture();
 run("state.library={present:['s1'],revealed:['s1'],owned:['s1']};hiddenFormulaKnown=()=>true");
 const start=run('UI.sheetLibrary()');
 assert.ok(start.indexOf('已翻见的书目')<start.indexOf('经史子集')&&start.indexOf('经史子集')<start.indexOf('藏书夹页'));
 assert.doesNotMatch(start,/论语|<details class="libgroup" open/);
 run("Game.libReadClassic('lunyu')");
 assert.equal(run('state.energy'),100);
 run("Math.random=()=>0.24;Game.libSearch();Game.libSearch()");
 assert.equal(run("JSON.stringify(libState().classicsRevealed)"),'["lunyu"]');
 assert.equal(run('state.energy'),95);
 run("libState().classicsRevealed.push('mengzi');libOpen['经史子集']=true;libOpen.书=true;Game.libReadClassic('lunyu');Game.libReadClassic('mengzi');Game.libRead('s1')");
 assert.equal(run('state.energy'),85);
 assert.equal(run('wisdomOf(state)'),65);
 assert.equal(run("JSON.stringify(libState().classicsRead)"),'["lunyu"]');
 assert.match(run('UI.sheetLibrary()'),/<details class="libgroup" open/);
 run("Game.findHiddenFormulas=()=>{};UI.goSheet('藏书阁');state.turn++;Game.libReadClassic('lunyu')");
 assert.doesNotMatch(run('UI.sheetLibrary()'),/<details class="libgroup" open/);
 assert.equal(run('wisdomOf(state)'),65);
 assert.equal(run('state.wisdomPractice'),undefined);
});
test('旧档已读经典不丢；没读也没翻见的书不自动入目录',()=>{
 const {run}=fixture();
 run("state.library={classicsRead:['daxue']};libState()");
 assert.equal(run("JSON.stringify(libState().classicsRevealed)"),'["daxue"]');
 assert.equal(run("libUnseenBooks(libState()).some(x=>x.id==='daxue')"),false);
 assert.equal(run("libUnseenBooks(libState()).some(x=>x.id==='lunyu')"),true);
});
test('6 两和 16 两谱册区间不重叠，优先用最好的一本；厨艺也按同样的值',()=>{
 const {run}=fixture();
 assert.equal(run('skillGainAtBook(20,1)'),3);
 assert.equal(run('skillGainAtBook(20,2)'),5);
 run("Math.random=()=>0.9999");
 assert.equal(run('skillGainAtBook(20,1)'),4);
 assert.equal(run('skillGainAtBook(20,2)'),7);
 run("state.library={present:['s1','s3'],borrowed:'s1',owned:['s3','cooking-advanced']};Game._place='kitchen'");
 assert.equal(run("libHeldBook(state,'书').id"),'s3');
 assert.equal(run("libState().present.includes('cooking-basic')"),true);
 assert.match(run('UI.sheetKitchen()'),/照食谱修习/);
 run('Game.practiceCookingBook()');
 assert.equal(run('state.protagonist.skills.烹饪'),7);
 assert.equal(run('state.wisdomPractice.烹饪'),7);
});
test('伪造只开放一级和二级；低慧心、未知目标或重复制作不扣精力',()=>{
 const {run}=fixture();
 assert.equal(run("forgedLeverageMake(state,'王贵妃','banquet-note')"),null);
 run('addWisdom(state,1)');
 assert.equal(run("forgedLeverageMake(state,'王贵妃','duty-slip')"),null);
 assert.equal(run("forgedLeverageMake(state,'郑美人','banquet-note')"),null);
 assert.equal(run('state.energy'),100);
 assert.equal(run("forgedLeverageMake(state,'王贵妃','banquet-note').spyLeverage.level"),1);
 assert.equal(run("forgedLeverageMake(state,'王贵妃','guest-note')"),null);
 run("state.turn++;addWisdom(state,10);forgedLeverageMake(state,'王贵妃','duty-slip');migrateSpyLeverages(state)");
 assert.equal(run('spyLeverageRows()[1].spyLeverage.level'),2);
 assert.equal(run("normalizeSpyLeverage({...spyLeverageRows()[1].spyLeverage,level:3}).level"),2);
 assert.match(run('UI.gongLeveragesHtml()'),/二级 · 伪造/);
 assert.equal(run('state.energy'),70);
});
test('假把柄没亮出不结算；只有现场明确拆穿才反噬一次',()=>{
 const {run}=fixture();
 run(`addWisdom(state,1);var row=forgedLeverageMake(state,'王贵妃','banquet-note');
  var mark={key:row.id,npc:'王贵妃',level:1,goal:row.spyLeverage.goal,forgery:row.spyLeverage.forgery,forgeryName:'「席前闲话」'};
  sceneCtx={intrigue:mark,lines:[]};
  var win='她当众道歉';
  Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:win},[{who:'narr',text:win}]);`);
 assert.equal(run('spyLeverageRows().length'),1);
 assert.equal(run('state.protagonist.attributes.忌惮'),30);
 run(`mark.settled=false;var draft={who:'me',text:'（拿出「席前闲话」）请看。'};
  var doubt={who:'npc',name:'王贵妃',text:'若查明「席前闲话」是伪造的，再作处置。'};
  Game.finishPlayerIntrigue({schemeOutcome:'pending'},[draft,doubt]);`);
 assert.equal(run('spyLeverageRows().length'),1);
 run(`mark.settled=false;var found={who:'npc',name:'王贵妃',text:'本宫当场查明「席前闲话」是伪造的。'};
  Game.finishPlayerIntrigue({schemeOutcome:'pending'},[draft,found]);Game.finishPlayerIntrigue({schemeOutcome:'pending'},[draft,found]);`);
 assert.equal(run('spyLeverageRows().length'),0);
 assert.equal(run('state.protagonist.attributes.忌惮'),22);
 assert.equal(run('state.npcs.王贵妃.favor'),50);
});

test('二级伪件要亮出以后才认当场皇命，不会送人进冷宫',()=>{
 const {run}=fixture();
 run(`addWisdom(state,11);var row=forgedLeverageMake(state,'王贵妃','duty-slip');
  var mark={key:row.id,npc:'王贵妃',judge:'皇帝',level:2,goal:row.spyLeverage.goal,forgery:row.spyLeverage.forgery,forgeryName:'「撤换随侍的传令」'};
  var order={who:'npc',name:'皇帝',text:'王贵妃今起不得再领宫中差事。'};
  var draft={who:'me',text:'（呈上「撤换随侍的传令」）请过目。'};
  sceneCtx={intrigue:mark,lines:[]};Game.finishPlayerIntrigue({},[order,draft]);`);
 assert.equal(run('spyLeverageRows().length'),1);
 assert.equal(run('state.npcs.王贵妃.courtOfficeBar'),undefined);
 run('mark.settled=false;Game.finishPlayerIntrigue({},[draft,order])');
 assert.equal(run('spyLeverageRows().length'),0);
 assert.equal(run('state.npcs.王贵妃.courtOfficeBar'),true);
 assert.equal(run('state.npcs.王贵妃.status'),undefined);
});
