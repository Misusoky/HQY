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

function forgeForm(get,{target='王贵妃',tier='1',title='来客回条',text='一页值房回条，声称王贵妃临席改了原定座次。'}={}){
 const form=get('#forgeLeverageForm'),button={disabled:false},status={textContent:''};
 form.isConnected=true;
 form.elements={target:{value:target},forgeTier:{value:tier},title:{value:title},text:{value:text}};
 form.querySelector=id=>({'#forgeDraftSuggest':button,'#forgeDraftStatus':status})[id]||null;
 get('#sheet').classList.contains=k=>k==='on';
 return {form,button,status};
}

test('伪造把柄是可用键盘提交的原生表单，只选对象与两个等级，内容可编辑',()=>{
 const {run}=fixture();
 run('addWisdom(state,1)');
 let html=run('UI.sheetForgeLeverage()');
 assert.match(html,/<form\b[^>]*onsubmit="event.preventDefault\(\);Game.submitForgedLeverage\(this\)"/);
 assert.match(html,/<select id="forgeTarget" name="target" class="leverage-goal-choice" required/);
 assert.match(html,/<label[^>]*for="forgeTarget"/);
 assert.match(html,/<fieldset[^>]*><legend[^>]*>把柄等级<\/legend>/);
 assert.deepEqual([...html.matchAll(/<input type="radio" name="forgeTier" value="(\d)"/g)].map(m=>m[1]),['1','2']);
 assert.match(html,/name="forgeTier" value="2" required disabled/);
 assert.doesNotMatch(html,/name="forgeTier" value="1" required disabled/);
 assert.doesNotMatch(html,/席前闲话|赏花帖风波|撤换随侍的传令|私改排演的回条|郑美人/);
 assert.match(html,/<textarea id="forgeText" name="text"[^>]* required minlength="8" maxlength="220"/);
 assert.match(html,/<button type="button" id="forgeDraftSuggest"[^>]*>AI 帮我写/);
 assert.match(html,/<button type="submit"[^>]*>伪造<\/button>/);
 run('addWisdom(state,10);state.energy=15');
 html=run('UI.sheetForgeLeverage()');
 assert.match(html,/name="forgeTier" value="2" required disabled/);
 assert.match(html,/精力 −20 · 精力不足/);
 run('state.lastForgeryTurn=state.turn');
 assert.match(run('UI.sheetForgeLeverage()'),/<button type="submit"[^>]* disabled>伪造<\/button>/);
});

test('自定伪造：验证目标、慧心、精力、长度和同旬次数，存取档保留标题、内容、级别、成色',()=>{
 const {run,get}=fixture();
 const {form,status}=forgeForm(get);
 run('UI.sheetBack=()=>{};Game.submitForgedLeverage()');
 assert.match(status.textContent,/慧心/);
 assert.equal(run('state.energy'),100);
 run('addWisdom(state,11);state.energy=19');
 form.elements.forgeTier.value='2';
 run('Game.submitForgedLeverage()');
 assert.equal(run('state.energy'),19);
 run('state.energy=100');
 form.elements.target.value='郑美人';
 run('Game.submitForgedLeverage()');
 assert.equal(run('spyLeverageRows().length'),0);
 form.elements.target.value='王贵妃';form.elements.text.value='空';
 run('Game.submitForgedLeverage()');
 assert.match(status.textContent,/8 至 220/);
 assert.equal(run('state.energy'),100);
 form.elements.text.value='一页值房回条，声称有人假传王贵妃的口令挪走当值宫人。';
 form.elements.title.value='「值房回条。」';
 run('Game.submitForgedLeverage();var created=spyLeverageRows()[0];');
 assert.equal(run('state.energy'),80);
 assert.equal(run('created.t'),'值房回条');
 assert.equal(run('created.spyLeverage.level'),2);
 assert.equal(run('created.spyLeverage.forgery.quality'),50);
 assert.equal(run('created.spyLeverage.forgery.template'),'freeform');
 assert.equal(run('created.spyLeverage.fact'),'「值房回条」：一页值房回条，声称有人假传王贵妃的口令挪走当值宫人。');
 assert.equal(run('created.spyLeverage.forgery.text'),form.elements.text.value);
 run('Game.submitForgedLeverage();state=normalizeState(JSON.parse(JSON.stringify(state)))');
 assert.equal(run('spyLeverageRows().length'),1);
 assert.deepEqual(JSON.parse(run('JSON.stringify(spyLeverageRows()[0].spyLeverage)')),JSON.parse(run('JSON.stringify(created.spyLeverage)')));
 assert.equal(run('forgedLeverageIdentity(spyLeverageRows()[0].spyLeverage).title'),'值房回条');
 assert.equal(run('normalizeSpyLeverage({...created.spyLeverage,level:3})'),null);
 assert.match(run('UI.gongLeveragesHtml()'),/值房回条.*二级 · 伪造/s);
});

test('AI 只拟可编辑草稿，走其他用途，换对象、编辑或离开后丢弃旧回包',async()=>{
 const {run,get}=fixture();
 const {form,button,status}=forgeForm(get,{title:'',text:''});
 run(`addWisdom(state,11);var requests=[],queue=[];
   globalThis.loadSettings=()=>({apiKey:'mock'});
   globalThis.callModel=(msg,opts)=>{requests.push({msg,lane:opts.modelLane});return new Promise(resolve=>queue.push(resolve))};`);
 let draft=run("Game.suggestForgedLeverage($('#forgeLeverageForm'))");
 assert.equal(run('requests[0].lane'),'other');assert.equal(button.disabled,true);
 assert.match(run('requests[0].msg'),/王贵妃.*级别":1/);
 form.elements.text.value='玩家正在自己写这件伪证。';
 run("Game.forgeLeverageDraftChanged($('#forgeLeverageForm'));queue.shift()(JSON.stringify({reply:'这是一份从来未出现过的旧草稿。'}))");
 await draft;
 assert.equal(form.elements.text.value,'玩家正在自己写这件伪证。');
 assert.equal(button.disabled,false);
 draft=run("Game.suggestForgedLeverage($('#forgeLeverageForm'))");
 form.elements.target.value='郑美人';
 run("queue.shift()(JSON.stringify({reply:'这是一份不该填给其他对象的草稿。'}))");
 await draft;
 assert.equal(form.elements.text.value,'玩家正在自己写这件伪证。');
 form.elements.target.value='王贵妃';
 draft=run("Game.suggestForgedLeverage($('#forgeLeverageForm'))");
 form.isConnected=false;
 run("queue.shift()(JSON.stringify({reply:'离开之后这段话不该再被写入。'}))");
 await draft;
 assert.equal(form.elements.text.value,'玩家正在自己写这件伪证。');
 form.isConnected=true;
 draft=run("Game.suggestForgedLeverage($('#forgeLeverageForm'))");
 run("queue.shift()(JSON.stringify({reply:'一页值房回条，声称她把宫宴的座签调换过。'}))");
 await draft;
 assert.equal(form.elements.text.value,'一页值房回条，声称她把宫宴的座签调换过。');
 assert.match(status.textContent,/可以接着改/);
 assert.equal(run('state.energy'),100);
 assert.equal(run('spyLeverageRows().length'),0);
});
