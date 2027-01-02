import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  const get=k=>{
    if(!nodes.has(k)){
      const el={innerHTML:'',textContent:'',querySelector(){return null},focus(){},classList:{on:false,contains(){return this.on},add(){this.on=true},remove(){this.on=false}}};
      nodes.set(k,el);
    }
    return nodes.get(k);
  };
  const ctx=vm.createContext({document:{addEventListener(){},querySelector:get,querySelectorAll(){return []},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=c=>vm.runInContext(c,ctx);
  run(`state={turn:8,time:{era:'绍兴',year:1,month:5,xun:'上旬'},protagonist:{rank:'妃',silver:100},
    pending:[],servantIds:['素心'],npcs:{素心:{name:'素心',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:80}},王贵妃:{rank:'贵妃',name:'王贵妃',realName:'王玉',spy:{since:6,active:true,risk:6}}},
    relationships:{王玉:{type:'好感',value:3}},npcLife:{news:[]}};
    syncActionState=()=>{};UI.markHtml=s=>s;UI.updateStatusbar=()=>{};flushQuestQueue=()=>false;Game.seekPromotion=()=>{};
    function ready(turn){state.turn=turn;state.npcLife={turn,staged:turn,resolved:turn,news:state.npcLife.news};phase='FOCUS_SELECT';}
  `);
  return {get,run};
}

test('眼线满三旬带来情报，不直接发把柄；简报与布局入口一致',()=>{
  const {run,get}=fixture();
  run('ready(8);Game._endXunOpening()');
  assert.equal(run('courtIntelRows().length'),0);
  run('ready(9);Game._endXunOpening()');
  assert.equal(run('courtIntelRows().length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.equal(get('#palaceNewsTitle').textContent,'本旬新鲜事');
  assert.match(get('#palaceNewsBody').innerHTML,/眼线密报[\s\S]*带回情报.*王贵妃/);
  const fact=run('courtIntelRows()[0].report');
  assert.ok(fact.length>10);
  assert.match(run('UI.sheetCourtIntel(courtIntelRows()[0].id)'),/去查/);
  assert.doesNotMatch(run('UI.courtIntelHtml()+UI.sheetCourtIntel(courtIntelRows()[0].id)'),/一级|二级|三级/);
  run('Game.closePalaceNews();Game._endXunOpening()');
  assert.equal(get('#palaceNewsModal').classList.contains('on'),false);
  assert.equal(run('state.npcLife.news.length'),0);
  assert.doesNotMatch(run("JSON.stringify(state.npcs.王贵妃.activityByXun)"),/宫中公报/);
  run('ready(12);Game._endXunOpening()');
  assert.equal(run('courtIntelRows().length'),2);
  assert.notEqual(run('courtIntelRows()[1].report'),fact);
});

test('固定暗流的普通结尾只作眼线见闻，不挤进待查；后续无新见闻时仍能带回具体线索',()=>{
  const {run,get}=fixture();
  run(`ready(9);state.npcs.王贵妃.lifeArc={observedTurn:9,observed:'字帖仍按旧例印了楷字。小宫人轮值时，另请同伴读领灯字条。'};Game._endXunOpening();`);
  assert.equal(run('courtIntelRows().length'),0);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.match(get('#palaceNewsBody').innerHTML,/眼线密报[\s\S]*字帖仍按旧例/);
  assert.doesNotMatch(get('#palaceNewsBody').innerHTML,/带回情报|追查/);
  assert.match(run('UI.courtIntelHtml()'),/待查情报 · 0/);
  run('Game.closePalaceNews();ready(11);Game._endXunOpening()');
  assert.equal(run('courtIntelRows().length'),1);
  assert.ok(run("courtIntelRows()[0].steps[0].lead"));
});

test('旧档的通用假线索退出待查，未读密报仍可在本旬新鲜事看到',()=>{
  const {run,get}=fixture();
  run(`ready(9);state.npcs.王贵妃.spy.lastIntel=9;
    var row=addCourtIntel({id:'legacy-passive',title:'王贵妃 · 眼线情报',report:'字帖仍按旧例印了楷字。',source:'spy',suspect:'王贵妃',level:0,steps:[{id:'answer',quote:SPY_NO_SPECIFIC_PROOF}]});
    npcLifeIssue('王贵妃','眼线/情报','带回情报 · 王贵妃：'+row.report+' 可到「布局 · 情报」追查。');
    Game._endXunOpening();`);
  assert.match(run('UI.courtIntelHtml()'),/待查情报 · 0/);
  assert.doesNotMatch(run('UI.courtIntelHtml()'),/字帖|legacy-passive/);
  assert.equal(run('courtIntelInquiry(row,row.steps[0])'),null);
  assert.doesNotMatch(run("UI.sheetCourtIntel('legacy-passive')"),/去查|恢复追查/);
  assert.match(get('#palaceNewsBody').innerHTML,/眼线密报[\s\S]*字帖仍按旧例/);
  assert.doesNotMatch(get('#palaceNewsBody').innerHTML,/带回情报|追查/);
});

test('败露扣到被盯本人的现有关系键，跨零也扣一次；密报不会变成公报',()=>{
  const {run,get}=fixture();
  run('ready(9);Math.random=()=>0;tickNpcSpies();tickNpcSpies();Game._endXunOpening();');
  assert.equal(run('state.npcs.王贵妃.spy.active'),false);
  assert.equal(run('state.relationships.王玉.value'),-5);
  assert.equal(run('Object.hasOwn(state.relationships,"王贵妃")'),false);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.match(get('#palaceNewsBody').innerHTML,/眼线败露.*王贵妃.*好感 −8/);
  run('Game.closePalaceNews();tickNpcSpies();Game._endXunOpening();');
  assert.equal(run('state.relationships.王玉.value'),-5);
  assert.equal(run('state.npcLife.news.length'),0);
  assert.equal(run('state.npcs.王贵妃.activityByXun'),undefined);
});

test('公开近况、家书和私密眼线合并，查看对应家书后，同一旬不弹第二次',()=>{
  const {run,get}=fixture();
  run(`ready(9);state.npcs.王贵妃.spy.active=false;
    state.familyHouse={people:[{name:'母亲'}],mail:[{contact:0,sent:8,arrived:true,reply:'家中安好。'}]};
    npcLifeIssue('王贵妃','宫中近况','宴散后王贵妃留人说话。');
    npcLifeIssue('王贵妃','眼线/败露','这是只有你知道的密报。');
    `);
  assert.match(run('npcMoveBrief()'),/宴散后/);
  assert.doesNotMatch(run('npcMoveBrief()'),/密报/);
  assert.equal(run('Game._endXunOpening()'),true);
  assert.equal(get('#palaceNewsTitle').textContent,'本旬新鲜事');
  assert.match(get('#palaceNewsBody').innerHTML,/宫中二三事[\s\S]*宴散后[\s\S]*家书[\s\S]*母亲来信[\s\S]*眼线密报[\s\S]*只有你知道/);
  assert.equal(run('Game._endXunOpening()'),true);
  run('Game.openPalaceNewsLetter(0)');
  assert.equal(run('state.familyHouse.mail[0].read'),true);
  assert.equal(get('#palaceNewsTitle').textContent,'家中来信');
  assert.equal(get('#palaceNewsModal').classList.contains('on'),true);
  run('Game.closePalaceNews()');
  assert.equal(run('state.familyHouse.mail[0].notified'),true);
  assert.equal(get('#palaceNewsModal').classList.contains('on'),false);
  run("npcLifeIssue('王贵妃','眼线/见闻','本旬稍晚才带回的密报。');");
  assert.equal(run('Game._endXunOpening()'),false);
  assert.equal(run('state.npcLife.news[0].release'),10);
  run('state.turn=10;state.npcLife.turn=10;state.npcLife.staged=10;state.npcLife.resolved=10;Game._endXunOpening();');
  assert.match(get('#palaceNewsBody').innerHTML,/稍晚才带回/);
  assert.doesNotMatch(get('#palaceNewsBody').innerHTML,/母亲来信|宫中二三事/);
});

test('旧档把柄迁到布局独立一栏，保留目标和进度，普通待办不动',()=>{
  const {run}=fixture();
  run(`ready(9);state.pending=[{t:'给母亲回信'},
    {id:'old-clue',t:'王贵妃线索',note:'她说要等一等。',touch:8,spyLeverage:{npc:'王贵妃',fact:'王贵妃托内侍替心腹求情。',goal:'给她点难堪'}}];
    npcLifeIssue('王贵妃','眼线/把柄','可到「宫务 · 待办」布局。');
    migrateSpyLeverages(state);migrateSpyLeverages(state);`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].t'),'给母亲回信');
  assert.equal(run('spyLeverageRows().length'),1);
  assert.equal(run("spyLeverageByKey('old-clue').spyLeverage.goal"),'给她点难堪');
  assert.match(run("UI.sheetLeverageDetail('old-clue')"),/她说要等一等.*布局/s);
  assert.doesNotMatch(run("UI.sheetPendingDetail('old-clue')"),/给她点难堪/);
  assert.match(run("intriguePane='把柄';UI.sheetIntrigue()"),/把柄 · 1[\s\S]*王贵妃托内侍替心腹求情/);
  assert.doesNotMatch(run("UI.questLedgerHtml()"),/王贵妃托内侍替心腹求情/);
  assert.match(run("npcLifeReadyNews().find(n=>n.kind==='眼线/把柄').text"),/布局 · 把柄/);
  assert.equal(run("Object.hasOwn(compactState(state),'spyLeverages')"),false);
});

test('布局从住处独立打开，宫务不再显示眼线、情报、把柄标签',()=>{
  const {run,get}=fixture();
  run(`ready(9);
    UI.hookMarker=()=>{};
    UI.openSheet('布局');`);
  assert.match(readFileSync('index.html','utf8'),/<button class="hs" id="hsIntrigue"[^>]*onclick="UI.openSheet\('布局'\)"/);
  assert.equal(get('#sheetTitle').textContent,'布局');
  assert.match(get('#sheetBody').innerHTML,/>眼线<[^]*>情报<[^]*>把柄</);
  assert.doesNotMatch(run('UI.sheetGongwu()'),/setGongPane\('(?:眼线|情报|把柄)'\)/);
  run("Game.setIntriguePane('情报');UI.goSheet('情报详情','missing');UI.sheetBack();");
  assert.equal(get('#sheetTitle').textContent,'布局');
  assert.match(get('#sheetBody').innerHTML,/class="on" onclick="Game.setIntriguePane\('情报'\)"/);
  run("Game.setIntriguePane('把柄');UI.goSheet('把柄详情','missing');UI.sheetBack();");
  assert.match(get('#sheetBody').innerHTML,/class="on" onclick="Game.setIntriguePane\('把柄'\)"/);
  run("Game.setIntriguePane('眼线');Game.payNpcSpy('王贵妃');");
  assert.equal(get('#sheetTitle').textContent,'布局');
  assert.equal(run("state.npcs.王贵妃.spy.risk"),1);
});

test('敬事房只报昨夜时并入同一张旬报，连同家书列出；读过不再弹',()=>{
  const {run,get}=fixture();
  run(`ready(9);state.npcs.王贵妃.spy.active=false;
    state.xunDawn={kind:'npc',who:'王贵妃',intent:'wait'};
    state.familyHouse={people:[{name:'母亲'}],mail:[{contact:0,sent:8,arrived:true,reply:'安好。'}]};`);
  assert.equal(run('Game._endXunOpening()'),true);
  assert.equal(get('#dawnModal').classList.contains('on'),false);
  assert.match(get('#palaceNewsBody').innerHTML,/敬事房[\s\S]*昨夜，帝翻了「王贵妃」的牌子[\s\S]*家书/);
  run('Game.closePalaceNews()');
  assert.equal(run('state.xunDawn'),undefined);
  assert.equal(run('Game._endXunOpening()'),false);
});

test('仅有敬事房夜报仍可读，旧档已结的夜召只读且不并入旬报',()=>{
  const {run,get}=fixture();
  run(`ready(8);state.npcs.王贵妃.spy.active=false;
    state.xunDawn={kind:'alone',intent:'wait'};`);
  assert.equal(run('Game._endXunOpening()'),true);
  assert.match(get('#palaceNewsBody').innerHTML,/昨夜，帝宿在御书房/);
  run(`Game.closePalaceNews();ready(9);state.xunDawn={kind:'me',where:'养心殿'};
    Game._dawnPending=true;UI.dawnReport(state.xunDawn);`);
  assert.equal(run('Game._endXunOpening()'),false);
  assert.equal(get('#dawnModal').classList.contains('on'),true);
  assert.match(get('#dawnOps').innerHTML,/记下了/);
  assert.doesNotMatch(get('#dawnOps').innerHTML,/openChamberScene/);
});

test('布局可撤回单个活跃眼线：取消不变，确认停报停风险且保留旧情报',()=>{
  const {run}=fixture();
  run(`ready(9);settleNpcSpyLeads();var savedReport=state.npcs.王贵妃.spy.lastText;
    state.npcs.王贵妃.spy.risk=12;state.energy=80;
    state.npcs.周才人={name:'周才人',rank:'才人',spy:{active:true,since:9,risk:6}};
    globalThis.confirm=()=>false;UI.renderSheet=()=>{};Game.recallNpcSpy('王贵妃');`);
  assert.equal(run('state.npcs.王贵妃.spy.active'),true);
  assert.match(run('UI.gongSpiesHtml()'),/Game.recallNpcSpy[^>]*>撤回眼线/);
  run(`globalThis.confirm=()=>true;Game.recallNpcSpy('王贵妃');Game.recallNpcSpy('王贵妃');`);
  assert.equal(run('state.npcs.王贵妃.spy.active'),false);
  assert.match(run('UI.gongSpiesHtml()'),/王贵妃[^]*已撤回/);
  assert.equal(run('state.npcs.王贵妃.spy.lastText'),run('savedReport'));
  assert.equal(run('courtIntelRows().length'),1);
  assert.equal(run('state.npcs.周才人.spy.active'),true);
  run(`state.turn=13;Math.random=()=>0;state.npcs.周才人.spy.riskTurn=13;tickNpcSpies();settleNpcSpyLeads();`);
  assert.equal(run("dueNpcSpyIds().includes('王贵妃')"),false);
  assert.equal(run("courtIntelRows().filter(x=>x.suspect==='王贵妃').length"),1);
  assert.equal(run('state.npcs.王贵妃.spy.risk'),12);
  assert.equal(run('state.protagonist.silver'),100);
  assert.equal(run('state.energy'),80);
  assert.equal(run('state.relationships.王玉.value'),3);
  run("Game.hireNpcSpy('王贵妃')");
  assert.equal(run('state.npcs.王贵妃.spy.active'),true);
  assert.equal(run('state.npcs.王贵妃.spy.since'),13);
});

test('失败一次下次成算加两成，连败三次下次必成，成功清零',()=>{
  const {run}=fixture();
  run(`ready(9);UI.renderSheet=()=>{};state.npcs.王贵妃.spy={active:false,hireFails:0};state.protagonist.silver=500;`);
  const base=run("npcSpyTerms('王贵妃').baseChance"),cost=run("npcSpyTerms('王贵妃').cost");
  assert.equal(run("npcSpyTerms('王贵妃').chance"),base);
  assert.doesNotMatch(run('UI.gongSpiesHtml()'),/加倍安插/);
  assert.match(run('UI.gongSpiesHtml()'),new RegExp('安插眼线 · '+cost+' 两 · 成算 '+base+'%'));
  // 普通安插连败三次
  run('Math.random=()=>0.999;Game.hireNpcSpy(\'王贵妃\');Game.hireNpcSpy(\'王贵妃\');Game.hireNpcSpy(\'王贵妃\');');
  assert.equal(run('state.npcs.王贵妃.spy.hireFails'),3);
  assert.equal(run("npcSpyTerms('王贵妃').guaranteed"),true);
  assert.match(run('UI.gongSpiesHtml()'),/已连败三次，下次必成/);
  assert.doesNotMatch(run('UI.gongSpiesHtml()'),/加倍安插 ·/);
  const silverBefore=run('state.protagonist.silver');
  run("Game.hireNpcSpy('王贵妃')"); // 随机仍是必败值，保底应必成
  assert.equal(run('state.npcs.王贵妃.spy.active'),true);
  assert.equal(run('state.npcs.王贵妃.spy.hireFails'),0);
  assert.equal(run('state.protagonist.silver'),silverBefore-cost);
  // 连败一次后成算加两成、仍扣原价，按加成后成算判定
  run(`state.npcs.王贵妃.spy={active:false,hireFails:1};state.protagonist.silver=500;`);
  const raised=run("npcSpyTerms('王贵妃').chance");
  assert.equal(raised,Math.min(100,base+20));
  assert.match(run('UI.gongSpiesHtml()'),/连败 1 次，已加2成/);
  run(`Math.random=()=>${(raised-1)/100};Game.hireNpcSpy('王贵妃');`);
  assert.equal(run('state.npcs.王贵妃.spy.active'),true);
  assert.equal(run('state.protagonist.silver'),500-cost);
  // 旧档没有 hireFails 字段也能读
  run('state.npcs.王贵妃.spy={active:false};');
  assert.equal(run("npcSpyTerms('王贵妃').fails"),0);
});
