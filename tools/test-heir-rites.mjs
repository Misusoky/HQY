import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';


function fixture(){
  const els=new Map(),get=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',focus(){},classList:{add(){},remove(){},contains(){return false}}});return els.get(id);};
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  run(`
    state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
    state.turn=10;state.time={era:'隆兴',year:1,month:3,xun:'上旬'};state.energy=100;
    state.heirs=[];state.chronicle=[];state.pending=[];state.npcLife={news:[]};phase='FOCUS_SELECT';
    newHeirName=()=> '陆令仪'; giveAvatar=()=> ''; hospitalReview=()=>{}; trimEmperorMemories=()=>{};
    const born={}; toast=()=>{};syncActionState=()=>{}; UI.renderSheet=()=>{}; UI.closeSheet=()=>{};
    Game.round1=()=>{throw Error('皇嗣礼仪不应进入模型或普通回话')};
    Game.leavePlace=()=>{};Game.endCityTrip=()=>{};resolveNight=()=>null;
    rankLadder=()=>({});expireAllowanceShortfall=()=>false;
    tickNpcSpies=()=>{};servantTick=()=>{};tickHiddenFormulaEffects=()=>{};tickCourtRivalCase=()=>{};
    npcLifePregnancyTick=()=>{};annualConsortIntake=()=>null;fearTick=()=>{};
    resetXunBook=()=>{};tickFamilyHouse=()=>{};refreshShop=()=>{};
    factionTick=()=>{};factionRivalryTick=()=>{};autoFactionSync=()=>{};tickFactionApproach=()=>{};syncFamilySisterFaction=()=>{};
    UI.markHtml=t=>t;UI.updateStatusbar=()=>{};UI.goHome=()=>{};saveXunStart=()=>{};xunMainQuestCheck=()=>{};Game._xunAfterDawn=()=>{};
  `);
  return {run};
}
test('真实出生入口 + 两次跨旬：同一张日程分两步，不请求模型、不扣精力',()=>{
  const {run}=fixture();
  run('birthChild(born)');
  assert.equal(run('born.birth.name'),'陆令仪');
  assert.equal(run('state.heirs[0].依赖'),0);
  assert.equal(run('state.relationships.陆令仪.value'),0);
  run('state.heirs[0].依赖=37;state.relationships.陆令仪.value=12;state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('state.heirs[0].依赖'),37);
  assert.equal(run('state.relationships.陆令仪.value'),12);
  assert.equal(run('state.pending.length'),1);
  const key=run('pendingKey(state.pending[0])');
  let html=run(`UI.sheetPendingDetail(${JSON.stringify(key)})`);
  assert.match(html,/洗三礼：三月下旬/);
  assert.match(html,/满月礼：四月上旬/);
  assert.doesNotMatch(html,/听回话|Game.pendingAction|Game.dropPending/);
  run(`Game.pendingAction(${JSON.stringify(key)});Game.dropPending(${JSON.stringify(key)});
    applyPendingPatch({remove:[{id:state.pending[0].id}],update:[{id:state.pending[0].id,status:'waiting',wait:3}],add:[{t:'皇嗣陆令仪洗三与满月礼'}]})`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].work.due'),11);
  run('Game.advanceXun()');
  assert.equal(run('pendingKey(state.pending[0])'),key);
  assert.equal(run('state.heirs[0].rites.washDone'),true);
  assert.equal(run('state.heirs[0].rites.monthDone'),false);
  assert.match(run('state.pending[0].work.note'),/洗三礼已行。满月礼：四月上旬/);
  assert.equal(run("npcLifeReadyNews().filter(x=>x.kind==='皇嗣礼仪/洗三').length"),1);
  run("UI.showPalaceNews(npcLifeReadyNews());state=normalizeState(JSON.parse(JSON.stringify(state)));tickHeirRites();");
  assert.match(run("document.querySelector('#palaceNewsBody').innerHTML"),/宫中依例行了洗三礼/);
  assert.equal(run("state.chronicle.filter(x=>x.text.includes('依例行了洗三')).length"),1);
  run('Game.advanceXun();tickHeirRites();');
  assert.equal(run('state.heirs[0].rites.monthDone'),true);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.energy'),100);
  assert.equal(run("state.chronicle.filter(x=>x.text.includes('依例行了满月')).length"),1);
  run("applyPendingPatch({add:[{t:'皇嗣陆令仪洗三与满月礼'}]});healHeirRites(state)");
  assert.equal(run('state.pending.length'),0);
});
test('近期被旧兜底误关的陆令仪：有洗三凭据则保留，只重新排满月',()=>{
  const {run}=fixture();
  run(`
    birthChild(born);delete state.heirs[0].rites;state.pending=[];
    state.turn=13;state.time={era:'隆兴',year:1,month:4,xun:'下旬'};
    state.chronicle.push({text:'「皇嗣陆令仪洗三与满月礼」未成。'+HEIR_RITE_CLOSE_FALLBACK},
      {text:'「皇嗣陆令仪洗三与满月礼」进展。洗三礼已行，满月礼尚未举行。'});
    state=normalizeState(JSON.parse(JSON.stringify(state)));
    healHeirRites(state);
  `);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.heirs[0].rites.washDone'),true);
  assert.equal(run('state.heirs[0].rites.monthDone'),false);
  assert.equal(run('state.pending[0].work.due'),14);
  run('Game.advanceXun()');
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.chronicle.some(x=>x.text.includes('依例行了洗三'))"),false);
  assert.equal(run("state.chronicle.some(x=>x.text.includes('依例行了满月'))"),true);
});
test('旧档仍挂的通用两礼卡被替换，别的回话、已明确办结和无证孩子不改',()=>{
  const {run}=fixture();
  run(`
    birthChild(born);delete state.heirs[0].rites;
    state.pending=[{t:'皇嗣陆令仪洗三与满月礼',work:{note:'洗三礼已行，满月礼尚未举行。',due:10}},
      {id:'ordinary',t:'送花等回话',work:{due:10}}];
    state.heirs.push({id:'h-other',name:'旧档无凭据',birthTurn:9,mother:'别宫'}, {id:'h-finished',name:'旧档已办',birthTurn:8,mother:'本宫'});
    state.chronicle.push({text:'「皇嗣旧档已办洗三与满月礼」办结。两礼已成。'});
    state=normalizeState(JSON.parse(JSON.stringify(state)));
  `);
  assert.equal(run('state.pending.length'),2);
  assert.equal(run("state.pending.find(x=>x.id==='ordinary').work.due"),10);
  assert.equal(run('state.heirs[0].rites.washDone'),true);
  assert.equal(run('!!state.heirs[1].rites||!!state.heirs[2].rites'),false);
});
test('皇嗣去世后不再行尚未到期的礼，也不反复报道',()=>{
  const {run}=fixture();
  run("birthChild(born);Game.advanceXun();state.npcs['陆令仪'].dead=true;Game.advanceXun();tickHeirRites();");
  assert.equal(run('state.heirs[0].rites.cancelled'),true);
  assert.equal(run('state.heirs[0].rites.monthDone'),false);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("state.chronicle.filter(x=>x.text.includes('满月礼停办')).length"),1);
});

test('庭院子女进入原子女房；空房只显示返回，按姓名只打开对应孩子',()=>{
  const {run}=fixture();
  run(`Game.placeBgImage=Game.placeBgImage.bind(Game);
    let entered,child;
    Game.enterPlace=key=>entered=key;
    Game._place='courtyard';
    Game.placeAct(PLACES.courtyard.acts.findIndex(a=>a.label==='子女'));`);
  assert.equal(run('entered'),'nursery');
  assert.match(run("Game.placeBgImage('nursery')"),/assets\/scenes\/nursery\.jpg/);
  run("Game._place='nursery';Game.renderPlaceActs()");
  assert.equal(run("($('#placeActs').innerHTML.match(/<button/g)||[]).length"),1);
  assert.match(run("$('#placeActs').innerHTML"),/>返回</);
  run(`state.protagonist.name='闻人令仪';state.heirs=[
      {name:'不在本宫',mother:'周才人',age:7},
      {name:'明珠',mother:'闻人令仪',age:6},
      {name:'长安',raisedBy:'闻人令仪',age:3}];
    Game.renderPlaceActs();
    UI.openNurseryHeir=i=>child=i;
    Game.openNurseryHeir(0);
    Game.openNurseryHeir(2);`);
  const html=run("$('#placeActs').innerHTML");
  assert.match(html,/明珠[^]*长安[^]*返回/);
  assert.doesNotMatch(html,/不在本宫/);
  assert.equal(run('child'),2);
  assert.match(run('UI.sheetHeirs(2)'),/长安[^]*择师/);
  assert.doesNotMatch(run('UI.sheetHeirs(2)'),/明珠|不在本宫/);
  run('Game.placeBack()');
  assert.equal(run('entered'),'courtyard');
});
